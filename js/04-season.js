(function (APP) {
  'use strict';
  /* Season model: turns each crop row (sow/harvest dates from the plan) into timeline phases, finds the ideal
     planting window for the user's frost dates, and renders the season overview. */
  var U = APP.utils, P = APP.plants, S = APP.season = {};
  var MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  S.cropById = function (id) { return APP.data.crops.find(function (c) { return c.id === id; }); };
  function startOfYear(year) { return new Date(year, 0, 1, 12); }
  function daysInYear(year) { return Math.round((new Date(year + 1, 0, 1, 12) - startOfYear(year)) / 864e5); }
  // Position of an ISO date within the year, 0..1 (clamped).
  S.frac = function (iso, year) {
    var d = U.parseDate(iso); if (!d) return null;
    return U.clamp((d - startOfYear(year)) / 864e5 / daysInYear(year), 0, 1);
  };
  S.monthOf = function (iso) { var d = U.parseDate(iso); return d ? d.getMonth() : null; };

  // Timeline phases for one crop row: start indoors (blue), growing (yellow), harvest (green); plus a fall repeat.
  S.phases = function (row) {
    var crop = S.cropById(row.cropId) || {}, weeks = P.indoorWeeks[row.cropId] || 0, hdays = P.harvestDays[row.cropId] || 28, out = [];
    if (weeks) { out.push({ kind: 'start', from: U.addDays(row.sowDate, -weeks * 7), to: U.addDays(row.sowDate, -10) }); out.push({ kind: 'harden', from: U.addDays(row.sowDate, -10), to: row.sowDate }); }
    out.push({ kind: 'grow', from: row.sowDate, to: row.harvestDate });
    out.push({ kind: 'harvest', from: row.harvestDate, to: U.addDays(row.harvestDate, hdays) });
    if (row.fallSowDate) {
      var fh = U.addDays(row.fallSowDate, crop.daysToMaturity || 60);
      out.push({ kind: 'grow', from: row.fallSowDate, to: fh, fall: true });
      out.push({ kind: 'harvest', from: fh, to: U.addDays(fh, Math.min(hdays, 30)), fall: true });
    }
    return out;
  };

  // Ideal planting window(s) from the frost dates (the same rule the plan uses for its default dates).
  S.ruleSow = function (crop, loc) { return U.addDays(crop.frostTender ? loc.lastFrost10 : loc.lastFrost50, crop.sowOffsetDaysFromFrost); };
  S.window = function (crop, inputs) {
    var L = inputs.location, a = S.ruleSow(crop, L), b, tight = false;
    if (crop.frostTender) {
      var latest = U.addDays(L.firstFrost10, -(crop.daysToMaturity + 7));
      b = U.addDays(a, 35); if (b > latest) b = latest; if (b < a) { b = a; tight = true; }
    } else b = U.addDays(a, crop.heatSensitive ? 28 : 35);
    var fall = null;
    if (crop.coolSeason) { var f = U.addDays(crop.frostTender ? L.firstFrost10 : L.firstFrost50, -crop.daysToMaturity - 14); fall = [U.addDays(f, -14), U.addDays(f, 7)]; }
    return { spring: [a, b], fall: fall, tight: tight };
  };
  // Is `iso` a good date to plant this crop here? -> {status:'good'|'early'|'late'|'risky', text}
  S.assess = function (crop, inputs, iso) {
    var w = S.window(crop, inputs), L = inputs.location, d = U.formatDate;
    if (!U.parseDate(iso)) return { status: 'good', text: '' };
    if (iso >= w.spring[0] && iso <= w.spring[1]) return { status: 'good', text: 'This is a good time to plant ' + crop.name.toLowerCase() + ' in your location.' };
    if (w.fall && iso >= w.fall[0] && iso <= w.fall[1]) return { status: 'good', text: 'A good fall planting date for ' + crop.name.toLowerCase() + '.' };
    if (iso < w.spring[0]) return { status: 'early', text: 'Earlier than ideal: frost could damage ' + crop.name.toLowerCase() + '. The earliest recommended date is ' + d(w.spring[0]) + '.' };
    if (crop.frostTender && U.addDays(iso, crop.daysToMaturity) > L.firstFrost10) return { status: 'risky', text: 'Too late: this crop may not mature before the first fall frost (about ' + d(L.firstFrost10) + ').' };
    if (w.fall && iso < w.fall[0]) return { status: 'late', text: 'Past the spring window and too early for fall. Try ' + d(w.fall[0]) + ' – ' + d(w.fall[1]) + '.' };
    return { status: 'late', text: 'Later than ideal; plants may mature slowly or bolt. The best window is ' + d(w.spring[0]) + ' – ' + d(w.spring[1]) + '.' };
  };

  // 12-month strip for the plant sheet: which months are for starting, planting and harvesting.
  S.monthFlags = function (row) {
    var flags = { start: [], plant: [], harvest: [] }, i;
    for (i = 0; i < 12; i++) { flags.start.push(false); flags.plant.push(false); flags.harvest.push(false); }
    function mark(arr, from, to) { var a = U.parseDate(from), b = U.parseDate(to); if (!a || !b) return; var m; for (m = a.getMonth(); m <= b.getMonth() && m < 12; m++) arr[m] = true; }
    S.phases(row).forEach(function (ph) {
      if (ph.kind === 'start') mark(flags.start, ph.from, ph.to);
      else if (ph.kind === 'harvest') mark(flags.harvest, ph.from, ph.to);
    });
    mark(flags.plant, row.sowDate, U.addDays(row.sowDate, 28)); if (row.fallSowDate) mark(flags.plant, row.fallSowDate, U.addDays(row.fallSowDate, 21));
    return flags;
  };
  S.monthStripHtml = function (row) {
    var f = S.monthFlags(row);
    function line(label, key, cls) { return '<div class="ms-row"><span>' + label + '</span>' + f[key].map(function (on, i) { return '<i class="' + (on ? 'on ' + cls : '') + '" title="' + MONTHS[i] + '"></i>'; }).join('') + '</div>'; }
    return '<div class="monthstrip"><div class="ms-row ms-head"><span></span>' + MONTHS.map(function (m) { return '<b>' + m[0] + '</b>'; }).join('') + '</div>' + line('Start indoors', 'start', 'c-start') + line('Planting', 'plant', 'c-plant') + line('Harvest', 'harvest', 'c-harvest') + '</div>';
  };

  // ---- Season overview timeline -----------------------------------------------------------------------
  S.timelineHtml = function (plan, inputs, opts) {
    opts = opts || {};
    var year = inputs.year, L = inputs.location, total = daysInYear(year), rows = plan.cropRows, today = new Date(), showToday = today.getFullYear() === year,
      f1 = S.frac(L.lastFrost50, year), f2 = S.frac(L.firstFrost50, year), todayF = showToday ? (today - startOfYear(year)) / 864e5 / total : null;
    if (!rows.length) return '<div class="empty-state">Select crops in your plan to see the season overview.</div>';
    var bg = '--f1:' + (f1 * 100).toFixed(2) + '%;--f2:' + (f2 * 100).toFixed(2) + '%' + (todayF !== null ? ';--today:' + (todayF * 100).toFixed(2) + '%' : '');
    var months = MONTHS.map(function (m) { return '<span>' + m[0] + '</span>'; }).join('');
    function rowHtml(row) {
      var crop = S.cropById(row.cropId) || {}, segs = S.phases(row).map(function (ph) {
        var a = S.frac(ph.from, year), b = S.frac(ph.to, year); if (a === null || b === null || b <= a) return '';
        var label = { start: 'Start indoors', harden: 'Harden off', grow: ph.fall ? 'Fall growing' : 'Growing', harvest: ph.fall ? 'Fall harvest' : 'Harvest' }[ph.kind];
        return '<i class="tl tl-' + ph.kind + (ph.fall ? ' fall' : '') + '" style="left:' + (a * 100).toFixed(2) + '%;width:' + ((b - a) * 100).toFixed(2) + '%" title="' + U.escape(label + ': ' + U.formatDate(ph.from) + ' – ' + U.formatDate(ph.to)) + '"></i>';
      }).join('');
      return '<button type="button" class="s-row" data-plant="' + U.escape(row.cropId) + '"><span class="s-label"><span class="avatar sm" style="--tint:' + APP.charts.familyColor(row.family, 0) + '">' + P.icon(row.cropId) + '</span><span><strong>' + U.escape(row.name) + '</strong><small>' + row.plants + ' plants</small></span></span><span class="s-track" style="' + bg + '">' + segs + '</span></button>';
    }
    var groups = [], seen = {};
    plan.bedRows.forEach(function (b) { var list = rows.filter(function (r) { return r.bedId === b.bedId; }); if (list.length) groups.push({ name: b.name, rows: list }); list.forEach(function (r) { seen[r.cropId] = 1; }); });
    var rest = rows.filter(function (r) { return !seen[r.cropId]; }); if (rest.length) groups.push({ name: 'Not in a bed yet', rows: rest });
    return '<div class="season" style="' + bg + '"><div class="s-head"><span class="s-label"></span><span class="s-months">' + months + '</span></div>' +
      groups.map(function (g) { return '<div class="s-group">' + U.escape(g.name) + '</div>' + g.rows.map(rowHtml).join(''); }).join('') + '</div>' +
      '<div class="s-legend"><span><i class="tl tl-start"></i>Start indoors</span><span><i class="tl tl-harden"></i>Harden off</span><span><i class="tl tl-grow"></i>Growing</span><span><i class="tl tl-harvest"></i>Harvest</span><span><i class="s-frost"></i>Frost risk</span>' + (showToday ? '<span><i class="s-todaydot"></i>Today</span>' : '') + '</div>';
  };

  // ---- Roadmap: what to do, and when, to get ready for the season --------------------------------------
  // Dates hang off the first planting action (first seed-starting or sowing date) and the last-frost dates.
  S.roadmap = function (plan, inputs) {
    var year = inputs.year, L = inputs.location, rows = plan.cropRows, tasks = [];
    if (!rows.length || !U.parseDate(L.lastFrost50)) return { tasks: [], first: '' };
    var firsts = []; rows.forEach(function (r) { S.phases(r).forEach(function (ph) { if (!ph.fall && (ph.kind === 'start' || ph.kind === 'grow')) firsts.push(ph.from); }); });
    firsts.sort(); var F = firsts[0], anyIndoor = rows.some(function (r) { return P.indoorWeeks[r.cropId]; }), add = U.addDays;
    function T(key, kind, title, detail, from, to, extra) { var t = { id: 'road-' + key + '-' + year, key: key, kind: kind, title: title, detail: detail, from: from, to: to, year: year, order: tasks.length }; Object.keys(extra || {}).forEach(function (k) { t[k] = extra[k]; }); tasks.push(t); }
    T('review', 'prep', 'Review last season and pick your crops', 'Look back at what grew well and what did not, then check your crop list, bed assignments and rotation.', add(F, -75), add(F, -60));
    T('seeds', 'prep', 'Order or check your seeds', 'Take stock of the seed you have and order the rest now; popular varieties sell out early.', add(F, -60), add(F, -42));
    T('soil', 'prep', 'Test soil and plan amendments', 'Send a soil sample or use a test kit, then plan compost, lime or sulfur from the results.', add(F, -45), add(F, -25));
    T('tools', 'prep', anyIndoor ? 'Set up your seed-starting area' : 'Clean and repair beds, tools and supports', anyIndoor ? 'Clean trays, set up lights and a warm spot, and buy seed-starting mix.' : 'Fix raised beds and trellises, sharpen and clean tools.', add(F, -35), add(F, -14));
    T('compost', 'prep', 'Add compost and prepare the beds', 'Once soil is workable and not soggy, work in compost, then mulch or cover until planting.', add(L.lastFrost50, -28), add(L.lastFrost50, -7));
    rows.forEach(function (r) {
      var weeks = P.indoorWeeks[r.cropId] || 0;
      S.phases(r).forEach(function (ph) {
        if (ph.kind === 'start') T('start-' + r.cropId, 'start', 'Start ' + r.name + ' indoors', 'Sow seed in trays about ' + weeks + ' weeks before planting out; keep warm with plenty of light.', ph.from, add(ph.from, 7), { cropId: r.cropId });
        else if (ph.kind === 'harden') T('harden-' + r.cropId, 'harden', 'Harden off ' + r.name, 'Set seedlings outside for a few hours a day, lengthening gradually, before they go in the ground.', ph.from, ph.to, { cropId: r.cropId });
        else if (ph.kind === 'grow') T((ph.fall ? 'fall-' : 'sow-') + r.cropId, ph.fall ? 'fall' : 'sow', (ph.fall ? 'Fall sow ' : (weeks ? 'Transplant ' : 'Sow ')) + r.name, ph.fall ? 'A second sowing for a fall harvest, timed back from the first frost.' : (weeks ? 'Plant the hardened-off seedlings into the bed.' : 'Direct sow into the bed once soil conditions allow.'), ph.from, add(ph.from, 7), { cropId: r.cropId, fall: !!ph.fall });
      });
    });
    // Planning late? Preparation windows that already ended move to “starting today” so nothing important shows as long overdue.
    var now = U.isoDate(new Date()), late = 0;
    if (year >= new Date().getFullYear()) tasks.forEach(function (t) { if (t.kind === 'prep' && t.to < now && F > now) { var span = Math.max(7, Math.round((U.parseDate(t.to) - U.parseDate(t.from)) / 864e5)); t.from = U.addDays(now, late * 3); t.to = U.addDays(t.from, Math.min(span, 14)); t.catchUp = true; late++; } });
    tasks.sort(function (a, b) { return a.from < b.from ? -1 : a.from > b.from ? 1 : 0; });
    return { tasks: tasks, first: F };
  };
  // Where a task stands today: late | now | soon | later | done
  S.taskState = function (t, today, done) {
    if (done) return 'done'; if (t.to < today) return 'late'; if (t.from <= today) return 'now';
    return t.from <= U.addDays(today, 45) ? 'soon' : 'later';
  };

  // ---- Generic Gantt over any date window --------------------------------------------------------------
  S.ganttHtml = function (groups, win, frost, today) {
    var a = U.parseDate(win.from), b = U.parseDate(win.to), total = Math.max(1, (b - a) / 864e5);
    function pct(iso) { var d = U.parseDate(iso); return U.clamp((d - a) / 864e5 / total, 0, 1) * 100; }
    var months = [], marks = [], cur = new Date(a.getFullYear(), a.getMonth(), 1, 12);
    while (cur < b) {
      var next = new Date(cur.getFullYear(), cur.getMonth() + 1, 1, 12), s0 = cur < a ? a : cur, e0 = next > b ? b : next, w = (e0 - s0) / 864e5 / total * 100;
      months.push('<span style="flex:' + w.toFixed(3) + '">' + MONTHS[cur.getMonth()] + (cur.getMonth() === 0 || months.length === 0 ? ' ’' + String(cur.getFullYear()).slice(2) : '') + '</span>');
      if (cur > a) marks.push(((cur - a) / 864e5 / total * 100).toFixed(2));
      cur = next;
    }
    var grid = marks.length ? 'linear-gradient(90deg,' + marks.map(function (m, i) { return (i ? 'transparent ' + (parseFloat(marks[i - 1]) + .25) + '% ' + m + '%,' : 'transparent 0 ' + m + '%,') + 'var(--border) ' + m + '% ' + (parseFloat(m) + .25) + '%'; }).join(',') + ',transparent ' + (parseFloat(marks[marks.length - 1]) + .25) + '% 100%)' : 'none';
    var f1 = frost && frost.lastFrost50 ? pct(frost.lastFrost50) : 0, f2 = frost && frost.firstFrost50 ? pct(frost.firstFrost50) : 100, t = today >= win.from && today <= win.to ? pct(today) : -10;
    var vars = '--f1:' + f1.toFixed(2) + '%;--f2:' + f2.toFixed(2) + '%;--today:' + t.toFixed(2) + '%;--grid:' + grid;
    var kindLabel = { prep: 'Prepare', start: 'Start indoors', harden: 'Harden off', sow: 'Plant', fall: 'Fall sow' };
    function row(r) {
      var bars = r.bars.map(function (bar) { var x = pct(bar.from), y = pct(bar.to); if (y - x < .9) y = x + .9; return '<i class="tl tl-' + bar.kind + '" style="left:' + x.toFixed(2) + '%;width:' + (y - x).toFixed(2) + '%" title="' + U.escape((kindLabel[bar.kind] || bar.kind) + ': ' + U.formatDate(bar.from) + ' – ' + U.formatDate(bar.to)) + '"></i>'; }).join('');
      var tag = r.plant ? 'button type="button" data-plant="' + U.escape(r.plant) + '"' : 'div';
      return '<' + tag + ' class="s-row"><span class="s-label">' + r.icon + '<span><strong>' + U.escape(r.label) + '</strong>' + (r.sub ? '<small>' + U.escape(r.sub) + '</small>' : '') + '</span></span><span class="s-track" style="' + vars + '">' + bars + '</span></' + (r.plant ? 'button' : 'div') + '>';
    }
    return '<div class="season gantt" style="' + vars + '"><div class="s-head"><span class="s-label"></span><span class="s-months">' + months.join('') + '</span></div>' +
      groups.map(function (g) { return '<div class="s-group">' + U.escape(g.title) + '</div>' + g.rows.map(row).join(''); }).join('') + '</div>' +
      '<div class="s-legend"><span><i class="tl tl-prep"></i>Prepare</span><span><i class="tl tl-start"></i>Start indoors</span><span><i class="tl tl-harden"></i>Harden off</span><span><i class="tl tl-plant"></i>Plant out</span><span><i class="s-frost"></i>Before last frost</span>' + (t >= 0 ? '<span><i class="s-todaydot"></i>Today</span>' : '') + '</div>';
  };
  // The “get ready” Gantt: preparation tasks, then seed-starting and planting for each crop.
  S.roadmapGantt = function (tasks, inputs, today) {
    if (!tasks.length) return '';
    var L = inputs.location, prep = tasks.filter(function (t) { return t.kind === 'prep'; }).sort(function (a, b) { return a.order - b.order; }), byCrop = {}, order = [];
    tasks.forEach(function (t) { if (t.cropId && !t.fall) { if (!byCrop[t.cropId]) { byCrop[t.cropId] = []; order.push(t.cropId); } byCrop[t.cropId].push(t); } });
    var rows = order.map(function (id) {
      var crop = S.cropById(id) || {}, list = byCrop[id], sow = list.filter(function (t) { return t.kind === 'sow'; })[0];
      return { icon: '<span class="avatar sm" style="--tint:' + APP.charts.familyColor(crop.family, 0) + '">' + P.icon(id) + '</span>', label: crop.name || id, sub: sow ? 'plant ' + U.formatDate(sow.from) : '', plant: id, bars: list.map(function (t) { return { from: t.from, to: t.kind === 'sow' ? t.to : t.to, kind: t.kind === 'sow' ? 'plant' : t.kind }; }) };
    });
    var all = tasks.filter(function (t) { return !t.fall; }), from = all.reduce(function (m, t) { return t.from < m ? t.from : m; }, all[0].from), to = all.reduce(function (m, t) { return t.to > m ? t.to : m; }, all[0].to);
    if (today < from && today > U.addDays(from, -50)) from = today;
    var a = U.parseDate(U.addDays(from, -3)); from = U.isoDate(new Date(a.getFullYear(), a.getMonth(), 1, 12)); to = U.addDays(to, 10);
    var groups = [{ title: 'Get ready', rows: prep.map(function (t) { return { icon: '<span class="avatar sm" style="--tint:#b59b6d">🧰</span>', label: t.title, sub: U.formatDate(t.from) + ' – ' + U.formatDate(t.to), bars: [{ from: t.from, to: t.to, kind: 'prep' }] }; }) }];
    if (rows.length) groups.push({ title: 'Seeds & planting', rows: rows });
    return S.ganttHtml(groups, { from: from, to: to }, L, today);
  };

  // ---- Month-by-month detail for the dashboard chart ----------------------------------------------------
  S.monthlyDetail = function (plan) {
    var year = plan.cropRows.length ? Number((plan.cropRows[0].sowDate || '').slice(0, 4)) || new Date().getFullYear() : new Date().getFullYear();
    var d = { start: [], sow: [], harvest: [], lbs: [], lbsBy: [] }, i;
    for (i = 0; i < 12; i++) { d.start.push([]); d.sow.push([]); d.harvest.push([]); d.lbs.push(0); d.lbsBy.push({}); }
    plan.cropRows.forEach(function (r) {
      var phases = S.phases(r), windows = phases.filter(function (p) { return p.kind === 'harvest'; }), days = 0, seenHarvest = {};
      windows.forEach(function (w) { days += Math.max(1, Math.round((U.parseDate(w.to) - U.parseDate(w.from)) / 864e5)); });
      phases.forEach(function (ph) {
        var m = S.monthOf(ph.from); if (m === null || U.parseDate(ph.from).getFullYear() !== year) return;
        if (ph.kind === 'start') d.start[m].push(r.name); else if (ph.kind === 'grow') d.sow[m].push(r.name + (ph.fall ? ' (fall)' : ''));
      });
      windows.forEach(function (w) {
        var a = U.parseDate(w.from), b = U.parseDate(w.to), per = days ? r.yieldLbs / days : 0, cur = new Date(a);
        while (cur < b) { if (cur.getFullYear() === year) { var m = cur.getMonth(); d.lbs[m] += per; d.lbsBy[m][r.name] = (d.lbsBy[m][r.name] || 0) + per; if (!seenHarvest[m]) { seenHarvest[m] = true; d.harvest[m].push(r.name); } } cur.setDate(cur.getDate() + 1); }
      });
    });
    d.lbs = d.lbs.map(function (v) { return Math.round(v * 10) / 10; });
    return d;
  };
}(window.APP));
