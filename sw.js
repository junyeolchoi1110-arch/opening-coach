// Offline cache for the opening coach. VERSION changes on every deploy.
// Pages: network first (so updates show up at once when online), cached copy when offline.
const VERSION = 'oc-202612070002';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, { cache:'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && !k.endsWith('-font')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html')) {
      // only a complete copy of this app may be shown or cached (not a wifi login page, not a half download)
      const fresh = fetch(req, { cache:'no-cache' }).then(async res => {
        const body = await res.clone().text();
        if (!res.ok || !body.includes('OC_VERSION') || !body.includes('</html>')) throw new Error('not the app');
        (await caches.open(VERSION)).put('./index.html', res.clone()); return res;
      });
      e.respondWith(timeout(fresh, 4000).catch(() => caches.match('./index.html').then(hit => hit || fresh)));
    } else {
      e.respondWith(caches.match(req, { ignoreSearch:true }).then(hit => hit || fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res; })));
    }
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open('oc-font').then(c => c.match(req).then(hit => {
      const net = fetch(req).then(res => { c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })));
  }
});
