// Keeps the site working with a bad connection, or none.
const CACHE = 'vora-__VERSION__';
const SHELL = __SHELL__;
const PAGES = __PAGES__;
const IMAGES = __IMAGES__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

// The page asks for this once it is idle, and never on a data-saving connection.
self.addEventListener('message', (event) => {
  if (event.data !== 'save-site') return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      for (const url of [...PAGES, ...IMAGES]) {
        if (!(await cache.match(url))) await cache.add(url).catch(() => {});
      }
    })(),
  );
});

const fresh = async (request) => {
  const cache = await caches.open(CACHE);
  const network = fetch(request).then((response) => {
    if (response.ok) cache.put(new URL(request.url).pathname, response.clone());
    return response;
  });
  const slow = new Promise((_, reject) => setTimeout(reject, 4000));
  try {
    return await Promise.race([network, slow]);
  } catch {
    const { pathname } = new URL(request.url);
    return (await cache.match(pathname)) || (await cache.match('/404')) || network;
  }
};

const saved = async (request) => {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  // Brand files always come from the server, so nobody downloads an old logo.
  if (new URL(request.url).pathname.startsWith('/brand/')) return;
  event.respondWith(request.mode === 'navigate' ? fresh(request) : saved(request));
});
