/* LabCraft Service Worker — Network-First Navigation + Instant Cache-Busting */

const CACHE_NAME = 'labcraft-runtime-v1';

const AUTH_AND_BYPASS_HOSTS = [
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'accounts.google.com',
  'apis.google.com',
  'firestore.googleapis.com',
  'firebase.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'firebasestorage.googleapis.com',
];

function isBypassedRequest(request, url) {
  if (request.method !== 'GET') return true;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

  // Never cache cross-origin auth, Firebase, or external API traffic
  if (url.origin !== self.location.origin) {
    return true;
  }

  // Never cache /api/* routes, Firebase Auth handlers, SW script itself, or Vite dev endpoints
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname === '/api' ||
    url.pathname.startsWith('/__/auth/') ||
    url.pathname.startsWith('/__/firebase/') ||
    url.pathname === '/sw.js' ||
    url.pathname === '/healthz' ||
    url.pathname.startsWith('/@vite') ||
    url.pathname.startsWith('/@react-refresh') ||
    url.pathname.startsWith('/@fs/') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.startsWith('/src/')
  ) {
    return true;
  }

  if (
    AUTH_AND_BYPASS_HOSTS.some(
      (host) => url.hostname === host || url.hostname.endsWith(`.${host}`)
    ) ||
    url.hostname.endsWith('.firebaseapp.com')
  ) {
    return true;
  }

  return false;
}

function isNavigationOrEntryRequest(request, url) {
  return (
    request.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname === '/index.html'
  );
}

function isImmutableAsset(url) {
  return url.pathname.startsWith('/assets/');
}

self.addEventListener('install', (event) => {
  // Activate the updated worker immediately without waiting for old tabs to close
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).catch(() => {
      // Non-fatal if cache storage is unavailable in restricted contexts
    })
  );
});

self.addEventListener('activate', (event) => {
  // Purge every older cache bucket and take control of all open clients immediately
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((oldName) => caches.delete(oldName))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (isBypassedRequest(request, url)) {
    return;
  }

  // 1. Navigation & index.html: strictly Network-First so online users always get latest deploy
  if (isNavigationOrEntryRequest(request, url)) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put('/index.html', copy).catch(() => {});
            });
          }
          return networkResponse;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const cached = (await cache.match(request)) || (await cache.match('/index.html'));
          if (cached) return cached;
          return new Response('Offline — please reconnect to load LabCraft.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        })
    );
    return;
  }

  // 2. Manifest: Network-First so PWA metadata updates promptly
  if (url.pathname === '/manifest.json') {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, copy).catch(() => {});
            });
          }
          return networkResponse;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // 3. Vite content-hashed assets (/assets/*): Cache-First for instant performance
  if (isImmutableAsset(url)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          return fetch(request).then((networkResponse) => {
            if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
              cache.put(request, networkResponse.clone()).catch(() => {});
            }
            return networkResponse;
          });
        })
      )
    );
    return;
  }

  // 4. Other same-origin static files (audio, icons, images): Network-First with cache fallback
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, copy).catch(() => {});
          });
        }
        return networkResponse;
      })
      .catch(() => caches.match(request))
  );
});
