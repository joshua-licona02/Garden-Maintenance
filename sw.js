/* Homestead Planner service worker: network-first for the app shell (so updates show immediately) with an offline fallback. */
const CACHE = 'homestead-v4';
const SHELL = ['./', './index.html', './styles.css', './app.css', './manifest.json', './app-icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './js/00-core.js', './js/01-dom.js', './js/02-utils.js', './js/03-data.js', './js/03-plants.js', './js/04-climate.js', './js/04-grow-guide.js', './js/04-sun.js', './js/04-trees.js', './js/04-layout.js', './js/04-season.js', './js/05-model.js', './js/06-analytics.js', './js/07-charts.js', './js/08-tables.js', './js/09-views.js', './js/09-app.js', './js/09-help.js', './js/09-collapse.js', './js/10-cloud.js', './js/10-storage.js', './js/99-controller.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html'))));
  } else if (url.hostname.endsWith('jsdelivr.net')) {
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })));
  }
});
