// Wrencher offline support: once the game has been opened online, it starts and plays with no connection.
// - Pages (/, /next/) and other small files: network first, so a deploy shows up on the next launch; the cached copy
//   only steps in when the network is down.
// - Sounds, fonts and the hashed /next/ bundles: cache first (they're big and never change under the same name).
//   If an MP3 is replaced under the same file name, bump VERSION so phones fetch it again.
// - /api/* and /admin are never touched: saves and logins always go to the server.
const VERSION = 'v1';
const CACHE = `wrencher-${VERSION}`;
const PRECACHE = ['/', '/manifest.webmanifest', '/icons/apple-touch-icon.png', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('wrencher-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (same && (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin'))) return;
  if (!same && !FONT_HOSTS.includes(url.hostname)) return;

  const cacheFirst = !same || url.pathname.startsWith('/audio/') || url.pathname.startsWith('/next/assets/');
  e.respondWith(cacheFirst ? fromCache(req) : fromNetwork(req));
});

async function fromCache(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') (await caches.open(CACHE)).put(req, res.clone());
  return res;
}

async function fromNetwork(req) {
  try {
    const res = await fetch(req);
    if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (hit) return hit;
    throw err;
  }
}
