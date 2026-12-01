// وسيطك — Service Worker v1.6.7 (تصميم Material Design 3 عالي التباين)
const CACHE_NAME = 'waseetak-v1.6.7';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './privacy.html',
  './config.js',
  './data.js',
  './geo.js',
  './market.js',
  './account.js',
  './app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const asset of CORE_ASSETS) {
        try {
          const resp = await fetch(asset, { cache: 'no-store' });
          if (resp && resp.ok) await cache.put(asset, resp);
        } catch (_) {}
      }
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.searchParams.has('code')) return;
  const isCore = url.origin === self.location.origin && (/\.(html|js|css)$/.test(url.pathname) || url.pathname.endsWith('/'));
  if (isCore) {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req))
    );
  }
});