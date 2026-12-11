/* Shirokuro Lab (English HP) — deliberately modest service worker.
   Strategy:
   - HTML: network first, fall back to cache (content updates stay fresh).
   - Images / manifest / icons: cache first, then network (photos rarely change).
   - Everything else: pass through.
   Cache is versioned; bump VERSION to invalidate. */
const VERSION = 'v1';
const CACHE = 'shirokuro-en-' + VERSION;
const CORE = [
  '/en/',
  '/en/manifest.json',
  '/en/img/icon-192.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // leave Substack/AdMax etc. alone

  const isImage = url.pathname.startsWith('/en/img/') || /\.(png|jpe?g|webp|svg)$/.test(url.pathname);
  if (isImage) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy));
        return res;
      }))
    );
    return;
  }

  if (req.mode === 'navigate' || url.pathname === '/en/' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put('/en/', copy));
        return res;
      }).catch(() => caches.match('/en/'))
    );
  }
});
