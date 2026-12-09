(function (APP, global) {
  'use strict';
  /* Help: a Help sheet with how-to topics, and a guided tour that spotlights parts of the app one step at a time.
     Depends on APP.app (sheets) and APP.controller (tab switching). */
  var U = APP.utils, H = APP.help = {}, doc = global.document;
  function $(id) { return doc.getElementById(id); }
  H.DONE_KEY = 'homestead-tour-done';
  H.seen = function () { try { return global.localStorage.getItem(H.DONE_KEY) === '1'; } catch (e) { return true; } };
  H.markSeen = function () { try { global.localStorage.setItem(H.DONE_KEY, '1'); } catch (e) { /* storage unavailable */ } };

  // ---------------------------------------------------------------- tour steps
  // tab: which view to show first; sel: element to spotlight (falls back to a centered card when it is not on screen).
  H.steps = [
    { title: 'Welcome to Homestead Planner', body: 'This one-minute tour shows where everything lives. You can replay it any time from the ? button at the top.' },
    { tab: 'dashboard', sel: '#home-alerts', title: 'Frost forecast', body: 'Overnight lows for the next 16 nights. When freezing weather is coming, this card tells you which night and the time to bring in or cover tender plants (before sunset that day).' },
    { tab: 'dashboard', sel: '#home-tasks', title: 'Your tasks', body: 'Your to-do list from the plan: prepare, start seeds, plant, harvest. Tap the circle to check a task off.' },
    { tab: 'crops', sel: '#bed-planner', title: 'Garden: your beds', body: 'Pick a month to see what is growing in each bed. Tap a plant bubble for its planting dates, neighbours, care and problems. Each bed shows its direct-sun hours, and ☀! warns when a crop needs more light than the bed gets.' },
    { tab: 'layout', sel: '.layout-toolbox', title: 'Layout: build your property', body: 'Add beds, a coop, trees, a house and more, then drag them into place. Beds here are the same beds as on the Garden tab and stay in sync. “Find my real trees & buildings” scans satellite imagery around your pinned address.' },
    { tab: 'layout', sel: '.sun-studio', title: 'Sun & shadow studio', body: 'Pick a date and drag the time slider (or press Animate day) to watch shadows move. Trees cast shadows by default; for a house, shed or fence, select it and turn on “Casts a shadow”. The shade map tints the ground by how much sun it gets.' },
    { tab: 'layout', sel: '#year-panel', title: 'Shade through the year', body: 'Direct sun for each bed by month, whether your crops get enough light (with a Move button to fix it), which trees cost you the most sun, and the best spots for new beds.' },
    { tab: 'calendar', sel: '#season-roadmap', title: 'Season: plan ahead', body: 'A Gantt chart of what to do and when: prep tasks, starting seeds, hardening off and planting. When a season ends, press “Plan next year” and your dates and checklist shift to the new year.' },
    { tab: 'guide', sel: '#lib-search', title: 'Plants: library and problem solver', body: 'Look up any plant, or search the pest and disease list to match what you see on your plants to a likely cause and a fix.' },
    { sel: '.appbar', title: 'Menu, theme and help', body: 'The ⋯ button opens plan setup, guided setup, backup export/import and reset. The moon/sun switches light and dark mode. The ? button brings you back here.' },
    { title: 'You are ready', body: 'Tip: use Menu → Export plan now and then. Your data lives in this browser, so a backup file keeps it safe.' }
  ];
  H.idx = 0; H.active = false;

  H.start = function (from) {
    if (H.active) return;
    if (APP.app && APP.app.sheet.isOpen) APP.app.sheet.close();
    H.active = true; H.idx = from || 0; $('tour-root').hidden = false; doc.body.classList.add('touring');
    H.render();
  };
  H.stop = function (markDone) {
    if (!H.active) return; H.active = false; $('tour-root').hidden = true; doc.body.classList.remove('touring'); if (markDone !== false) H.markSeen();
  };
  H.go = function (delta) {
    var next = H.idx + delta;
    if (next < 0) return; if (next >= H.steps.length) { H.stop(); return; }
    H.idx = next; H.render();
  };
  function visible(el) { return !!(el && el.getClientRects().length && global.getComputedStyle(el).visibility !== 'hidden'); }
  H.render = function () {
    var step = H.steps[H.idx], C = APP.controller, ready = !!APP.state.results;
    if (step.tab && ready && APP.state.ui.activeTab !== step.tab) { C.activateTab(step.tab); global.scrollTo({ top: 0, behavior: 'instant' }); }
    $('tour-count').textContent = 'Step ' + (H.idx + 1) + ' of ' + H.steps.length; $('tour-title').textContent = step.title; $('tour-body').textContent = step.body;
    $('tour-dots').innerHTML = H.steps.map(function (_, i) { return '<i class="' + (i === H.idx ? 'on' : i < H.idx ? 'past' : '') + '"></i>'; }).join('');
    $('tour-back').hidden = H.idx === 0; $('tour-next').textContent = H.idx === H.steps.length - 1 ? 'Finish' : 'Next'; $('tour-skip').hidden = H.idx === H.steps.length - 1;
    // let the new view lay out, then position the spotlight
    global.setTimeout(H.place, 60);
  };
  H.place = function () {
    if (!H.active) return;
    var step = H.steps[H.idx], spot = $('tour-spot'), card = $('tour-card'), el = step.sel ? doc.querySelector(step.sel) : null, vw = global.innerWidth, vh = global.innerHeight, nav = 92;
    if (el && visible(el) && step.sel !== '.appbar') {
      var r0 = el.getBoundingClientRect();
      if (r0.top < 60 || r0.top > vh * .55) { global.scrollTo({ top: Math.max(0, global.scrollY + r0.top - 90), behavior: 'instant' }); }
    } else if (step.sel === '.appbar') global.scrollTo({ top: 0, behavior: 'instant' });
    if (!el || !visible(el)) { spot.style.display = 'none'; card.className = 'tour-card center'; card.style.cssText = ''; return; }
    var r = el.getBoundingClientRect(), pad = 8, top = Math.max(8, r.top - pad), bottom = Math.min(vh - 8, r.bottom + pad), left = Math.max(8, r.left - pad), right = Math.min(vw - 8, r.right + pad);
    spot.style.display = 'block'; spot.style.top = top + 'px'; spot.style.left = left + 'px'; spot.style.width = Math.max(40, right - left) + 'px'; spot.style.height = Math.max(40, bottom - top) + 'px';
    card.className = 'tour-card'; card.style.cssText = '';
    var cardH = card.offsetHeight || 190, below = vh - bottom - nav, above = top;
    if (vw >= 700) { // wide screens: place beside/below/above the spotlight
      card.style.width = '380px'; var x = Math.min(Math.max(12, left), vw - 392);
      if (below >= cardH + 16) { card.style.top = (bottom + 14) + 'px'; card.style.left = x + 'px'; }
      else if (above >= cardH + 16) { card.style.top = (top - cardH - 14) + 'px'; card.style.left = x + 'px'; }
      else { card.style.bottom = '24px'; card.style.right = '24px'; }
    } else { // phones: dock the card on whichever side the spotlight is not
      card.classList.add('dock'); if ((top + bottom) / 2 > vh * .5) card.style.top = 'calc(env(safe-area-inset-top) + 12px)'; else card.style.bottom = (nav + 10) + 'px';
    }
  };

  // ---------------------------------------------------------------- help sheet
  H.topics = [
    ['Getting started', 'Open Menu (⋯) → Guided setup. It asks for your location, household, planting area, crops and hens, then builds your beds, layout and plan. Frost dates are calculated from the last 10 years of weather at your location, and you can edit them.'],
    ['Home: frost forecast and tasks', 'The frost card shows overnight lows for 16 nights. If a night is at or below 36°F it tells you when to bring in or cover tender plants (before sunset that day). Your tasks list below it covers prep, seed starting, planting and harvest; tap the circle to check one off.'],
    ['Garden: beds and plants', 'Choose a month to see what is growing in each bed. Tap a plant bubble to open its sheet: planting-date finder (pick a date and it says if it is too early or late), companion graph, spacing, care, pests and your notes. “+ Add plant” puts a plant in that bed. Beds show their direct-sun hours.'],
    ['Layout: placing beds, trees and buildings', 'Add objects with the toolbox and drag them. Select one to edit its size, rotation and height. Beds are linked to your plan: add, rename, resize or delete in either place and the other updates. Pin your address (Plan setup, or Pin property on the map) and press “Scan satellite & map data” to find real trees. “Show what the scan saw” colors the map so you can see what was counted. Missed some? Press “Fix scan” on the map, choose “These are trees” and tap the orange or violet areas (or “Not trees” to erase false ones); the scanner remembers your corrections for next time. You can also use Add tree for a single tree, and Trace building to outline your house.'],
    ['Shadows and the shade map', 'Trees cast shadows by default. For any other object, select it and turn on “Casts a shadow”. Use the date and time controls, or Animate day. The shade map shows average sun for the whole year, the growing season, summer or winter, and the tree-growth slider shows how shade changes in future years.'],
    ['Season and planning ahead', 'The Season tab has a Gantt chart of every step for the year: prep, seed starting, hardening off and planting, with your frost dates shaded. When a season ends, press “Plan next year” (Home or Season): your dates move forward and this year’s beds are saved so crop rotation is checked.'],
    ['Plants and problems', 'The Plants tab has a library of every crop and a pest, disease and growing-problem list. Search by symptoms (for example “white powder”) to find likely causes and what to do.'],
    ['Backup, install and your data', 'Everything is stored in this browser only. Use Menu → Export plan to save a backup file and Import plan to restore it. On a phone, use your browser’s “Add to Home Screen” to install the app; it works offline except for forecasts, maps and lookups.'],
    ['Troubleshooting', 'No forecast or map? Check your internet connection and that your address or ZIP was looked up. Tree scan found nothing? Pin your property first and try the Loose setting. Page looks out of date after an update? Reload twice. To start over: Menu → Reset all data.']
  ];
  H.openSheet = function () {
    var html = '<div class="sheet-head"><h2>Help</h2><p>Learn your way around, or take the guided tour.</p></div>' +
      '<button type="button" class="button primary help-tour" data-help-tour>▶ Take the guided tour</button>' +
      '<div class="help-list">' + H.topics.map(function (t) { return '<details class="help-item"><summary>' + U.escape(t[0]) + '</summary><p>' + U.escape(t[1]) + '</p></details>'; }).join('') + '</div>' +
      '<div class="help-foot"><button type="button" class="button secondary" data-help-setup>Run guided setup again</button></div>';
    APP.app.sheet.open(html, { cls: 'sheet-tall' });
  };

  // Offer the tour once, right after the first plan is built.
  H.offer = function () {
    if (H.seen() || H.active) return;
    APP.app.sheet.open('<div class="offer"><div class="offer-ico">🌱</div><h2>Your plan is ready</h2><p>Want a one-minute tour of where everything is?</p><button type="button" class="button primary" data-help-tour>Show me around</button><button type="button" class="button secondary" data-help-skip>Not now</button></div>', { cls: 'sheet-menu' });
  };

  H.init = function () {
    doc.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('#btn-help') || t.closest('#btn-more-help')) { H.openSheet(); return; }
      if (t.closest('[data-help-tour]')) { APP.app.sheet.close(); global.setTimeout(function () { H.start(0); }, 260); return; }
      if (t.closest('[data-help-skip]')) { H.markSeen(); APP.app.sheet.close(); return; }
      if (t.closest('[data-help-setup]')) { APP.app.sheet.close(); APP.controller.openOnboarding(); return; }
      if (t.closest('#tour-next')) { H.go(1); return; }
      if (t.closest('#tour-back')) { H.go(-1); return; }
      if (t.closest('#tour-skip')) { H.stop(); return; }
    });
    doc.addEventListener('keydown', function (e) {
      if (!H.active) return;
      if (e.key === 'Escape') { e.stopPropagation(); H.stop(); } else if (e.key === 'ArrowRight' || e.key === 'Enter') H.go(1); else if (e.key === 'ArrowLeft') H.go(-1);
    }, true);
    global.addEventListener('resize', function () { if (H.active) H.place(); });
    global.addEventListener('scroll', function () { if (H.active) global.requestAnimationFrame(H.place); }, { passive: true });
  };
}(window.APP, window));
