// Offline cache for the opening coach. Bump VERSION on every deploy.
const VERSION = 'oc-202612061306';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // app files: cache first, page navigations always get the cached app
    e.respondWith(caches.match(req.mode === 'navigate' ? './index.html' : req, { ignoreSearch:true })
      .then(hit => hit || fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res; })));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    // web font: use the cached copy when offline
    e.respondWith(caches.open(VERSION + '-font').then(c => c.match(req).then(hit => {
      const net = fetch(req).then(res => { c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })));
  }
});
