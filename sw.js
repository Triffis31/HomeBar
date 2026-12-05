/*
 * ============================================================================
 * Home Bar - Service Worker Version History
 * ============================================================================
 * v1.1 (2026-12-05) - Switched icon to icon.png for Android PWA installability
 *                     and updated cached app assets.
 * v1.1 (2026-11-20) - Updated app icon to blue circle with white runner.
 * v1.0 (2026-11-20) - Initial PWA release with Firestore live sync and
 *                     offline asset caching.
 * ============================================================================
 */

const CACHE_NAME = 'home-bar-v1.1';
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
