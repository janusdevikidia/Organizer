// Réseau d'abord (les mises à jour arrivent tout de suite), cache si hors ligne.
const CACHE = 'organizer-v4';
const FILES = ['./', 'index.html', 'css/styles.css', 'js/core.js', 'js/views.js', 'js/app.js',
  'manifest.webmanifest',
  ...['sora-latin-400', 'sora-latin-600', 'sora-latin-ext-400', 'sora-latin-ext-600', 'instrument-sans-latin-700', 'instrument-sans-latin-ext-700'].map((f) => `fonts/${f}-normal.woff2`), 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
    }
    return response;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
