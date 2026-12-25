/* RYAR Clipping — service worker
   Caches the app shell only (same-origin). Ads and AI model files
   (cross-origin CDNs) are always network-fetched — never cached
   here, so ad scripts/CDNs keep working exactly as served. */
const CACHE = 'ryar-clipping-v5';
const SHELL = [
  './',
  'index.html',
  'assets/css/style.css',
  'assets/js/app.js',
  'assets/js/ads.js',
  'assets/js/config.js',
  'assets/js/i18n.js',
  'assets/js/broll.js',
  'assets/js/captions.js',
  'assets/js/analysis.js',
  'assets/js/reframe.js',
  'assets/js/export.js',
  'assets/js/suggest.js',
  'assets/js/asr-worker.js',
  'assets/fonts/DejaVuSans.ttf',
  'assets/fonts/DejaVuSans-Bold.ttf',
  'manifest.webmanifest',
  'assets/icons/icon.svg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Cross-origin (ads, CDNs, models): network only, never touch cache.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/assets/models/')) return; // AI speech models are cached by transformers.js itself, not the shell cache
  if (e.request.method !== 'GET') return;
  // Network-first: HTML, JS and CSS always come from the same deploy.
  // (The old stale-first cache could mix a new index.html with an old app.js,
  // which hid every step.) The cache is only the offline fallback.
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request))
  );
});
