/* HYPHEN Cases service worker.
   - Pages (/game, /shaleh, the store): network first, cached copy when offline.
   - Media of the cases (pictures, audio, fonts, scripts): cached the first time
     a phone loads them, served from the cache after that — reopening a case
     at the chalet with weak signal no longer re-downloads everything.
   - /api is never touched: codes, progress and the leaderboard stay live.
   - Video and range requests are left to the browser (partial responses do not cache). */
const VERSION = 'hc-v1';
const PAGES = VERSION + '-pages';
const MEDIA = VERSION + '-media';
const SHELL = ['/', '/site.webmanifest', '/icon-192.png', '/icon-512.png', '/game/icon.png', '/shaleh/icon.png'];
const MEDIA_RE = /\.(jpe?g|png|webp|gif|svg|mp3|m4a|ogg|woff2?|ttf|css|js|json)(\?.*)?$/i;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(PAGES).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('hc-') && !k.startsWith(VERSION)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;              // fonts.googleapis, cdnjs, supabase… untouched
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin')) return;
  if (req.headers.has('range') || /\.(mp4|webm|m4v|mov)(\?.*)?$/i.test(url.pathname)) return;
  if (url.pathname.endsWith('/sw.js') || url.pathname.endsWith('/pwa.js')) return;

  if (req.mode === 'navigate' || req.destination === 'document') {
    e.respondWith(networkFirst(req, PAGES));
    return;
  }
  if (req.destination === 'manifest' || /\/m\.json$/.test(url.pathname)) { e.respondWith(networkFirst(req, PAGES)); return; }
  if (MEDIA_RE.test(url.pathname) || ['image', 'audio', 'font', 'style', 'script'].includes(req.destination)) {
    e.respondWith(cacheFirst(req, MEDIA));
  }
});

async function networkFirst(req, name) {
  const cache = await caches.open(name);
  try {
    const res = await fetch(req);
    if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

/* served from the cache at once; a fresh copy is fetched in the background so a
   replaced picture or audio file still reaches phones on their next visit */
async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  const refresh = fetch(req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {});
    return res;
  });
  if (hit) { refresh.catch(() => {}); return hit; }
  return refresh;
}

/* push notifications — only ever delivered once VAPID keys exist on the server */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'قضايا HYPHEN';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png', dir: 'rtl', lang: 'ar',
    data: { url: d.url || '/' }, tag: d.tag || 'hyphen', renotify: !!d.tag,
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
