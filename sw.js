// Offline support and updates. The whole app is cached on install (the file list is precache.json, written by tools/stamp.mjs), so it
// starts with no network. A new build is fetched in the background but NOT switched to until the player taps Restart (ui/update.js):
// the page then sends 'skip', the new worker takes over and the page reloads. Every file is fetched from the network, bypassing the
// browser's HTTP cache, and the install fails (and is retried at the next check) if the files fetched are not all from this build:
// that guards against a host that is part way through publishing.
const BUILD = 115;   // stamped by tools/stamp.mjs
const CACHE = 'ordnance-b' + BUILD;
const url = (f) => new URL(f, self.registration.scope).href;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const list = await (await fetch(url('precache.json'), { cache: 'reload' })).json();
    if (list.build !== BUILD) throw new Error('precache.json is from build ' + list.build + ', expected ' + BUILD);
    const cache = await caches.open(CACHE);
    await Promise.all(list.files.map(async (f) => {
      const r = await fetch(url(f), { cache: 'reload' });
      if (!r.ok) throw new Error(f + ' ' + r.status);
      await cache.put(url(f), r);
    }));
    const v = await (await cache.match(url('version.js'))).text();
    if (Number((v.match(/build:\s*(\d+)/) || [])[1]) !== BUILD) throw new Error('version.js is not from build ' + BUILD);
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('ordnance-b') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); else if (e.data === 'build') e.source?.postMessage({ build: BUILD }); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(req); } catch (err) {
      if (req.mode === 'navigate') { const idx = await cache.match(url('index.html')); if (idx) return idx; }
      throw err;
    }
  })());
});
