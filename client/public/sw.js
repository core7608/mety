// public/sw.js
// Minimal service worker for installability + faster reloads. Meety is a
// real-time app (sockets, live video, live file sync), so this deliberately
// does NOT cache API calls, socket connections, or uploaded files — only the
// static app shell (HTML/CSS/JS/icons) gets cached, so the UI loads instantly
// while all live data always comes fresh from the network.

const CACHE_NAME = 'meety-shell-v1';
const SHELL_ASSETS = ['./', './index.html', './manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {
      // Non-fatal: if precaching fails (e.g. offline install), the app still
      // works, it just won't have an offline shell cached yet.
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Never intercept API calls, socket.io traffic, or uploaded files —
  // those must always be live/real-time, not cached.
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/socket.io/') ||
    url.pathname.startsWith('/uploads/') ||
    event.request.method !== 'GET'
  ) {
    return; // let the browser handle it normally
  }

  // Only handle same-origin navigations/assets with a cache-first strategy.
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => cached);
    })
  );
});
