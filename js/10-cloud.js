(function (APP, global) {
  'use strict';
  /* Optional cloud sync through Firebase (Google sign-in + Firestore).
     - Does nothing unless js/cloud-config.js exists and sets window.HOMESTEAD_FIREBASE (that file is git-ignored; see cloud-config.example.js).
     - The Firebase SDK is loaded only when a config is present, so the app stays fully offline-capable and fast without it.
     - Your plan is stored as ONE document: gardens/{uid} = { payload (JSON string), teach (JSON string), updatedAt, device }.
       Strings are used because Firestore does not allow nested arrays, which the plan contains.
     - localStorage stays the working copy. Cloud is a mirror that is pushed (debounced) after every save and pulled on sign-in.
     - Nothing is ever overwritten silently: if both sides changed, you are asked which to keep. */
  var K = APP.cloud = { ready: false, user: null, status: 'off' }, doc = global.document;
  var SDK = '10.12.2', SDK_FILES = ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js'];
  var META = 'homestead-cloud-meta', TEACH = 'homestead-tree-teach', fb = null, db = null, timer = null, unsub = null, meta;

  function loadMeta() { try { meta = JSON.parse(global.localStorage.getItem(META) || '{}') || {}; } catch (e) { meta = {}; } if (!meta.device) { meta.device = 'd' + Math.random().toString(36).slice(2, 10); saveMeta(); } }
  function saveMeta() { try { global.localStorage.setItem(META, JSON.stringify(meta)); } catch (e) { /* storage unavailable */ } }
  function el(id) { return doc.getElementById(id); }
  function setStatus(s, text) { K.status = s; var n = el('cloud-status'); if (n) n.textContent = text || ''; var b = el('btn-cloud-label'); if (b) b.textContent = K.user ? 'Sign out' : 'Sign in with Google'; }
  function hasLocalPlan() { return !!(APP.state.inputs && APP.state.inputs.setupComplete); }
  function packLocal() { return { payload: JSON.stringify({ schemaVersion: APP.config.schemaVersion, inputs: APP.state.inputs }), teach: global.localStorage.getItem(TEACH) || '' }; }
  function ref() { return db.collection('gardens').doc(K.user.uid); }

  function loadSdk(cb) {
    if (global.firebase && global.firebase.firestore) { cb(); return; }
    var i = 0; (function next() { if (i >= SDK_FILES.length) { cb(); return; } var s = doc.createElement('script'); s.src = 'https://www.gstatic.com/firebasejs/' + SDK + '/' + SDK_FILES[i++]; s.onload = next; s.onerror = function () { setStatus('error', 'Could not load Firebase (offline?)'); }; doc.head.appendChild(s); }());
  }

  // Replace the local copy with the cloud copy, then reload so the whole app starts from it.
  function applyCloud(d) {
    try {
      var parsed = JSON.parse(d.payload); if (parsed.schemaVersion !== APP.config.schemaVersion) { setStatus('error', 'Cloud copy is from a different app version'); return; }
      global.localStorage.setItem(APP.config.storageKey, d.payload); if (d.teach) global.localStorage.setItem(TEACH, d.teach);
      meta.lastSync = d.updatedAt; meta.localAt = d.updatedAt; saveMeta(); setStatus('ok', 'Loading your cloud plan…'); global.location.reload();
    } catch (e) { setStatus('error', 'Cloud copy could not be read'); }
  }
  function push() {
    if (!K.user || !db) return; var p = packLocal(), now = Date.now();
    if (p.payload.length > 900000) { setStatus('error', 'Plan is too large to sync (over ~900 KB)'); return; }
    setStatus('sync', 'Saving to cloud…');
    ref().set({ payload: p.payload, teach: p.teach, updatedAt: now, device: meta.device }).then(function () { meta.lastSync = now; meta.localAt = now; saveMeta(); setStatus('ok', 'Synced · ' + new Date(now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })); })
      .catch(function (e) { setStatus('error', e && e.code === 'permission-denied' ? 'This Google account is not allowed (check Firestore rules)' : 'Could not save to cloud'); });
  }
  K.schedule = function () { meta.localAt = Date.now(); saveMeta(); if (!K.user || !K.ready) return; global.clearTimeout(timer); timer = global.setTimeout(push, 2500); };

  function firstSync() {
    setStatus('sync', 'Checking cloud…');
    ref().get().then(function (snap) {
      if (!snap.exists) { if (hasLocalPlan()) push(); else setStatus('ok', 'Signed in · nothing saved yet'); return; }
      var d = snap.data(), localChanged = (meta.localAt || 0) > (meta.lastSync || 0), cloudChanged = d.updatedAt > (meta.lastSync || 0);
      if (!hasLocalPlan()) { applyCloud(d); return; }
      if (cloudChanged && !localChanged) { applyCloud(d); return; }
      if (!cloudChanged && localChanged) { push(); return; }
      if (!cloudChanged && !localChanged) { setStatus('ok', 'Synced'); return; }
      var cloudDate = new Date(d.updatedAt).toLocaleString();
      if (global.confirm('This device and the cloud both have a plan.\n\nOK = use the CLOUD copy (saved ' + cloudDate + ') and replace this device.\nCancel = keep THIS device and replace the cloud copy.')) applyCloud(d); else push();
    }).catch(function (e) { setStatus('error', e && e.code === 'permission-denied' ? 'This Google account is not allowed (check Firestore rules)' : 'Could not reach the cloud'); });
    // Live: if another device saves, offer to load it.
    if (unsub) unsub();
    unsub = ref().onSnapshot(function (snap) {
      if (!snap.exists || snap.metadata.hasPendingWrites) return; var d = snap.data();
      if (d.device !== meta.device && d.updatedAt > (meta.lastSync || 0) && K.ready) showBanner(d);
    }, function () { /* offline or denied: the explicit status above covers it */ });
  }
  function showBanner(d) {
    var b = el('cloud-banner'); if (!b) { b = doc.createElement('div'); b.id = 'cloud-banner'; b.className = 'cloud-banner'; b.setAttribute('role', 'status'); doc.body.appendChild(b); }
    b.innerHTML = '<span>Newer plan saved on another device.</span><button type="button" class="cb-load">Load it</button><button type="button" class="cb-skip" aria-label="Dismiss">✕</button>';
    b.querySelector('.cb-load').onclick = function () { if (global.confirm('Replace this device with the newer cloud copy? Unsynced changes here will be lost.')) applyCloud(d); };
    b.querySelector('.cb-skip').onclick = function () { b.remove(); };
  }

  K.signIn = function () {
    if (!K.ready) { setStatus('error', 'Cloud sync is not set up (missing js/cloud-config.js)'); return; }
    var p = new fb.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    fb.auth().signInWithRedirect(p).catch(function () { setStatus('error', 'Sign-in failed'); });
  };
  K.signOut = function () { if (unsub) { unsub(); unsub = null; } fb.auth().signOut(); };
  K.toggle = function () { if (K.user) { if (global.confirm('Sign out? Your plan stays on this device and in the cloud.')) K.signOut(); } else K.signIn(); };

  K.init = function () {
    loadMeta();
    var cfg = global.HOMESTEAD_FIREBASE, row = el('cloud-row');
    if (!cfg || !cfg.apiKey) { if (row) row.hidden = true; return; }       // not configured: feature stays invisible
    // Save hook: every existing save path calls APP.storage.save, so wrap it once.
    var orig = APP.storage.save; APP.storage.save = function () { var r = orig.apply(this, arguments); K.schedule(); return r; };
    doc.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#btn-cloud')) K.toggle(); });
    setStatus('off', 'Not signed in');
    loadSdk(function () {
      fb = global.firebase; var host = global.location.hostname, own = /\.(web\.app|firebaseapp\.com)$/.test(host);
      // Sign in through the site's own address when hosted on Firebase (needed for iPhone home-screen apps); otherwise use the default handler.
      fb.initializeApp(Object.assign({}, cfg, own ? { authDomain: global.location.host } : {}));
      db = fb.firestore(); try { fb.firestore().enablePersistence({ synchronizeTabs: true }).catch(function () { /* unsupported: fine */ }); } catch (e) { /* ignore */ }
      fb.auth().getRedirectResult().catch(function (e) { setStatus('error', e && e.code === 'auth/unauthorized-domain' ? 'This address is not authorised for sign-in yet' : 'Sign-in did not complete'); });
      fb.auth().onAuthStateChanged(function (u) {
        K.user = u || null; K.ready = true;
        if (u) { setStatus('sync', 'Signed in as ' + (u.email || 'you')); firstSync(); } else { setStatus('off', 'Not signed in'); }
      });
    });
  };
}(window.APP, window));
