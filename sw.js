// Keeps a copy of this page so we can see whether it opens without internet.
const CACHE = 'check-1';
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.add('./')).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('./')));
});
