(function (APP, global) {
  'use strict';
  /* App shell and mobile-style views: theme, bottom sheets, Home alerts and tasks, bed planner, season overview,
     plant library, plant detail sheet, pest & disease library. */
  var U = APP.utils, P = APP.plants, S = APP.season, A = APP.app = {}, doc = global.document;
  var MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], FULL = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  function $(id) { return doc.getElementById(id); }
  function esc(s) { return U.escape(s); }
  function C() { return APP.controller; }
  function inputs() { return APP.state.inputs; }
  function hasClimate() { var l = inputs().location; return !!(U.parseDate(l.lastFrost50) && U.parseDate(l.firstFrost50)); }
  function avatar(cropId, size, family) { var crop = S.cropById(cropId) || {}; return '<span class="avatar ' + (size || '') + '" style="--tint:' + APP.charts.familyColor(family || crop.family, 0) + '">' + P.icon(cropId) + '</span>'; }

  // ---------------------------------------------------------------- theme
  A.THEME_KEY = 'homestead-theme';
  A.themePref = function () { try { return global.localStorage.getItem(A.THEME_KEY) || 'light'; } catch (e) { return 'light'; } };
  A.applyTheme = function (pref) {
    var mq = global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)'), eff = pref === 'auto' ? (mq && mq.matches ? 'dark' : 'light') : pref, meta = doc.querySelector('meta[name=theme-color]');
    doc.documentElement.setAttribute('data-theme', eff); if (meta) meta.setAttribute('content', eff === 'dark' ? '#0f1a17' : '#f4f0e6');
  };
  A.setTheme = function (pref) {
    try { global.localStorage.setItem(A.THEME_KEY, pref); } catch (e) { /* storage unavailable */ }
    A.applyTheme(pref); A.syncThemeButtons(); global.dispatchEvent(new global.Event('themechange'));
  };
  A.syncThemeButtons = function () { var pref = A.themePref(); doc.querySelectorAll('[data-theme-pref]').forEach(function (b) { b.classList.toggle('active', b.dataset.themePref === pref); }); };

  // ---------------------------------------------------------------- bottom sheet
  A.sheet = {
    isOpen: false, restore: null,
    open: function (content, opts) {
      opts = opts || {}; var root = $('sheet-root'), body = $('sheet-body');
      if (A.sheet.isOpen) A.sheet.finish();
      body.innerHTML = ''; if (typeof content === 'string') body.innerHTML = content; else body.appendChild(content);
      A.sheet.restore = opts.restore || null; root.className = 'sheet-root ' + (opts.cls || ''); root.hidden = false; doc.body.classList.add('sheet-open');
      body.scrollTop = 0; global.requestAnimationFrame(function () { root.classList.add('open'); }); A.sheet.isOpen = true;
    },
    finish: function () { var root = $('sheet-root'); if (A.sheet.restore) { A.sheet.restore(); A.sheet.restore = null; } $('sheet-body').innerHTML = ''; root.hidden = true; root.className = 'sheet-root'; doc.body.classList.remove('sheet-open'); A.sheet.isOpen = false; A.plantId = null; },
    close: function () { var root = $('sheet-root'); if (!A.sheet.isOpen) return; root.classList.remove('open'); global.setTimeout(function () { if (A.sheet.isOpen && !root.classList.contains('open')) A.sheet.finish(); }, 240); }
  };
  A.openMore = function () {
    var node = $('more-content'), holder = $('more-holder'); A.syncThemeButtons();
    A.sheet.open(node, { cls: 'sheet-menu', restore: function () { holder.appendChild(node); } });
  };

  // ---------------------------------------------------------------- app bar / tabs
  A.titles = { dashboard: 'Home', crops: 'Garden', layout: 'Layout', calendar: 'Season', guide: 'Plants', setup: 'Plan setup', activity: 'Activity' };
  A.onTab = function (name) {
    var l = inputs().location, sub = (l.cityLabel || (l.zip ? 'ZIP ' + l.zip : 'Your homestead')) + (l.hardinessZone ? ' · zone ' + l.hardinessZone : '');
    if ($('appbar-title')) $('appbar-title').textContent = A.titles[name] || 'Homestead'; if ($('appbar-sub')) $('appbar-sub').textContent = sub;
    doc.body.dataset.view = name;
  };

  // ---------------------------------------------------------------- Home: weather + tasks
  // Overnight lows (6 pm to 9 am) for the next 16 nights, with sunset time so you know when to act.
  A.forecast = function () {
    var l = inputs().location, lat = Number(l.latitude), lon = Number(l.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return null;
    var key = lat.toFixed(2) + ',' + lon.toFixed(2);
    if (A._fc && A._fc.key === key && Date.now() - A._fc.at < 1800000) return A._fc;
    if (A._fcBusy === key || !APP.network || !APP.dom.isOnline()) return A._fc && A._fc.key === key ? A._fc : null;
    A._fcBusy = key;
    APP.network.fetchJson('https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&hourly=temperature_2m&daily=sunset&temperature_unit=fahrenheit&timezone=auto&forecast_days=16').then(function (d) {
      var ht = d.hourly.time, hv = d.hourly.temperature_2m, days = d.daily.time, sun = d.daily.sunset, nights = [];
      days.forEach(function (day, k) {
        var next = days[k + 1] || U.addDays(day, 1), from = day + 'T18:00', to = next + 'T09:00', min = null, n = 0, j;
        for (j = 0; j < ht.length; j++) if (ht[j] >= from && ht[j] < to && hv[j] !== null) { n++; if (min === null || hv[j] < min) min = hv[j]; }
        if (n >= 8 && min !== null) nights.push({ date: day, min: min, sunset: sun[k] });
      });
      A._fc = { key: key, at: Date.now(), nights: nights };
    }).catch(function () { A._fc = { key: key, at: Date.now(), nights: [], error: true }; }).then(function () { A._fcBusy = null; A.renderHomeAlerts(); });
    return A._fc && A._fc.key === key ? A._fc : null;
  };
  function dayLabel(iso, opts) { return U.parseDate(iso).toLocaleDateString(undefined, opts || { weekday: 'short', month: 'short', day: 'numeric' }); }
  A.renderHomeAlerts = function () {
    var el = $('home-alerts'); if (!el) return; var l = inputs().location, html = '', fc = A.forecast(), today = U.isoDate(new Date());
    if (fc && fc.nights && fc.nights.length) {
      var nights = fc.nights, freeze = nights.filter(function (n) { return n.min <= 32; })[0], frost = nights.filter(function (n) { return n.min <= 36; })[0], hit = freeze || frost;
      var strip = '<div class="frost-strip" aria-label="Overnight lows">' + nights.slice(0, 16).map(function (n) {
        var cls = n.min <= 28 ? 'hard' : n.min <= 32 ? 'freeze' : n.min <= 36 ? 'frost' : '';
        return '<div class="fs-night ' + cls + '"><span>' + esc(dayLabel(n.date, { weekday: 'short' })) + '</span><b>' + U.parseDate(n.date).getDate() + '</b><em>' + Math.round(n.min) + '°</em></div>';
      }).join('') + '</div><p class="fs-key"><span class="k hard"></span>≤28° hard freeze <span class="k freeze"></span>≤32° freeze <span class="k frost"></span>≤36° frost possible · lows are overnight, 6 pm to 9 am</p>';
      if (hit) {
        var days = Math.round((U.parseDate(hit.date) - U.parseDate(today)) / 864e5), when = days <= 0 ? 'tonight' : days === 1 ? 'tomorrow night' : 'in ' + days + ' days',
          level = hit.min <= 28 ? 'Hard freeze' : hit.min <= 32 ? 'Freeze' : 'Frost possible', sun = hit.sunset ? new Date(hit.sunset).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '',
          plan = APP.state.results && APP.state.results.plan, tender = plan ? plan.cropRows.filter(function (r) { var c = S.cropById(r.cropId); return c && c.frostTender; }) : [],
          frostNights = nights.filter(function (n) { return n.min <= 36; }).length;
        html += '<article class="alert-card frost"><div class="al-main"><h3>' + level + ' ' + when + '</h3><p class="al-meta">🌙 Night of ' + esc(dayLabel(hit.date)) + ' · low <b>' + Math.round(hit.min) + '°F</b>' + (frostNights > 1 ? ' · ' + frostNights + ' cold nights in the next 16' : '') + '</p>' +
          '<p class="al-deadline">⏰ Bring in or cover tender plants <b>before sunset on ' + esc(dayLabel(hit.date)) + (sun ? ' (' + esc(sun) + ')' : '') + '</b>.</p>' +
          (tender.length ? '<p class="al-tip">Frost-tender in your plan: ' + tender.map(function (r) { return P.icon(r.cropId) + ' ' + esc(r.name); }).join(' · ') + '</p>' : '') + '</div><span class="al-icon" aria-hidden="true">❄️</span>' + strip + '</article>';
      } else {
        var coldest = nights.reduce(function (m, n) { return n.min < m.min ? n : m; }, nights[0]);
        html += '<article class="alert-card ok"><div class="al-main"><h3>No frost in the next ' + nights.length + ' nights</h3><p class="al-meta">Coldest night: ' + Math.round(coldest.min) + '°F on ' + esc(dayLabel(coldest.date)) + '. Check back daily; forecasts shift.</p></div><span class="al-icon" aria-hidden="true">🌤️</span>' + strip + '</article>';
      }
    } else if (hasLocation()) html += '<article class="alert-card info"><div class="al-main"><h3>Frost forecast</h3><p class="al-meta">' + (fc && fc.error ? 'The forecast could not be loaded. Check your connection.' : 'Loading the 16-night forecast…') + '</p></div><span class="al-icon" aria-hidden="true">🌡️</span></article>';
    if (hasClimate()) {
      var year = inputs().year, cur = new Date().getFullYear(), over = year === cur && today >= l.firstFrost50, ctx = '', action = '';
      if (today < l.lastFrost50) ctx = 'Last spring frost is typically around ' + U.formatDate(l.lastFrost50) + ' (' + Math.max(0, Math.round((U.parseDate(l.lastFrost50) - new Date()) / 864e5)) + ' days).';
      else if (today < l.firstFrost50) ctx = 'First fall frost is typically around ' + U.formatDate(l.firstFrost50) + ' (' + Math.max(0, Math.round((U.parseDate(l.firstFrost50) - new Date()) / 864e5)) + ' days).';
      else if (over) { ctx = 'The ' + year + ' growing season has wrapped up. Plan the next one now: you will get a prep checklist and a Gantt chart of what to do and when.'; action = '<button type="button" class="button primary compact" data-plan-year="' + (year + 1) + '">Plan ' + (year + 1) + '</button>'; }
      else ctx = 'This plan is for ' + year + '.';
      html += '<article class="alert-card info"><div class="al-main"><h3>Season ' + year + '</h3><p class="al-meta">' + esc(ctx) + '</p>' + action + '</div><span class="al-icon" aria-hidden="true">🌱</span></article>';
    }
    el.innerHTML = html;
  };
  function hasLocation() { var l = inputs().location, lat = Number(l.latitude), lon = Number(l.longitude); return Number.isFinite(lat) && Number.isFinite(lon) && !(lat === 0 && lon === 0); }
  A.renderHomeTasks = function () {
    var el = $('home-tasks'); if (!el || !APP.state.results) return;
    var tasks = APP.growGuide.tasks(APP.state.results.plan, inputs()), today = U.isoDate(new Date()), weekAgo = U.addDays(today, -10),
      list = tasks.filter(function (t) { return !t.done && t.date >= weekAgo; }).slice(0, 6), icons = { Prepare: '🧰', Plant: '🌱', Care: '💧', Harvest: '🧺', 'Start seeds': '🪴', 'Harden off': '🌤️' };
    var doneList = tasks.filter(function (t) { return t.done; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }),
      doneHtml = doneList.length ? '<details class="done-tasks"' + (A.doneOpen ? ' open' : '') + ' data-done-details><summary>Completed (' + doneList.length + ')</summary>' + doneList.map(function (t) {
        return '<div class="task-row is-done"><button type="button" class="check-circle checked" data-home-undo="' + esc(t.id) + '" aria-label="Mark not done" title="Tap to undo">✓</button><span class="task-ico">' + (icons[t.category] || '🌿') + '</span><div class="task-main"><strong>' + esc(t.title) + '</strong><small>' + esc(t.category) + ' · ' + U.formatDate(t.date) + '</small></div><button type="button" class="text-button" data-home-undo="' + esc(t.id) + '">Undo</button></div>';
      }).join('') + '</details>' : '';
    if (!list.length) { el.innerHTML = '<div class="empty-state">No open tasks. Nice work!</div>' + doneHtml; return; }
    el.innerHTML = list.map(function (t) {
      var overdue = t.date < today, crop = t.cropId || t.id.split('-').slice(1, -1).join('-');
      return '<div class="task-row' + (overdue ? ' overdue' : '') + '"><button type="button" class="check-circle" data-home-task="' + esc(t.id) + '" aria-label="Mark done"></button><span class="task-ico">' + (icons[t.category] || '🌿') + '</span><div class="task-main"><strong>' + esc(t.title) + '</strong><small>' + esc(t.category) + ' · ' + (overdue ? 'was due ' : '') + U.formatDate(t.date) + '</small></div>' + (S.cropById(crop) ? '<button type="button" class="task-plant" data-plant="' + esc(crop) + '" aria-label="Open plant">' + avatar(crop, 'sm') + '</button>' : '') + '</div>';
    }).join('') + doneHtml;
  };

  // ---------------------------------------------------------------- Garden: bed planner
  A.bedMonth = new Date().getMonth(); A.bedAll = false;
  function activeInMonth(row, m, year) {
    var a = year + '-' + String(m + 1).padStart(2, '0') + '-01', b = U.isoDate(new Date(year, m + 1, 0, 12));
    return S.phases(row).some(function (ph) { return ph.from <= b && ph.to >= a; });
  }
  A.renderBeds = function () {
    var el = $('bed-planner'); if (!el) return;
    if (!APP.state.results) { el.innerHTML = ''; return; }
    var plan = APP.state.results.plan, year = inputs().year, today = new Date().getMonth();
    if (!A._monthChosen) { // first view: today's month if anything is growing, otherwise the busiest month
      var counts = MONTHS.map(function (_, i) { return plan.cropRows.filter(function (r) { return activeInMonth(r, i, year); }).length; }), best = 0;
      counts.forEach(function (n, i) { if (n > counts[best]) best = i; });
      A.bedMonth = year === new Date().getFullYear() && counts[today] > 0 ? today : best; A._monthChosen = true; A._pillShown = false;
    }
    var m = A.bedMonth;
    var pills = MONTHS.map(function (n, i) { return '<button type="button" class="month-pill' + (i === m ? ' active' : '') + (i === today && year === new Date().getFullYear() ? ' now' : '') + '" data-bed-month="' + i + '">' + n + '</button>'; }).join('');
    var sunMap = C().sunMap();
    var beds = plan.bedRows.map(function (b) {
      var sunH = sunMap[b.bedId], rows = plan.cropRows.filter(function (r) { return r.bedId === b.bedId; }), fill = b.areaSqFt ? Math.round(b.usedSqFt / b.areaSqFt * 100) : 0, shown = 0;
      var circles = rows.map(function (r) {
        var on = activeInMonth(r, m, year); if (!on && !A.bedAll) return ''; shown++;
        var size = Math.round(U.clamp(46 + Math.sqrt(r.plants) * 6, 50, 92));
        var low = sunH !== undefined && r.shadeTolerance === 'full' && sunH < 6;
        return '<button type="button" class="plant-bubble' + (on ? '' : ' dim') + (low ? ' lowsun' : '') + '" style="--s:' + size + 'px;--tint:' + APP.charts.familyColor(r.family, 0) + '" data-plant="' + esc(r.cropId) + '"' + (low ? ' title="Needs more sun than this bed gets"' : '') + '><span class="pb-emoji">' + P.icon(r.cropId) + '</span><em>×' + r.plants + '</em>' + (low ? '<b class="pb-warn">☀!</b>' : '') + '<small>' + esc(r.name) + '</small></button>';
      }).join('');
      var empty = !shown ? '<p class="bed-empty">' + (rows.length ? 'Nothing is growing here in ' + FULL[m] + '.' : 'No plants in this bed yet.') + '</p>' : '';
      return '<article class="bed-tile"><header><div><h3>' + esc(b.name) + '</h3><p>' + b.widthFt + ' × ' + b.lengthFt + ' ft · ' + b.usedSqFt + ' of ' + b.areaSqFt + ' ft² used</p>' + (sunH !== undefined ? '<span class="sun-chip ' + (sunH < 4 ? 'bad' : sunH < 6 ? 'warn' : 'good') + '">☀ ' + sunH + ' h direct sun</span>' : '') + '</div><span class="fill-ring ' + (b.remainingSqFt < 0 ? 'over' : '') + '" style="--p:' + Math.min(100, fill) + '">' + fill + '%</span></header><div class="bed-soil">' + circles + empty + '</div><button type="button" class="bed-add" data-add-to-bed="' + esc(b.bedId) + '">＋ Add plant</button></article>';
    }).join('');
    el.innerHTML = '<div class="month-bar"><div class="month-pills" id="month-pills">' + pills + '</div></div><label class="switch-row"><input type="checkbox" data-bed-all ' + (A.bedAll ? 'checked' : '') + '> Show everything planned for these beds</label><div class="bed-grid">' + (beds || '<div class="empty-state">Add garden beds in Plan setup.</div>') + '</div>';
    var active = el.querySelector('.month-pill.active'); if (active && active.scrollIntoView && !A._pillShown) { A._pillShown = true; try { active.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) { /* older browsers */ } }
  };
  A.openAdd = function (bedId) {
    var bed = inputs().beds.find(function (b) { return b.id === bedId; });
    A.addBedId = bedId;
    A.sheet.open('<div class="sheet-head"><h2>Add a plant</h2><p>' + (bed ? 'To ' + esc(bed.name) : 'To your garden') + '</p></div><input id="add-search" class="search-input" type="search" placeholder="Search plants" autocomplete="off"><div id="add-results" class="pick-list"></div>', { cls: 'sheet-tall' });
    A.renderAddResults('');
  };
  A.renderAddResults = function (q) {
    var el = $('add-results'); if (!el) return; q = String(q || '').toLowerCase(); var sel = inputs().selectedCropIds;
    el.innerHTML = APP.data.crops.filter(function (c) { return !q || c.name.toLowerCase().indexOf(q) >= 0 || c.family.toLowerCase().indexOf(q) >= 0; }).map(function (c) {
      return '<button type="button" class="pick-row" data-add-crop="' + esc(c.id) + '">' + avatar(c.id, '') + '<span><strong>' + esc(c.name) + '</strong><small>' + esc(c.family) + ' · ' + (c.coolSeason ? 'cool season' : 'warm season') + '</small></span>' + (sel.indexOf(c.id) >= 0 ? '<em class="in-plan">In plan</em>' : '<em class="plus">＋</em>') + '</button>';
    }).join('') || '<div class="empty-state">No plants match.</div>';
  };

  // ---------------------------------------------------------------- Season overview
  A.renderSeason = function () {
    var el = $('season-timeline'); if (!el) return;
    if (!APP.state.results || !hasClimate()) { el.innerHTML = ''; return; }
    var l = inputs().location;
    el.innerHTML = '<div class="season-top"><div><h3>' + inputs().year + '</h3><p>Frost-aware timing for your plan. Tap a plant for details and to adjust its date.</p></div><div class="season-frost"><span>Last frost ≈ <b>' + esc(U.formatDate(l.lastFrost50)) + '</b></span><span>First frost ≈ <b>' + esc(U.formatDate(l.firstFrost50)) + '</b></span></div></div><div class="season-scroll">' + S.timelineHtml(APP.state.results.plan, inputs()) + '</div>';
  };

  // ---------------------------------------------------------------- Plan ahead (roadmap)
  A.showAllRoad = false;
  A.renderRoadmap = function () {
    var el = $('season-roadmap'); if (!el) return;
    if (!APP.state.results || !hasClimate()) { el.innerHTML = ''; return; }
    var plan = APP.state.results.plan, inp = inputs(), year = inp.year, cur = new Date().getFullYear(), today = U.isoDate(new Date()), rm = S.roadmap(plan, inp), tasks = rm.tasks, done = inp.taskStatus;
    var over = year === cur && today >= inp.location.firstFrost50, past = year < cur, target = past ? cur : year + 1;
    var switcher = '<div class="year-switch" role="group" aria-label="Planning year"><button type="button" data-year-step="-1" aria-label="Previous year"' + (year <= cur - 1 ? ' disabled' : '') + '>‹</button><strong>' + year + '</strong><button type="button" data-year-step="1" aria-label="Next year"' + (year >= cur + 3 ? ' disabled' : '') + '>›</button></div>';
    var cta = over || past ? '<div class="rm-cta"><div><strong>' + (past ? year + ' is in the past.' : 'The ' + year + ' season is wrapped up.') + '</strong><span>Plan ' + target + ': your dates move to next year and this season is saved so crop rotation is checked.</span></div><button type="button" class="button primary" data-plan-year="' + target + '">Plan ' + target + '</button></div>' : '';
    var icons = { prep: '🧰', start: '🪴', harden: '🌤️', sow: '🌱', fall: '🍂' };
    function row(t) {
      var st = S.taskState(t, today, !!done[t.id]), d = Math.round((U.parseDate(t.from) - U.parseDate(today)) / 864e5), crop = t.cropId ? S.cropById(t.cropId) : null,
        chip = st === 'late' ? '<em class="rm-chip late">Overdue</em>' : st === 'now' ? '<em class="rm-chip now">Do now</em>' : st === 'soon' ? '<em class="rm-chip soon">' + (d <= 1 ? 'Tomorrow' : 'In ' + d + ' days') + '</em>' : st === 'done' ? '<em class="rm-chip ok">Done</em>' : '';
      return '<div class="rm-row ' + st + '"><button type="button" class="check-circle' + (st === 'done' ? ' on' : '') + '" data-road-done="' + esc(t.id) + '" aria-label="' + (st === 'done' ? 'Mark not done' : 'Mark done') + '">' + (st === 'done' ? '✓' : '') + '</button><span class="task-ico">' + (icons[t.kind] || '🌿') + '</span><div class="task-main"><strong>' + esc(t.title) + '</strong><small>' + esc(t.detail) + '</small><small class="rm-dates">' + esc(U.formatDate(t.from) + (t.to !== t.from ? ' – ' + U.formatDate(t.to) : '')) + '</small></div>' + chip + (crop ? '<button type="button" class="task-plant" data-plant="' + esc(crop.id) + '" aria-label="Open ' + esc(crop.name) + '">' + avatar(crop.id, 'sm') + '</button>' : '') + '</div>';
    }
    var open = tasks.filter(function (t) { return !done[t.id]; }), focus = open.filter(function (t) { var st = S.taskState(t, today, false); return st === 'late' || st === 'now' || st === 'soon'; }), later = open.filter(function (t) { return focus.indexOf(t) < 0; }), doneList = tasks.filter(function (t) { return done[t.id]; });
    var list = focus.length ? focus.map(row).join('') : '<div class="empty-state">Nothing is due in the next 45 days.' + (later.length ? ' Next up: <b>' + esc(later[0].title) + '</b> on ' + esc(U.formatDate(later[0].from)) + '.' : '') + '</div>';
    var more = later.length + doneList.length;
    el.innerHTML = '<div class="rm-head"><div><p class="eyebrow">PLAN AHEAD</p><h3>Get ready for the ' + year + ' season</h3><p>Everything to do before and during planting, dated from your frost dates (last spring frost ≈ ' + esc(U.formatDate(inp.location.lastFrost50)) + ').</p></div>' + switcher + '</div>' + cta +
      '<div class="season-scroll">' + S.roadmapGantt(tasks, inp, today) + '</div>' +
      '<h4 class="rm-sub">What to do now</h4><div class="rm-list">' + list + '</div>' +
      (more ? '<button type="button" class="button secondary full" data-road-all>' + (A.showAllRoad ? 'Hide' : 'Show') + ' ' + more + ' later and completed steps</button>' + (A.showAllRoad ? '<div class="rm-list">' + later.concat(doneList).map(row).join('') + '</div>' : '') : '');
  };

  // ---------------------------------------------------------------- Plant library
  A.lib = { q: '', f: 'all' };
  A.renderLibrary = function () {
    var el = $('lib-results'); if (!el) return; var q = A.lib.q.toLowerCase(), sel = inputs().selectedCropIds;
    var list = APP.data.crops.filter(function (c) {
      if (q && c.name.toLowerCase().indexOf(q) < 0 && c.family.toLowerCase().indexOf(q) < 0) return false;
      if (A.lib.f === 'mine') return sel.indexOf(c.id) >= 0; if (A.lib.f === 'cool') return c.coolSeason; if (A.lib.f === 'warm') return !c.coolSeason; return true;
    });
    el.innerHTML = list.map(function (c) { return '<button type="button" class="lib-card" data-plant="' + esc(c.id) + '">' + avatar(c.id, 'lg') + '<strong>' + esc(c.name) + '</strong><small>' + esc(c.family) + '</small>' + (sel.indexOf(c.id) >= 0 ? '<em class="in-plan">In plan</em>' : '') + '</button>'; }).join('') || '<div class="empty-state">No plants match.</div>';
    doc.querySelectorAll('[data-lib-filter]').forEach(function (b) { b.classList.toggle('active', b.dataset.libFilter === A.lib.f); });
  };
  A.pest = { q: '', t: 'all', mine: false };
  A.renderPests = function () {
    var el = $('pest-results'); if (!el) return; var q = A.pest.q.toLowerCase(), sel = inputs().selectedCropIds;
    var list = P.problems.filter(function (p) {
      if (A.pest.t !== 'all' && p.type !== A.pest.t) return false;
      if (q && (p.name + ' ' + p.symptoms + ' ' + p.affects.join(' ')).toLowerCase().indexOf(q) < 0) return false;
      if (A.pest.mine) return sel.some(function (id) { return P.problemsFor(id).indexOf(p) >= 0; });
      return true;
    });
    el.innerHTML = list.map(function (p) { return '<button type="button" class="problem-card ' + p.type + '" data-problem="' + p.id + '"><span class="pr-emoji">' + p.emoji + '</span><span><strong>' + esc(p.name) + '</strong><small>' + esc(P.typeLabel[p.type]) + ' · ' + esc(A.affectsText(p)) + '</small></span><i>›</i></button>'; }).join('') || '<div class="empty-state">Nothing matches.</div>';
    doc.querySelectorAll('[data-pest-type]').forEach(function (b) { b.classList.toggle('active', b.dataset.pestType === A.pest.t); });
    var mine = doc.querySelector('[data-pest-mine]'); if (mine) mine.checked = A.pest.mine;
  };
  A.affectsText = function (p) {
    if (p.affects.indexOf('*') >= 0) return 'Most plants';
    return p.affects.map(function (a) { var c = S.cropById(a); return c ? c.name : a; }).slice(0, 3).join(', ') + (p.affects.length > 3 ? '…' : '');
  };
  A.openProblem = function (id) {
    var p = P.problems.find(function (x) { return x.id === id; }); if (!p) return;
    var mine = inputs().selectedCropIds.filter(function (c) { return P.problemsFor(c).indexOf(p) >= 0; }), names = mine.map(function (c) { return (S.cropById(c) || {}).name; });
    function sec(t, body) { return '<section class="pr-sec"><h4>' + t + '</h4><p>' + esc(body) + '</p></section>'; }
    A.sheet.open('<div class="pr-hero ' + p.type + '"><span class="pr-big">' + p.emoji + '</span><div><span class="tag-chip">' + esc(P.typeLabel[p.type]) + '</span><h2>' + esc(p.name) + '</h2><p>' + esc(A.affectsText(p)) + ' · ' + esc(p.season) + '</p></div></div>' +
      (names.length ? '<div class="note-chip">⚠ Could affect your: ' + esc(names.join(', ')) + '</div>' : '') + sec('What it looks like', p.symptoms) + sec('How to check', p.confirm) + sec('What to do', p.control) + sec('Prevention', p.prevent) +
      '<p class="hint">General guidance only. Confirm unusual or severe problems with your local cooperative-extension office before using any treatment, and follow product labels.</p>', { cls: 'sheet-tall' });
  };

  // ---------------------------------------------------------------- Plant detail sheet
  A.plantTab = 'overview';
  A.pseudoRow = function (crop) {
    var L = inputs().location; if (!hasClimate()) return null;
    var sow = S.ruleSow(crop, L);
    return { cropId: crop.id, name: crop.name, family: crop.family, plants: 0, sowDate: sow, harvestDate: U.addDays(sow, crop.daysToMaturity), fallSowDate: crop.coolSeason ? U.addDays(crop.frostTender ? L.firstFrost10 : L.firstFrost50, -crop.daysToMaturity - 14) : '' };
  };
  A.openPlant = function (id, tab) {
    var crop = S.cropById(id); if (!crop) return;
    A.plantId = id; A.plantTab = tab || 'overview'; A.sheet.open(A.plantHtml(id), { cls: 'sheet-tall' });
  };
  A.refreshPlant = function () { if (!A.sheet.isOpen || !A.plantId) return; var body = $('sheet-body'), top = body.scrollTop; body.innerHTML = A.plantHtml(A.plantId); body.scrollTop = top; };
  A.findBar = function (crop, row, iso) {
    var year = inputs().year, L = inputs().location, w = S.window(crop, inputs()), f = function (d) { return (S.frac(d, year) * 100).toFixed(2) + '%'; };
    var win = w.spring, style = '--f1:' + f(L.lastFrost50) + ';--f2:' + f(L.firstFrost50) + ';--w1:' + f(win[0]) + ';--w2:' + f(win[1]) + ';--m:' + f(iso || row.sowDate) + (w.fall ? ';--v1:' + f(w.fall[0]) + ';--v2:' + f(w.fall[1]) : '');
    return '<div class="find-bar" style="' + style + '"><div class="fb-months">' + MONTHS.map(function (m) { return '<span>' + m[0] + '</span>'; }).join('') + '</div><div class="fb-track"><i class="fb-frost a"></i><i class="fb-frost b"></i><i class="fb-win"></i>' + (w.fall ? '<i class="fb-win fall"></i>' : '') + '<i class="fb-marker"></i></div><div class="fb-key"><span><i class="k-frost"></i>Frost risk</span><span><i class="k-win"></i>Ideal window</span><span><i class="k-mark"></i>Your date</span></div></div>';
  };
  A.plantHtml = function (id) {
    var crop = S.cropById(id), inp = inputs(), plan = APP.state.results && APP.state.results.plan, inPlan = inp.selectedCropIds.indexOf(id) >= 0, row = plan && plan.cropRows.find(function (r) { return r.cropId === id; }) || A.pseudoRow(crop), nb = P.neighbours(id), problems = P.problemsFor(id), tab = A.plantTab;
    var tabs = [['overview', 'Overview'], ['neighbours', 'Neighbours'], ['care', 'Care'], ['problems', 'Pests & diseases'], ['notes', 'Notes']].map(function (t) { return '<button type="button" class="seg-btn' + (tab === t[0] ? ' active' : '') + '" data-plant-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('');
    var head = '<div class="plant-head">' + avatar(id, 'xl') + '<div class="ph-text"><span class="tag-chip">' + esc(crop.family) + '</span><h2>' + esc(crop.name) + '</h2><p>' + (crop.coolSeason ? 'Cool-season' : 'Warm-season') + (crop.frostTender ? ' · frost tender' : ' · frost hardy') + '</p></div></div><div class="plant-cta"><button type="button" class="button ' + (inPlan ? 'secondary' : 'primary') + '" data-plant-toggle="' + id + '">' + (inPlan ? '✓ In your plan · remove' : '＋ Add to my plan') + '</button></div><div class="seg-tabs" role="tablist">' + tabs + '</div>';
    var body = '';
    if (tab === 'overview') {
      body += '<section class="pcard"><h4>Season overview</h4>' + (row ? S.monthStripHtml(row) : '<p class="hint">Set up your location to see timing for your climate.</p>') + '</section>';
      if (row) {
        var iso = row.sowDate, a = S.assess(crop, inp, iso), w = S.window(crop, inp);
        body += '<section class="pcard find"><h4>Find the perfect time</h4><p id="pf-text" class="pf-text ' + a.status + '">' + esc(a.text) + '</p>' + A.findBar(crop, row, iso) +
          '<p class="hint">Ideal spring window: <b>' + esc(U.formatDate(w.spring[0])) + ' – ' + esc(U.formatDate(w.spring[1])) + '</b>' + (w.fall ? ' · fall: <b>' + esc(U.formatDate(w.fall[0])) + ' – ' + esc(U.formatDate(w.fall[1])) + '</b>' : '') + '</p>' +
          (inPlan ? '<label class="date-field">Planting date<input type="date" id="plant-date" value="' + esc(iso) + '"></label><div class="pf-actions"><button type="button" class="button secondary" data-plant-ideal="' + id + '">Use ideal date</button><button type="button" class="button primary" data-plant-confirm="' + id + '">Confirm date</button></div>' : '<p class="hint">Add this plant to your plan to set its planting date.</p>') + '</section>';
      }
      var ph = APP.growGuide.phRanges[id] || [6, 7];
      body += '<div class="tile-grid"><button type="button" class="tile" data-plant-tab="neighbours"><span class="t-ico">💚</span><strong>Neighbours</strong><small>' + nb.good.length + ' good · ' + nb.bad.length + ' to avoid</small></button><div class="tile"><span class="t-ico">📏</span><strong>Distances</strong><small>' + crop.spacingIn + '″ apart · ' + (P.rowIn[id] || crop.spacingIn) + '″ rows</small></div><button type="button" class="tile" data-plant-tab="problems"><span class="t-ico">🐛</span><strong>Diseases &amp; pests</strong><small>' + problems.length + ' to watch for</small></button></div>';
      body += '<section class="pcard"><h4>Quick facts</h4><div class="fact-grid">' + [['Days to harvest', crop.daysToMaturity], ['Light', P.light[crop.shadeTolerance || 'full'].split(' (')[0]], ['Soil pH', ph[0] + '–' + ph[1]], ['Sowing depth', (P.depthIn[id] || .5) + ' in'], ['Yield / plant', crop.yieldLbsPerPlant + ' lb'], ['Frost', crop.frostTender ? 'Tender' : 'Hardy']].map(function (f) { return '<div><span>' + f[0] + '</span><strong>' + esc(f[1]) + '</strong></div>'; }).join('') + '</div></section>';
    } else if (tab === 'neighbours') {
      body += '<section class="pcard"><h4>Companion planting</h4>' + A.graphHtml(id, nb) + '<div class="nb-legend"><span class="ok">♥ Good neighbour</span><span class="no">✕ Keep apart</span></div></section>';
      var chip = function (o, bad) { var c = S.cropById(o); return '<button type="button" class="nb-chip ' + (bad ? 'no' : 'ok') + '" data-plant="' + esc(o) + '">' + avatar(o, 'sm') + '<span>' + esc(c.name) + (inp.selectedCropIds.indexOf(o) >= 0 ? ' <em>in plan</em>' : '') + '</span></button>'; };
      body += '<section class="pcard"><h4>Plant with</h4><div class="chip-wrap">' + (nb.good.map(function (o) { return chip(o, false); }).join('') || '<p class="hint">No specific companions listed.</p>') + '</div></section>';
      body += '<section class="pcard"><h4>Keep apart</h4><div class="chip-wrap">' + (nb.bad.map(function (o) { return chip(o, true); }).join('') || '<p class="hint">No strong conflicts listed.</p>') + '</div><p class="hint">Companion benefits vary and are not guaranteed pest control. Plants of the same family often share pests and diseases, so rotate and separate them.</p></section>';
    } else if (tab === 'care') {
      body += '<section class="pcard care-inline">' + APP.growGuide.careHtml(APP.growGuide.careProfile(crop, 'none')) + '</section>';
    } else if (tab === 'problems') {
      body += problems.map(function (p) { return '<button type="button" class="problem-card ' + p.type + '" data-problem="' + p.id + '"><span class="pr-emoji">' + p.emoji + '</span><span><strong>' + esc(p.name) + '</strong><small>' + esc(P.typeLabel[p.type]) + ' · ' + esc(p.season) + '</small></span><i>›</i></button>'; }).join('') || '<div class="empty-state">No common problems listed.</div>';
    } else {
      body += '<section class="pcard"><h4>My notes</h4><textarea id="plant-note-sheet" rows="6" placeholder="Varieties, where you planted, what worked, lessons learned…">' + esc(inp.plantNotes[id] || '') + '</textarea><button type="button" class="button primary" data-plant-note="' + id + '">Save note</button></section>';
    }
    return head + '<div class="plant-body">' + body + '</div>';
  };
  A.graphHtml = function (id, nb) {
    var items = nb.good.slice(0, 6).map(function (o) { return { id: o, bad: false }; }).concat(nb.bad.slice(0, 4).map(function (o) { return { id: o, bad: true }; }));
    if (!items.length) return '<p class="hint">No specific companions listed for this plant.</p>';
    var cx = 170, cy = 165, R = 118, n = items.length, parts = [];
    items.forEach(function (it, i) {
      var ang = (-90 + i * 360 / n) * Math.PI / 180, x = cx + Math.cos(ang) * R, y = cy + Math.sin(ang) * R, mx = cx + Math.cos(ang) * R * .52, my = cy + Math.sin(ang) * R * .52, c = S.cropById(it.id), col = it.bad ? '#d95c4a' : '#3d8b5a';
      parts.push('<line x1="' + cx + '" y1="' + cy + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="' + col + '" stroke-width="2.5" ' + (it.bad ? 'stroke-dasharray="6 5"' : '') + ' opacity=".75"/>');
      parts.push('<g class="nb-node" data-plant="' + esc(it.id) + '" tabindex="0" role="button" aria-label="' + esc(c.name) + '"><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="27" class="nb-circle" stroke="' + col + '"/><text x="' + x.toFixed(1) + '" y="' + (y + 8).toFixed(1) + '" text-anchor="middle" font-size="24">' + P.icon(it.id) + '</text><text x="' + x.toFixed(1) + '" y="' + (y + 44).toFixed(1) + '" text-anchor="middle" class="nb-name">' + esc(c.name) + '</text></g>');
      parts.push('<g><circle cx="' + mx.toFixed(1) + '" cy="' + my.toFixed(1) + '" r="11" fill="' + col + '"/><text x="' + mx.toFixed(1) + '" y="' + (my + 5).toFixed(1) + '" text-anchor="middle" font-size="13" fill="#fff" font-weight="700">' + (it.bad ? '✕' : '♥') + '</text></g>');
    });
    parts.push('<circle cx="' + cx + '" cy="' + cy + '" r="40" class="nb-center"/><text x="' + cx + '" y="' + (cy + 13) + '" text-anchor="middle" font-size="36">' + P.icon(id) + '</text>');
    return '<svg class="nb-graph" viewBox="0 0 340 330" role="img" aria-label="Neighbour graph">' + parts.join('') + '</svg>';
  };

  // ---------------------------------------------------------------- actions
  A.togglePlant = function (id) {
    var sel = inputs().selectedCropIds, i = sel.indexOf(id);
    if (i >= 0) { sel.splice(i, 1); delete inputs().assignments[id]; } else sel.push(id);
    C().renderPickers(); C().generate(i >= 0 ? 'Plant removed' : 'Plant added');
  };
  A.addToBed = function (cropId) {
    var sel = inputs().selectedCropIds; if (sel.indexOf(cropId) < 0) sel.push(cropId);
    if (A.addBedId) inputs().assignments[cropId] = A.addBedId;
    A.sheet.close(); C().renderPickers(); C().generate('Plant added from the bed planner');
  };
  A.confirmDate = function (id) {
    var v = ($('plant-date') || {}).value, o = inputs().cropOverrides; if (!U.parseDate(v)) return;
    o[id] = o[id] || {}; o[id].sowDate = v; C().generate('Planting date set'); C().message('', '');
  };
  A.idealDate = function (id) { var o = inputs().cropOverrides[id]; if (o) delete o.sowDate; C().generate('Planting date reset'); };
  A.completeTask = function (id, toggle) { A.doneOpen = A.doneOpen && !!toggle; inputs().taskStatus[id] = toggle ? !inputs().taskStatus[id] : true; APP.storage.save(); A.renderHomeTasks(); A.renderRoadmap(); if (C().renderGuide && APP.state.results) C().renderGuide(); };

  // ---------------------------------------------------------------- render + init
  A.render = function () {
    A.renderHomeAlerts(); A.renderHomeTasks(); A.renderBeds(); A.renderRoadmap(); A.renderSeason(); A.renderLibrary(); A.renderPests(); A.refreshPlant(); A.onTab(APP.state.ui.activeTab);
  };
  A.init = function () {
    A.syncThemeButtons(); A.renderLibrary(); A.renderPests();
    doc.addEventListener('click', function (e) {
      var t = e.target, el;
      if ((el = t.closest('[data-plant]'))) { A.openPlant(el.dataset.plant, A.sheet.isOpen && A.plantId ? 'overview' : 'overview'); return; }
      if ((el = t.closest('[data-plant-tab]'))) { A.plantTab = el.dataset.plantTab; A.refreshPlant(); return; }
      if ((el = t.closest('[data-plant-toggle]'))) { A.togglePlant(el.dataset.plantToggle); return; }
      if ((el = t.closest('[data-plant-confirm]'))) { A.confirmDate(el.dataset.plantConfirm); return; }
      if ((el = t.closest('[data-plant-ideal]'))) { A.idealDate(el.dataset.plantIdeal); return; }
      if ((el = t.closest('[data-plant-note]'))) { inputs().plantNotes[el.dataset.plantNote] = ($('plant-note-sheet') || {}).value || ''; APP.storage.save(); el.textContent = 'Saved ✓'; return; }
      if ((el = t.closest('[data-problem]'))) { A.openProblem(el.dataset.problem); return; }
      if ((el = t.closest('[data-bed-month]'))) { A.bedMonth = Number(el.dataset.bedMonth); A._monthChosen = true; A.renderBeds(); return; }
      if ((el = t.closest('[data-add-to-bed]'))) { A.openAdd(el.dataset.addToBed); return; }
      if ((el = t.closest('[data-add-crop]'))) { A.addToBed(el.dataset.addCrop); return; }
      if (t.closest('[data-addtree-confirm]')) { C().confirmAddTree(); return; }
      if ((el = t.closest('[data-brush-mode]'))) { var bm = inputs && APP.state.ui; bm.brush = bm.brush || { mode: 'tree', size: 25 }; bm.brush.mode = el.dataset.brushMode; C().syncBrushPanel(); return; }
      if ((el = t.closest('[data-brush-size]'))) { APP.state.ui.brush = APP.state.ui.brush || { mode: 'tree', size: 25 }; APP.state.ui.brush.size = Number(el.dataset.brushSize); C().syncBrushPanel(); return; }
      if (t.closest('[data-brush-done]')) { if (APP.dom.mapView && APP.dom.mapView.setBrush) APP.dom.mapView.setBrush(false); return; }
      if ((el = t.closest('[data-home-task]'))) { A.completeTask(el.dataset.homeTask); return; }
      if ((el = t.closest('[data-home-undo]'))) { A.doneOpen = true; inputs().taskStatus[el.dataset.homeUndo] = false; APP.storage.save(); A.renderHomeTasks(); A.renderRoadmap(); if (C().renderGuide && APP.state.results) C().renderGuide(); return; }
      if ((el = t.closest('[data-road-done]'))) { A.completeTask(el.dataset.roadDone, true); return; }
      if ((el = t.closest('[data-road-all]'))) { A.showAllRoad = !A.showAllRoad; A.renderRoadmap(); return; }
      if ((el = t.closest('[data-year-step]'))) { if (!el.disabled) C().setPlanYear(inputs().year + Number(el.dataset.yearStep)); return; }
      if ((el = t.closest('[data-plan-year]'))) { C().setPlanYear(Number(el.dataset.planYear)); return; }
      if ((el = t.closest('[data-lib-filter]'))) { A.lib.f = el.dataset.libFilter; A.renderLibrary(); return; }
      if ((el = t.closest('[data-pest-type]'))) { A.pest.t = el.dataset.pestType; A.renderPests(); return; }
      if ((el = t.closest('[data-theme-pref]'))) { A.setTheme(el.dataset.themePref); return; }
      if ((el = t.closest('[data-more-tab]'))) { A.sheet.close(); C().activateTab(el.dataset.moreTab); return; }
      if (t.closest('#btn-theme')) { A.setTheme(doc.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); return; }
      if (t.closest('#btn-more')) { A.openMore(); return; }
      if (t.closest('[data-sheet-close]') || t.classList.contains('sheet-backdrop')) { A.sheet.close(); return; }
      if (t.closest('#btn-guided-setup') || t.closest('#btn-export-plan') || t.closest('#btn-reset')) A.sheet.close();
    });
    doc.addEventListener('input', function (e) {
      var t = e.target;
      if (t.id === 'lib-search') { A.lib.q = t.value; A.renderLibrary(); }
      else if (t.id === 'pest-search') { A.pest.q = t.value; A.renderPests(); }
      else if (t.id === 'add-search') A.renderAddResults(t.value);
      else if (t.id === 'plant-date' && A.plantId) {
        var crop = S.cropById(A.plantId), a = S.assess(crop, inputs(), t.value), txt = $('pf-text'), bar = doc.querySelector('.find-bar');
        if (txt) { txt.textContent = a.text; txt.className = 'pf-text ' + a.status; } if (bar) bar.style.setProperty('--m', (S.frac(t.value, inputs().year) * 100).toFixed(2) + '%');
      }
    });
    doc.addEventListener('change', function (e) {
      var t = e.target; if (t.matches && t.matches('[data-bed-all]')) { A.bedAll = t.checked; A.renderBeds(); } else if (t.matches && t.matches('[data-pest-mine]')) { A.pest.mine = t.checked; A.renderPests(); }
    });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') A.sheet.close(); if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('nb-node')) { e.preventDefault(); A.openPlant(e.target.dataset.plant); } });
    // swipe down on the grab handle to dismiss
    var grab = doc.querySelector('.sheet-grab'), sheet = doc.querySelector('.sheet'), startY = null;
    if (grab) {
      grab.addEventListener('pointerdown', function (e) { startY = e.clientY; grab.setPointerCapture(e.pointerId); sheet.style.transition = 'none'; });
      grab.addEventListener('pointermove', function (e) { if (startY === null) return; var dy = Math.max(0, e.clientY - startY); sheet.style.transform = 'translateY(' + dy + 'px)'; });
      grab.addEventListener('pointerup', function (e) { if (startY === null) return; var dy = e.clientY - startY; startY = null; sheet.style.transition = ''; sheet.style.transform = ''; if (dy > 110) A.sheet.close(); });
    }
    var mq = global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)'); if (mq && mq.addEventListener) mq.addEventListener('change', function () { if (A.themePref() === 'auto') { A.applyTheme('auto'); global.dispatchEvent(new global.Event('themechange')); } });
    global.addEventListener('themechange', function () { if (APP.state.results && C().renderCharts) { C().renderCharts(); if (C().renderYear && APP.state.ui.activeTab === 'layout') C().renderYear(); } });
    A.onTab(APP.state.ui.activeTab);
  };
}(window.APP, window));
