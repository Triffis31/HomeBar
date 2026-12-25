/*
- ============================================================================
- Home Bar - Service Worker Version History
- ============================================================================
- v1.14 (2026-12-25) - Added Android Web Share Target POST handler for sharing
-                      Instagram links, photos, videos, and PDFs straight into
-                      the Recipes importer.
- v1.2  (2026-12-06) - Bypassed non-GET and cross-origin requests (Gemini/Firestore)
-                      and switched HTML navigations to network-first.
- v1.1  (2026-12-05) - Switched icon to icon.png for Android PWA installability
-                      and updated cached app assets.
- v1.1  (2026-11-20) - Updated app icon to blue circle with white runner.
- v1.0  (2026-11-20) - Initial PWA release with Firestore live sync and
-                      offline asset caching.
- ============================================================================
 */

const CACHE_NAME = 'home-bar-v1.16';
const SHARE_CACHE = 'home-bar-share-v1';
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

async function handleShareTargetPost(request) {
  try {
    const formData = await request.formData();
    const title = String(formData.get('title') || '').trim();
    const text = String(formData.get('text') || '').trim();
    const url = String(formData.get('url') || '').trim();
    const rawFiles = formData.getAll('media').filter((f) => f && typeof f === 'object' && f.size > 0);

    const cache = await caches.open(SHARE_CACHE);
    const existingKeys = await cache.keys();
    await Promise.all(existingKeys.map((k) => cache.delete(k)));

    const fileMetas = [];
    for (let i = 0; i < rawFiles.length; i++) {
      const file = rawFiles[i];
      const key = `./__hb_share_file_${i}__`;
      await cache.put(
        key,
        new Response(file, {
          headers: {
            'Content-Type': file.type || 'application/octet-stream'
          }
        })
      );
      fileMetas.push({
        key,
        name: file.name || `shared-file-${i + 1}`,
        type: file.type || 'application/octet-stream',
        size: file.size || 0
      });
    }

    await cache.put(
      './__hb_share_meta__',
      new Response(
        JSON.stringify({
          title,
          text,
          url,
          files: fileMetas,
          receivedAt: Date.now()
        }),
        { headers: { 'Content-Type': 'application/json' } }
      )
    );
  } catch (err) {
    // Still redirect cleanly into the app even if share parsing fails
  }

  return Response.redirect('./?shared=1', 303);
}

self.addEventListener('fetch', (event) => {
  const reqUrl = new URL(event.request.url);

  // Intercept Android Web Share Target POSTs sent to ./?share-target=1
  if (
    event.request.method === 'POST' &&
    reqUrl.origin === self.location.origin &&
    reqUrl.searchParams.get('share-target') === '1'
  ) {
    event.respondWith(handleShareTargetPost(event.request));
    return;
  }

  // Never intercept other non-GET requests or external APIs (Gemini, Firestore, Worker, CDNs)
  if (event.request.method !== 'GET' || reqUrl.origin !== self.location.origin) {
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
        Promise.all(
          keys.map((key) =>
            key !== CACHE_NAME && key !== SHARE_CACHE ? caches.delete(key) : null
          )
        )
      ),
      clients.claim()
    ])
  );
});