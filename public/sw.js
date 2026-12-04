const CACHE_NAME = 'fish-sky-v10';
const MEDIA_CACHE_NAME = 'fish-media-v1';
const MAX_MEDIA_ENTRIES = 60;
const APP_SHELL = [
  '/',
  '/index.html',
  '/favicon.svg',
  '/manifest.webmanifest',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/badge-monochrome.png',
];

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
      await Promise.all(keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key)));
    }
  } catch {
    // Ignore cache trim errors
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {}),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== MEDIA_CACHE_NAME)
          .map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const isSupabaseMedia =
    url.pathname.includes('/storage/v1/object/public/media/') &&
    (request.destination === 'image' || /\.(webp|png|jpe?g|gif|avif)$/i.test(url.pathname));

  if (isSupabaseMedia) {
    event.respondWith(
      caches.open(MEDIA_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && (response.ok || response.type === 'opaque')) {
              cache.put(request, response.clone()).then(() => trimCache(MEDIA_CACHE_NAME, MAX_MEDIA_ENTRIES));
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkPromise;
      }),
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('/index.html')),
    );
    return;
  }

  const isStaticAsset =
    url.pathname.startsWith('/assets/') ||
    /\.(svg|png|jpg|jpeg|webp|woff2?|ttf|otf|css|js)$/i.test(url.pathname);

  if (!isStaticAsset) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        const contentType = response.headers.get('content-type') || '';
        if (response.ok && !contentType.includes('text/html')) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      });
    }),
  );
});

const VIBRATE_BY_KIND = {
  ripple: [80, 40, 120],
  vote: [100, 50, 100],
  confirm: [120, 60, 120, 60, 180],
  note: [80, 40, 90],
  default: [100, 50, 100],
};

function getActionsForKind(kind) {
  if (kind === 'ripple' || kind === 'note') {
    return [
      { action: 'open', title: 'Xem Ripple' },
      { action: 'dismiss', title: 'Để sau' },
    ];
  }
  if (kind === 'vote' || kind === 'confirm') {
    return [
      { action: 'open', title: 'Mở bình chọn' },
      { action: 'dismiss', title: 'Để sau' },
    ];
  }
  return [{ action: 'open', title: 'Mở FISH' }];
}

self.addEventListener('push', (event) => {
  let payload = {
    title: 'FISH',
    body: 'New activity in Fish Upon The Sky.',
    url: '/',
    tag: 'fish-update',
    kind: 'default',
    renotify: true,
    image: '',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const kind = String(payload.kind || 'default');
  const vibrate = VIBRATE_BY_KIND[kind] || VIBRATE_BY_KIND.default;
  const actions = getActionsForKind(kind);

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-monochrome.png',
        tag: payload.tag || 'fish-update',
        renotify: payload.renotify !== false,
        silent: false,
        timestamp: Date.now(),
        vibrate,
        actions,
        ...(typeof payload.image === 'string' && payload.image.startsWith('https://')
          ? { image: payload.image }
          : {}),
        data: { url: payload.url || '/', kind },
      }),
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then((windowClients) => {
          for (const client of windowClients) {
            client.postMessage({ type: 'FISH_PUSH_RECEIVED', payload });
          }
        })
        .catch(() => {}),
    ]),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;
  const targetUrl = new URL(event.notification?.data?.url || '/', self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          if ('navigate' in client) {
            client.navigate(targetUrl).catch(() => {});
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
