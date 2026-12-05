const CACHE = 'pc-key-shell-v2';
const BASE_PATH = new URL('./', self.location.href).pathname;
const SHELL = [
  BASE_PATH,
  BASE_PATH + 'manifest.webmanifest',
  BASE_PATH + 'pc-key.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Never cache authentication challenges, approvals, or API responses.
  if (url.pathname.includes('/api/')) return;
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
