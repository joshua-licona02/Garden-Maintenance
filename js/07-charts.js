(function (APP, global) {
  'use strict';
  var U = APP.utils, C = APP.charts = {}, instances = {};

  // Theme tokens — keep in sync with :root in styles.css.
  C.theme = { text: '#f1f7f4', muted: '#9fb5ad', grid: 'rgba(148,196,176,.10)', panel: 'rgba(7,13,12,.94)', border: 'rgba(148,196,176,.25)', teal: '#2dd4bf', emerald: '#34d399', sky: '#38bdf8', violet: '#a78bfa', amber: '#fbbf24', rose: '#fb7185', lime: '#a3e635', orange: '#fb923c' };
  C.familyColors = { Nightshade: '#fb7185', Legume: '#a3e635', Cucurbit: '#fbbf24', Brassica: '#2dd4bf', Apiaceae: '#fb923c', Asteraceae: '#a78bfa', Allium: '#f472b6', Amaranthaceae: '#38bdf8', Poaceae: '#facc15', Grass: '#facc15', Lamiaceae: '#34d399' };
  var fallbackPalette = ['#2dd4bf', '#38bdf8', '#a78bfa', '#fbbf24', '#fb7185', '#a3e635', '#fb923c', '#f472b6', '#34d399'];
  C.familyColor = function (family, index) { return C.familyColors[family] || fallbackPalette[(index || 0) % fallbackPalette.length]; };

  function hexA(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function gradient(ctx, area, hex, top, bottom) { var g = ctx.createLinearGradient(0, area.top, 0, area.bottom); g.addColorStop(0, hexA(hex, top)); g.addColorStop(1, hexA(hex, bottom)); return g; }
  function hgradient(ctx, area, hex) { var g = ctx.createLinearGradient(area.left, 0, area.right, 0); g.addColorStop(0, hexA(hex, .35)); g.addColorStop(1, hexA(hex, 1)); return g; }

  // Chart colors follow the active light/dark theme (CSS variables set in app.css).
  C.refreshTheme = function () {
    var cs = global.getComputedStyle(global.document.documentElement), v = function (n, d) { var x = cs.getPropertyValue(n).trim(); return x || d; }, t = C.theme;
    t.text = v('--c-text', t.text); t.muted = v('--c-muted', t.muted); t.grid = v('--c-grid', t.grid); t.panel = v('--c-panel', t.panel); t.border = v('--c-border', t.border);
  };
  C.applyDefaults = function () {
    if (!global.Chart) return; C.refreshTheme();
    var d = global.Chart.defaults, t = C.theme;
    d.font.family = 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif'; d.font.size = 12;
    d.color = t.muted; d.borderColor = t.grid;
    d.animation = { duration: 700, easing: 'easeOutQuart' };
    d.plugins.legend.labels.usePointStyle = true; d.plugins.legend.labels.pointStyle = 'circle'; d.plugins.legend.labels.boxWidth = 8; d.plugins.legend.labels.boxHeight = 8; d.plugins.legend.labels.padding = 14; d.plugins.legend.labels.font = { size: 12 }; d.plugins.legend.labels.color = t.muted;
    Object.assign(d.plugins.tooltip, { backgroundColor: t.panel, borderColor: t.border, borderWidth: 1, titleColor: t.text, bodyColor: t.muted, padding: 12, cornerRadius: 12, boxPadding: 5, usePointStyle: true });
  };

  C.destroy = function (name) { var old = instances[name]; if (old && typeof old.destroy === 'function') old.destroy(); instances[name] = null; };

  var axis = function (extra) { return Object.assign({ ticks: { color: C.theme.muted, font: { size: 12 } }, grid: { color: C.theme.grid, drawTick: false }, border: { display: false } }, extra || {}); };

  C.areaConfig = function (plan) { C.refreshTheme();
    var rows = plan.cropRows.slice().sort(function (a, b) { return b.areaSqFt - a.areaSqFt; }).slice(0, 10);
    return { type: 'bar', data: { labels: rows.map(function (r) { return r.name; }), datasets: [{ label: 'Required ft²', data: rows.map(function (r) { return r.areaSqFt; }), backgroundColor: rows.map(function (r, i) { return hexA(C.familyColor(r.family, i), .85); }), hoverBackgroundColor: rows.map(function (r, i) { return C.familyColor(r.family, i); }), borderRadius: 8, borderSkipped: false, barPercentage: .72 }] },
      options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { title: function (i) { return i[0].label; }, label: function (ctx) { var r = rows[ctx.dataIndex]; return ' ' + ctx.raw + ' ft² · ' + r.plants + ' plants · ' + r.family; } } } }, scales: { x: axis({ beginAtZero: true, title: { display: true, text: 'Square feet', color: C.theme.muted } }), y: axis({ grid: { display: false }, ticks: { color: C.theme.text, font: { size: 12.5, weight: 600 } } }) } } };
  };

  C.monthSeries = function (rows) {
    var sow = APP.analytics.monthCounts(rows), harvest = new Array(12).fill(0);
    rows.forEach(function (r) { var d = U.parseDate(r.harvestDate); if (d) harvest[d.getMonth()] += 1; });
    return { sow: sow, harvest: harvest };
  };
  C.calendarConfig = function (plan) {
    C.refreshTheme();
    var d = APP.season.monthlyDetail(plan), t = C.theme, labels = d.start.map(function (_, i) { return U.monthName(i); });
    function list(arr, n) { return arr.length > n ? arr.slice(0, n).join(', ') + ' +' + (arr.length - n) + ' more' : arr.join(', '); }
    var bars = [['Start seeds indoors', d.start, '#7aa6d9'], ['Sow or transplant', d.sow, '#f0c24a'], ['Crops harvesting', d.harvest, '#5aae6c']].map(function (b) { return { type: 'bar', label: b[0], data: b[1].map(function (x) { return x.length; }), backgroundColor: b[2], borderRadius: 5, stack: 'a', yAxisID: 'y', names: b[1], order: 2 }; });
    var line = { type: 'line', label: 'Projected harvest (lb)', data: d.lbs, borderColor: t.violet, backgroundColor: t.violet, borderWidth: 3, tension: .35, pointRadius: 4, pointHoverRadius: 7, pointBorderColor: '#fff', pointBorderWidth: 1.5, yAxisID: 'y1', order: 1 };
    return { type: 'bar', data: { labels: labels, datasets: bars.concat([line]) }, options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'top', align: 'end' }, tooltip: { callbacks: { label: function (c) { return c.dataset.type === 'line' ? ' ' + c.dataset.label + ': ' + c.raw + ' lb' : ' ' + c.dataset.label + ': ' + c.raw; },
        afterLabel: function (c) { if (c.dataset.type === 'line') { var by = d.lbsBy[c.dataIndex], names = Object.keys(by).sort(function (x, y) { return by[y] - by[x]; }).slice(0, 5); return names.length ? names.map(function (n) { return '   ' + n + ' ≈ ' + Math.round(by[n]) + ' lb'; }).join('\n') : ''; } return c.dataset.names[c.dataIndex].length ? '   ' + list(c.dataset.names[c.dataIndex], 7) : ''; } } } },
      scales: { x: axis({ grid: { display: false }, stacked: true, ticks: { color: t.muted, maxRotation: 0 } }), y: axis({ stacked: true, beginAtZero: true, ticks: { color: t.muted, precision: 0 }, title: { display: true, text: 'plants / crops', color: t.muted } }), y1: axis({ position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, title: { display: true, text: 'pounds harvested', color: t.violet }, ticks: { color: t.violet } }) } } };
  };

  C.familyData = function (plan) {
    var by = {}; plan.cropRows.forEach(function (r) { by[r.family] = (by[r.family] || 0) + r.yieldLbs; });
    var labels = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; });
    return { labels: labels, values: labels.map(function (k) { return U.round(by[k], 1); }) };
  };
  C.familyConfig = function (plan) { C.refreshTheme();
    var f = C.familyData(plan), total = U.round(f.values.reduce(function (a, b) { return a + b; }, 0), 0), t = C.theme;
    var center = { id: 'centerText', afterDraw: function (chart) {
      var a = chart.chartArea, ctx = chart.ctx, x = (a.left + a.right) / 2, y = (a.top + a.bottom) / 2; ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = t.text; ctx.font = '800 28px Inter, system-ui, sans-serif'; ctx.fillText(total.toLocaleString(), x, y - 8);
      ctx.fillStyle = t.muted; ctx.font = '600 12px Inter, system-ui, sans-serif'; ctx.fillText('lb / year', x, y + 16); ctx.restore(); } };
    return { type: 'doughnut', plugins: [center], data: { labels: f.labels, datasets: [{ data: f.values, backgroundColor: f.labels.map(function (l, i) { return C.familyColor(l, i); }), borderColor: 'rgba(7,13,12,.9)', borderWidth: 3, hoverOffset: 8, borderRadius: 6 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '70%', plugins: { legend: { position: 'right', labels: { color: t.muted, padding: 14 } }, tooltip: { callbacks: { label: function (ctx) { var pct = total ? Math.round(ctx.raw / total * 100) : 0; return ' ' + ctx.raw + ' lb · ' + pct + '%'; } } } } } };
  };

  C.bedData = function (plan, sunByBed) {
    var rows = plan.bedRows; sunByBed = sunByBed || {};
    return { labels: rows.map(function (b) { return b.name; }), used: rows.map(function (b) { return U.round(Math.min(b.usedSqFt, b.areaSqFt), 1); }), free: rows.map(function (b) { return U.round(Math.max(0, b.areaSqFt - b.usedSqFt), 1); }), over: rows.map(function (b) { return U.round(Math.max(0, b.usedSqFt - b.areaSqFt), 1); }), sun: rows.map(function (b) { return sunByBed[b.bedId] !== undefined ? sunByBed[b.bedId] : null; }) };
  };
  C.bedConfig = function (plan, sunByBed) { C.refreshTheme();
    var d = C.bedData(plan, sunByBed), t = C.theme, hasSun = d.sun.some(function (v) { return v !== null; });
    var datasets = [
      { label: 'Planted ft²', data: d.used, backgroundColor: function (c) { return c.chart.chartArea ? hgradient(c.chart.ctx, c.chart.chartArea, t.emerald) : t.emerald; }, borderRadius: 6, stack: 's', yAxisID: 'y', order: 2 },
      { label: 'Free ft²', data: d.free, backgroundColor: 'rgba(148,196,176,.16)', borderRadius: 6, stack: 's', yAxisID: 'y', order: 2 },
      { label: 'Over capacity ft²', data: d.over, backgroundColor: t.rose, borderRadius: 6, stack: 's', yAxisID: 'y', order: 2 }];
    var scales = { x: axis({ grid: { display: false }, ticks: { color: t.text, maxRotation: 0, font: { size: 12, weight: 600 } } }), y: axis({ stacked: true, beginAtZero: true, title: { display: true, text: 'ft²', color: t.muted } }) };
    if (hasSun) {
      datasets.push({ type: 'line', label: 'Sun hours', data: d.sun, borderColor: t.amber, backgroundColor: t.amber, borderWidth: 3, tension: .3, pointRadius: 6, pointHoverRadius: 8, pointBorderColor: '#07100e', pointBorderWidth: 2, yAxisID: 'y1', order: 1 });
      scales.y1 = axis({ position: 'right', beginAtZero: true, suggestedMax: 14, grid: { drawOnChartArea: false }, title: { display: true, text: 'sun h/day', color: t.amber }, ticks: { color: t.amber } });
    }
    scales.x.stacked = true;
    return { type: 'bar', data: { labels: d.labels, datasets: datasets }, options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'top', align: 'end' } }, scales: scales } };
  };

  C.yearConfig = function (model) {
    C.refreshTheme();
    var t = C.theme, colors = [t.amber, t.teal, t.violet, t.sky, t.rose, t.lime, t.orange], a = model.analysis;
    var labels = a.dates.map(function (iso) { return U.formatDate(iso); });
    var ds = model.beds.map(function (b, i) { return { label: b.label, data: b.series, borderColor: colors[i % colors.length], backgroundColor: colors[i % colors.length], borderWidth: 2.2, tension: .35, pointRadius: 0, pointHoverRadius: 5 }; });
    ds.push({ label: 'Full sun (6 h)', data: labels.map(function () { return 6; }), borderColor: 'rgba(130,150,120,.8)', borderDash: [6, 5], borderWidth: 1.5, pointRadius: 0, fill: false, isThreshold: true });
    ds.push({ label: 'Part sun (4 h)', data: labels.map(function () { return 4; }), borderColor: 'rgba(220,110,100,.7)', borderDash: [2, 5], borderWidth: 1.5, pointRadius: 0, fill: false, isThreshold: true });
    // Label the two threshold lines at the right edge instead of listing them in the legend.
    var thresholdLabels = { id: 'thresholdLabels', afterDatasetsDraw: function (chart) {
      var ctx = chart.ctx, y = chart.scales.y, area = chart.chartArea; ctx.save(); ctx.font = '600 11px Inter, system-ui, sans-serif'; ctx.textAlign = 'right';
      [[6, 'full sun 6 h', 'rgba(130,150,120,1)'], [4, 'part sun 4 h', 'rgba(220,110,100,1)']].forEach(function (l) { ctx.fillStyle = l[2]; ctx.fillText(l[1], area.right - 4, y.getPixelForValue(l[0]) - 4); });
      ctx.restore(); } };
    return { type: 'line', plugins: [thresholdLabels], data: { labels: labels, datasets: ds }, options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'top', align: 'start', labels: { filter: function (item, data) { return !(data.datasets[item.datasetIndex] || {}).isThreshold; } } } },
      scales: { x: axis({ grid: { display: false }, ticks: { color: t.muted, maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } }), y: axis({ beginAtZero: true, suggestedMax: 14, title: { display: true, text: 'direct sun h/day', color: t.muted } }) } } };
  };

  C.render = function (name, context, config) { C.destroy(name); C.applyDefaults(); config.options = config.options || {}; config.options.animations = Object.assign({ colors: false }, config.options.animations); /* gradient fills cannot be tweened from a placeholder colour */ if (global.Chart && context) { instances[name] = new global.Chart(context, config); return true; } return false; };
  C.fallbackBars = function (labels, values, unit) { var max = Math.max.apply(null, values.concat([1])); return labels.map(function (label, i) { return '<div class="fallback-row"><span>' + U.escape(label) + '</span><div class="fallback-bar" style="width:' + Math.max(2, (values[i] / max) * 100) + '%"></div><strong>' + U.escape(values[i] + ' ' + (unit || '')) + '</strong></div>'; }).join(''); };
}(window.APP, window));
