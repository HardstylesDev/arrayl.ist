/* arrayl.ist service worker: makes the game installable and playable offline.
   Bump CACHE_VERSION whenever you deploy a new build so players get the update. */
const CACHE_VERSION = 'v6';
const CACHE = 'arrayl-ist-' + CACHE_VERSION;
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'app-icons/icon-192.png', 'app-icons/icon-512.png', 'app-icons/maskable-192.png', 'app-icons/maskable-512.png',
  'app-icons/apple-touch-icon.png', 'app-icons/favicon-32.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('arrayl-ist-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // pages: network first (fresh builds), fall back to the cached shell when offline.
  // Only OUR page: other games on this domain (e.g. /stacksmash/) must never be cached as our index.html.
  if (req.mode === 'navigate') {
    const base = new URL('./', self.location).pathname;
    if (url.origin !== self.location.origin || (url.pathname !== base && url.pathname !== base + 'index.html')) return;
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put('index.html', copy));
        return res;
      }).catch(() => caches.match('index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // our own files + Google Fonts: serve from cache, refresh in the background
  const ok = url.origin === self.location.origin || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!ok) return;
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
