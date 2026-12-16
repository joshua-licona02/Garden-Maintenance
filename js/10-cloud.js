(function (APP, global) {
  'use strict';
  /* Optional cloud sync through Firebase (Google sign-in + Firestore).
     - Does nothing unless js/cloud-config.js exists and sets window.HOMESTEAD_FIREBASE (that file is git-ignored; see cloud-config.example.js).
     - The Firebase SDK is loaded only when a config is present, so the app stays fully offline-capable and fast without it.
     - Your plan is stored as ONE document: gardens/{uid} = { payload (JSON string), teach (JSON string), updatedAt, device }.
       Strings are used because Firestore does not allow nested arrays, which the plan contains.
     - localStorage stays the working copy. Cloud is a mirror: the newest edit wins automatically, in both directions.
       "Edited" means the plan CONTENT changed (compared by a hash), not merely that a save happened, so devices do not fight.
     - Before a cloud copy replaces this device's plan, the old local plan is kept once under 'homestead-backup-before-sync'. */
  var K = APP.cloud = { ready: false, user: null, status: 'off' }, doc = global.document;
  var SDK = '10.12.2', SDK_FILES = ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js'];
  var META = 'homestead-cloud-meta', TEACH = 'homestead-tree-teach', BACKUP = 'homestead-backup-before-sync', fb = null, db = null, timer = null, unsub = null, meta, lastPayload = null, applying = false;

  function loadMeta() { try { meta = JSON.parse(global.localStorage.getItem(META) || '{}') || {}; } catch (e) { meta = {}; } if (!meta.device) { meta.device = 'd' + Math.random().toString(36).slice(2, 10); saveMeta(); } }
  function saveMeta() { try { global.localStorage.setItem(META, JSON.stringify(meta)); } catch (e) { /* storage unavailable */ } }
  function el(id) { return doc.getElementById(id); }
  function hash(s) { var h = 5381, i; s = String(s || ''); for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return s.length + ':' + h; }
  function setStatus(s, text) { K.status = s; var n = el('cloud-status'); if (n) n.textContent = text || ''; var b = el('btn-cloud-label'); if (b) b.textContent = K.user ? 'Sign out' : 'Sign in with Google'; }
  function hasLocalPlan() { return !!(APP.state.inputs && APP.state.inputs.setupComplete); }
  function packLocal() { return { payload: JSON.stringify({ schemaVersion: APP.config.schemaVersion, inputs: APP.state.inputs }), teach: global.localStorage.getItem(TEACH) || '' }; }
  function ref() { return db.collection('gardens').doc(K.user.uid); }
  function errText(e, fallback) { var c = e && e.code; return c === 'permission-denied' ? 'This Google account is not allowed (check Firestore rules)' : (fallback + (c ? ' (' + c + ')' : '')); }

  function loadSdk(cb) {
    if (global.firebase && global.firebase.firestore) { cb(); return; }
    var i = 0; (function next() { if (i >= SDK_FILES.length) { cb(); return; } var s = doc.createElement('script'); s.src = 'https://www.gstatic.com/firebasejs/' + SDK + '/' + SDK_FILES[i++]; s.onload = next; s.onerror = function () { setStatus('error', 'Could not load Firebase (offline?)'); }; doc.head.appendChild(s); }());
  }

  // Replace the local copy with the cloud copy, then reload so the whole app starts from it.
  function applyCloud(d) {
    if (applying) return;
    try {
      var parsed = JSON.parse(d.payload); if (parsed.schemaVersion !== APP.config.schemaVersion) { setStatus('error', 'Cloud copy is from a different app version'); return; }
      applying = true;
      var old = global.localStorage.getItem(APP.config.storageKey); if (old && hash(old) !== hash(d.payload)) { try { global.localStorage.setItem(BACKUP, old); } catch (e) { /* ignore */ } }
      global.localStorage.setItem(APP.config.storageKey, d.payload); if (d.teach) global.localStorage.setItem(TEACH, d.teach);
      meta.lastSync = d.updatedAt; meta.localAt = d.updatedAt; meta.hash = hash(d.payload); saveMeta(); setStatus('ok', 'Loading the newest plan…'); global.location.reload();
    } catch (e) { applying = false; setStatus('error', 'Cloud copy could not be read'); }
  }

  // ---- Widget summary: a tiny public document that the iPhone widget reads (no sign-in possible there). ----
  // It holds ONLY task titles, categories, dates, crop names and the two average frost dates. No address, zip, notes, weights or household data.
  // It lives at widgets/{randomId}; the id is the secret, kept in gardens/{uid}/meta/widget. Rules allow get but not list.
  var widgetId = null, lastWidgetJson = '', widgetTry = 0;
  function randomId() { var a = new Uint8Array(24), s = '', i; global.crypto.getRandomValues(a); for (i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2); return s; }
  function ensureWidgetId() {
    if (widgetId) return Promise.resolve(widgetId);
    var r = ref().collection('meta').doc('widget');
    return r.get().then(function (snap) {
      if (snap.exists && snap.data().id) { widgetId = snap.data().id; return widgetId; }
      var id = randomId(); return r.set({ id: id }).then(function () { widgetId = id; return id; });
    });
  }
  function widgetSummary() {
    var S = APP.season, G = APP.growGuide, res = APP.state.results, inp = APP.state.inputs; if (!S || !G || !res || !res.plan || !inp.setupComplete) return null;
    var L = inp.location, today = APP.utils.isoDate(new Date()), road = S.roadmap(res.plan, inp), tasks = G.tasks(res.plan, inp);
    var open = tasks.filter(function (t) { return !t.done; }).slice(0, 40).filter(function (t) { return t.date >= APP.utils.addDays(today, -30); }).slice(0, 14).map(function (t) { return { n: t.title, c: t.category, d: t.date }; });
    var gantt = [], seen = {};
    road.tasks.forEach(function (t) { if (t.fall) return; var key = t.kind === 'prep' ? t.id : (t.cropId || t.id), row = seen[key];
      if (!row) { row = seen[key] = { n: t.kind === 'prep' ? t.title : ((S.cropById(t.cropId) || {}).name || t.cropId), g: t.kind === 'prep' ? 0 : 1, b: [] }; gantt.push(row); }
      row.b.push({ k: t.kind, f: t.from, t: t.to }); });
    return { y: inp.year, lf: L.lastFrost50 || '', ff: L.firstFrost50 || '', t: open, g: gantt.slice(0, 16), done: tasks.filter(function (t) { return t.done; }).length, all: tasks.length };
  }
  function publishWidget() {
    if (!K.user || !db) return; var sum; try { sum = widgetSummary(); } catch (e) { return; }
    if (!sum) { if (widgetTry++ < 5) global.setTimeout(publishWidget, 3000); return; }
    var json = JSON.stringify(sum); if (json === lastWidgetJson) return;
    ensureWidgetId().then(function (id) { return db.collection('widgets').doc(id).set({ json: json, updatedAt: Date.now() }); })
      .then(function () { lastWidgetJson = json; K.widgetId = widgetId; var n = el('widget-id'); if (n) n.textContent = widgetId; }).catch(function () { /* widget feed is optional */ });
  }
  K.publishWidget = publishWidget;
  function push() {
    if (!K.user || !db) return; var p = packLocal(), now = Date.now();
    if (p.payload.length > 900000) { setStatus('error', 'Plan is too large to sync (over ~900 KB)'); return; }
    setStatus('sync', 'Saving to cloud…');
    ref().set({ payload: p.payload, teach: p.teach, updatedAt: now, device: meta.device }).then(function () { meta.lastSync = now; meta.hash = hash(p.payload); saveMeta(); setStatus('ok', 'Synced · ' + new Date(now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })); publishWidget(); })
      .catch(function (e) { setStatus('error', errText(e, 'Could not save to cloud')); });
  }
  // Called after every local save. Only a real content change counts as an edit.
  K.schedule = function () {
    var p; try { p = JSON.stringify({ schemaVersion: APP.config.schemaVersion, inputs: APP.state.inputs }); } catch (e) { return; }
    if (p === lastPayload) return; lastPayload = p;
    meta.localAt = Date.now(); saveMeta(); if (!K.user || !K.ready) return; global.clearTimeout(timer); timer = global.setTimeout(push, 2500);
  };

  // Decide between the cloud document and this device. The newest edit wins; no prompt.
  function reconcile(d) {
    if (!d) { if (hasLocalPlan()) push(); else setStatus('ok', 'Signed in · nothing saved yet'); return; }
    var local = packLocal(), lh = hash(local.payload), ch = hash(d.payload);
    if (lh === ch) { meta.hash = ch; meta.lastSync = d.updatedAt; saveMeta(); setStatus('ok', 'Synced'); widgetTry = 0; global.setTimeout(publishWidget, 1500); return; }
    if (!hasLocalPlan()) { applyCloud(d); return; }
    var localChanged = lh !== meta.hash, cloudChanged = ch !== meta.hash;
    if (cloudChanged && !localChanged) { applyCloud(d); return; }
    if (localChanged && !cloudChanged) { push(); return; }
    // Both differ from the last sync (or this device never synced): newest edit wins.
    if (!meta.hash && !meta.localAt) { // first time on this device with a plan of its own: keep one safety net
      if (global.confirm('This device already has a plan, and so does your cloud account.\n\nOK = use the CLOUD plan (this device\'s plan is backed up).\nCancel = keep THIS device\'s plan and replace the cloud copy.\n\nThis question only appears once per device.')) applyCloud(d); else push();
      return;
    }
    if (d.updatedAt >= (meta.localAt || 0)) applyCloud(d); else push();
  }
  function pull() { if (!K.user || !db || applying) return; ref().get().then(function (snap) { reconcile(snap.exists ? snap.data() : null); }).catch(function (e) { setStatus('error', errText(e, 'Could not reach the cloud')); }); }
  K.pull = pull;

  function firstSync() {
    setStatus('sync', 'Checking cloud…'); pull();
    if (unsub) unsub();
    // Live: another device saved. Apply it unless you are typing right now; then try again shortly.
    unsub = ref().onSnapshot(function (snap) {
      if (!snap.exists || snap.metadata.hasPendingWrites) return; var d = snap.data();
      if (d.device === meta.device || hash(d.payload) === meta.hash) return;
      (function tryApply(n) { var a = doc.activeElement, typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); if (typing && n < 20) { global.setTimeout(function () { tryApply(n + 1); }, 3000); } else { pull(); } }(0));
    }, function () { /* offline or denied: the explicit status covers it */ });
  }

  K.signIn = function () {
    if (!K.ready) { setStatus('error', 'Cloud sync is still starting, or js/cloud-config.js is missing. Wait a moment and try again.'); return; }
    var p = new fb.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    fb.auth().signInWithRedirect(p).catch(function (e) { setStatus('error', e && e.code === 'auth/unauthorized-domain' ? 'This address is not authorised for sign-in (add it in Firebase → Authentication → Settings)' : 'Sign-in failed (' + ((e && e.code) || 'unknown') + ')'); });
  };
  K.signOut = function () { if (unsub) { unsub(); unsub = null; } fb.auth().signOut(); };
  K.toggle = function () { if (K.user) { if (global.confirm('Sign out? Your plan stays on this device and in the cloud.')) K.signOut(); } else K.signIn(); };

  K.init = function () {
    loadMeta();
    var cfg = global.HOMESTEAD_FIREBASE, row = el('cloud-row');
    if (!cfg || !cfg.apiKey) { if (row) row.hidden = true; return; }       // not configured: feature stays invisible
    // Save hook: every existing save path calls APP.storage.save, so wrap it once.
    var orig = APP.storage.save; APP.storage.save = function () { var r = orig.apply(this, arguments); K.schedule(); return r; };
    try { lastPayload = JSON.stringify({ schemaVersion: APP.config.schemaVersion, inputs: APP.state.inputs }); } catch (e) { lastPayload = null; }
    doc.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#btn-cloud')) K.toggle(); });
    // Coming back to the app (phone unlocked, laptop tab focused): pull anything newer, and push anything unsaved.
    doc.addEventListener('visibilitychange', function () { if (doc.visibilityState === 'visible') pull(); else if (K.user && timer) { global.clearTimeout(timer); timer = null; push(); } });
    global.addEventListener('online', pull);
    setStatus('off', 'Not signed in');
    loadSdk(function () {
      fb = global.firebase; var host = global.location.hostname, own = /\.(web\.app|firebaseapp\.com)$/.test(host);
      // Sign in through the site's own address when hosted on Firebase (needed for iPhone home-screen apps); otherwise use the default handler.
      fb.initializeApp(Object.assign({}, cfg, own ? { authDomain: global.location.host } : {}));
      db = fb.firestore(); try { fb.firestore().enablePersistence({ synchronizeTabs: true }).catch(function () { /* unsupported: fine */ }); } catch (e) { /* ignore */ }
      fb.auth().getRedirectResult().catch(function (e) { setStatus('error', e && e.code === 'auth/unauthorized-domain' ? 'This address is not authorised for sign-in yet' : 'Sign-in did not complete (' + ((e && e.code) || 'unknown') + ')'); });
      fb.auth().onAuthStateChanged(function (u) {
        K.user = u || null; K.ready = true;
        if (u) { setStatus('sync', 'Signed in as ' + (u.email || 'you')); firstSync(); } else { setStatus('off', 'Not signed in'); }
      });
    });
  };
}(window.APP, window));
