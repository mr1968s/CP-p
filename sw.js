/* Trade Designer Pro Max — Service Worker */
const CACHE = 'tx-pro-max-v21-4b';
const ASSETS = [
  './',
  './index.html',
  './app.js',
  './chart.js',
  './paper.js',
  './correlation.js',
  './i18n.js',
  './extras.js',
  './calc.js',
  './structure.js',
  './quality.js',
  './master.js',
  './pro.js',
  './paper-engine.js',
  './mtf-confluence.js',
  './orderbook.js',
  './onchain.js',
  './glass.css',
  './manifest.webmanifest',
  './icons/icon-72.png',
  './icons/icon-96.png',
  './icons/icon-128.png',
  './icons/icon-144.png',
  './icons/icon-152.png',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-384.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        ASSETS.map((u) => cache.add(u).catch(function () { /* ignore missing */ }))
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }

  /* APIهای خارجی را هرگز دست نزن — مرورگر مستقیم برود */
  if (url.origin !== self.location.origin) return;

  /* داده زندهٔ بازار (پروکسی /api) هرگز کش نشود */
  if (url.pathname === '/api' || url.pathname.indexOf('/api/') === 0) return;

  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(function () {});
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const net = fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(function () {});
        }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
