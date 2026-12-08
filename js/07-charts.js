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

  C.applyDefaults = function () {
    if (!global.Chart || C._themed) return; C._themed = true;
    var d = global.Chart.defaults, t = C.theme;
    d.font.family = 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif'; d.font.size = 12;
    d.color = t.muted; d.borderColor = t.grid;
    d.animation = { duration: 700, easing: 'easeOutQuart' };
    d.plugins.legend.labels.usePointStyle = true; d.plugins.legend.labels.pointStyle = 'circle'; d.plugins.legend.labels.boxWidth = 8; d.plugins.legend.labels.color = t.muted;
    Object.assign(d.plugins.tooltip, { backgroundColor: t.panel, borderColor: t.border, borderWidth: 1, titleColor: t.text, bodyColor: t.muted, padding: 12, cornerRadius: 12, boxPadding: 5, usePointStyle: true });
  };

  C.destroy = function (name) { var old = instances[name]; if (old && typeof old.destroy === 'function') old.destroy(); instances[name] = null; };

  var axis = function (extra) { return Object.assign({ ticks: { color: C.theme.muted, font: { size: 12 } }, grid: { color: C.theme.grid, drawTick: false }, border: { display: false } }, extra || {}); };

  C.areaConfig = function (plan) {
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
    var m = C.monthSeries(plan.cropRows), t = C.theme;
    return { type: 'line', data: { labels: m.sow.map(function (_, i) { return U.monthName(i); }), datasets: [
      { label: 'Sowing starts', data: m.sow, borderColor: t.teal, borderWidth: 3, fill: true, backgroundColor: function (c) { return c.chart.chartArea ? gradient(c.chart.ctx, c.chart.chartArea, t.teal, .38, 0) : 'transparent'; }, tension: .42, pointRadius: 0, pointHoverRadius: 6, pointBackgroundColor: t.teal },
      { label: 'Harvest ready', data: m.harvest, borderColor: t.amber, borderWidth: 3, fill: true, backgroundColor: function (c) { return c.chart.chartArea ? gradient(c.chart.ctx, c.chart.chartArea, t.amber, .28, 0) : 'transparent'; }, tension: .42, pointRadius: 0, pointHoverRadius: 6, pointBackgroundColor: t.amber }] },
      options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'top', align: 'end' } }, scales: { x: axis({ grid: { display: false }, ticks: { color: C.theme.muted, maxRotation: 0 } }), y: axis({ beginAtZero: true, ticks: { color: C.theme.muted, precision: 0 } }) } } };
  };

  C.familyData = function (plan) {
    var by = {}; plan.cropRows.forEach(function (r) { by[r.family] = (by[r.family] || 0) + r.yieldLbs; });
    var labels = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; });
    return { labels: labels, values: labels.map(function (k) { return U.round(by[k], 1); }) };
  };
  C.familyConfig = function (plan) {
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
  C.bedConfig = function (plan, sunByBed) {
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
    var t = C.theme, colors = [t.amber, t.teal, t.violet, t.sky, t.rose, t.lime, t.orange], a = model.analysis;
    var labels = a.dates.map(function (iso) { return U.formatDate(iso); });
    var ds = model.beds.map(function (b, i) { return { label: b.label, data: b.series, borderColor: colors[i % colors.length], backgroundColor: colors[i % colors.length], borderWidth: 2.5, tension: .35, pointRadius: 0, pointHoverRadius: 5 }; });
    ds.push({ label: 'Full sun (6 h)', data: labels.map(function () { return 6; }), borderColor: 'rgba(241,247,244,.55)', borderDash: [6, 5], borderWidth: 1.5, pointRadius: 0, fill: false });
    ds.push({ label: 'Part sun (4 h)', data: labels.map(function () { return 4; }), borderColor: 'rgba(251,113,133,.5)', borderDash: [2, 5], borderWidth: 1.5, pointRadius: 0, fill: false });
    return { type: 'line', data: { labels: labels, datasets: ds }, options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'top', align: 'end' } }, scales: { x: axis({ grid: { display: false }, ticks: { color: t.muted, maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } }), y: axis({ beginAtZero: true, suggestedMax: 14, title: { display: true, text: 'direct sun h/day', color: t.muted } }) } } };
  };

  C.render = function (name, context, config) { C.destroy(name); C.applyDefaults(); config.options = config.options || {}; config.options.animations = Object.assign({ colors: false }, config.options.animations); /* gradient fills cannot be tweened from a placeholder colour */ if (global.Chart && context) { instances[name] = new global.Chart(context, config); return true; } return false; };
  C.fallbackBars = function (labels, values, unit) { var max = Math.max.apply(null, values.concat([1])); return labels.map(function (label, i) { return '<div class="fallback-row"><span>' + U.escape(label) + '</span><div class="fallback-bar" style="width:' + Math.max(2, (values[i] / max) * 100) + '%"></div><strong>' + U.escape(values[i] + ' ' + (unit || '')) + '</strong></div>'; }).join(''); };
}(window.APP, window));
