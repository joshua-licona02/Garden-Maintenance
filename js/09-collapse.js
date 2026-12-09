(function (APP, global) {
  'use strict';
  /* Collapsible sections. Every panel / setup card that has a heading gets a chevron button; clicking the chevron (or the heading) folds the panel
     down to just its title. Which sections are folded is remembered in localStorage ('homestead-fold'), per section.
     Folding is done purely by a CSS class ('collapsed'), so nothing is removed from the page and the code that fills panels keeps working.
     Also persists <details data-fold="…"> blocks (the tree-scan box and the legend). */
  var C = APP.collapse = {}, doc = global.document, KEY = 'homestead-fold';
  var DEFAULT_COLLAPSED = ['p:integrated-garden-planner-workflow'];          // sections that start folded until the user opens them
  var SKIP = '.layout-toolbox, .layout-inspector';                          // always-visible tool panels
  var state = {};
  function load() { try { state = JSON.parse(global.localStorage.getItem(KEY) || '{}') || {}; } catch (e) { state = {}; } }
  function save() { try { global.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ } }
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function keyOf(panel) { var h = panel.querySelector(':scope > .panel-heading h2, :scope > .panel-heading h3, :scope > .card-heading h2, :scope > .card-heading h3'); return panel.id || ('p:' + slug(h ? h.textContent : '')); }
  function headingOf(panel) { return panel.querySelector(':scope > .panel-heading, :scope > .card-heading'); }

  C.isCollapsed = function (panel) { return panel.classList.contains('collapsed'); };
  C.set = function (panel, collapsed, persist) {
    panel.classList.toggle('collapsed', collapsed);
    var btn = panel.querySelector(':scope > .panel-heading > .fold-btn, :scope > .card-heading > .fold-btn'); if (btn) { btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true'); btn.setAttribute('aria-label', (collapsed ? 'Expand ' : 'Collapse ') + 'section'); }
    if (persist !== false) { state[keyOf(panel)] = collapsed ? 1 : 0; save(); }
    if (!collapsed) global.setTimeout(function () { if (APP.dom.mapView && panel.querySelector('#property-map')) APP.dom.mapView.map.invalidateSize(); global.dispatchEvent(new global.Event('resize')); }, 60);   // maps/charts need a nudge after being hidden
  };
  // Make sure an element is visible: open any folded section that contains it.
  C.reveal = function (el) {
    var p = el && el.closest ? el.closest('.panel.collapsed, .input-card.collapsed') : null, changed = false;
    while (p) { C.set(p, false); changed = true; p = p.parentElement && p.parentElement.closest ? p.parentElement.closest('.panel.collapsed, .input-card.collapsed') : null; }
    return changed;
  };
  // Fold or unfold every section on the screen that is currently showing.
  C.all = function (collapsed) {
    doc.querySelectorAll('.panel, .input-card').forEach(function (p) { if (p.matches(SKIP) || !headingOf(p) || !p.querySelector(':scope > .panel-heading > .fold-btn, :scope > .card-heading > .fold-btn')) return; if (p.getClientRects().length) C.set(p, collapsed); });
  };

  C.enhance = function (root) {
    (root || doc).querySelectorAll('.panel, .input-card').forEach(function (panel) {
      if (panel.dataset.foldReady || panel.matches(SKIP)) return; var head = headingOf(panel); if (!head) return;
      panel.dataset.foldReady = '1'; head.classList.add('foldable-head');
      var b = doc.createElement('button'); b.type = 'button'; b.className = 'fold-btn'; b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-label', 'Collapse section');
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" stroke-linecap="round" stroke-linejoin="round"/></svg>'; head.appendChild(b);
      var k = keyOf(panel), saved = state[k]; C.set(panel, saved === undefined ? DEFAULT_COLLAPSED.indexOf(k) >= 0 : !!saved, false);
    });
    // persistent <details>
    (root || doc).querySelectorAll('details[data-fold]').forEach(function (d) { var k = 'd:' + d.dataset.fold; if (state[k] !== undefined) d.open = !state[k]; });
  };

  C.init = function () {
    load(); C.enhance();
    doc.addEventListener('click', function (e) {
      var t = e.target, btn = t.closest && t.closest('.fold-btn');
      if (btn) { var p = btn.closest('.panel, .input-card'); if (p) C.set(p, !C.isCollapsed(p)); return; }
      var head = t.closest && t.closest('.foldable-head');
      if (head && !t.closest('button, a, input, select, textarea, label, .year-switch')) { var p2 = head.closest('.panel, .input-card'); if (p2) C.set(p2, !C.isCollapsed(p2)); return; }
      var all = t.closest && t.closest('[data-fold-all]'); if (all) { C.all(all.dataset.foldAll === 'collapse'); if (APP.app && APP.app.sheet && APP.app.sheet.isOpen) APP.app.sheet.close(); return; }
      // jump links (Setup section buttons etc.) should land on an open section
      var jump = t.closest && t.closest('[data-scroll]'); if (jump) C.reveal(doc.getElementById(jump.dataset.scroll));
    }, true);
    doc.addEventListener('toggle', function (e) { var d = e.target; if (d && d.matches && d.matches('details[data-fold]')) { state['d:' + d.dataset.fold] = d.open ? 0 : 1; save(); } }, true);
  };
}(window.APP, window));
