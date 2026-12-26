// Keeps the site working with a bad connection, or none.
const CACHE = 'vora-__VERSION__';
const SHELL = __SHELL__;
const PAGES = __PAGES__;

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
      for (const url of PAGES) {
        if (!(await cache.match(url))) await cache.add(url).catch(() => {});
      }
    })(),
  );
});

// For someone who loses the connection before a page is saved. The number and this page need no internet.
const lost = () =>
  new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>No internet | Vora</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;padding:24px;
box-sizing:border-box;font:18px/1.5 Geist,Arial,sans-serif;color:#0b0f14}h1{font-weight:400;font-size:40px;line-height:1.1;
letter-spacing:-.04em;margin:0 0 12px}p{margin:0 0 24px;max-width:24em}a{color:inherit;display:inline-block;padding:14px 24px;
border:1px solid;border-radius:99px;text-decoration:none;margin:0 8px 8px 0}</style>
<h1>You have no internet.</h1><p>This page is not saved on your device yet. Try again when you are back online, or call us.</p>
<div><a href="">Try again</a><a href="tel:+254789979124">Call +254 789 979 124</a></div>`,
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );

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
    return (await cache.match(pathname)) || (await cache.match('/404')) || network.catch(lost);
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
  event.respondWith(request.mode === 'navigate' ? fresh(request) : saved(request));
});
