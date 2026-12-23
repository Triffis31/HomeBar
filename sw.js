/*
- ============================================================================
- Home Bar - Service Worker Version History
- ============================================================================
- v1.2 (2026-12-06) - Bypassed non-GET and cross-origin requests (Gemini/Firestore)
-                     and switched HTML navigations to network-first.
- v1.1 (2026-12-05) - Switched icon to icon.png for Android PWA installability
-                     and updated cached app assets.
- v1.1 (2026-11-20) - Updated app icon to blue circle with white runner.
- v1.0 (2026-11-20) - Initial PWA release with Firestore live sync and
-                     offline asset caching.
- ============================================================================
 */

const CACHE_NAME = 'home-bar-v1.10';
const ASSETS = [
  './',
  './index.html',
  './icon.png',
  './manifest.json'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener('fetch', (event) => {
  // Never intercept POST requests or external APIs (Gemini, Firestore, CDNs)
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.location.origin)) {
    return;
  }

  // Network-first for HTML pages so index.html updates load right away
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => caches.match(event.request).then((res) => res || caches.match('./index.html')))
    );
    return;
  }

  // Cache-first for local static assets (icon.png, manifest.json)
  event.respondWith(
    caches.match(event.request).then((response) => response || fetch(event.request))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) =>
        Promise.all(keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : null)))
      ),
      clients.claim()
    ])
  );
});