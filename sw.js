// Offline support and updates. The whole app is cached on install (the file list is precache.json, written by tools/stamp.mjs), so it
// starts with no network. A new build is fetched in the background but NOT switched to until the player taps Restart (ui/update.js):
// the page then sends 'skip', the new worker takes over and the page reloads. Every file is fetched from the network, bypassing the
// browser's HTTP cache, and the install fails (and is retried at the next check) if the files fetched are not all from this build:
// that guards against a host that is part way through publishing.
// The 3D models (models/) are the exception: each is fetched the first time a mission needs it and then kept in a cache of its own, which
// outlives updates; a model is fetched again only when its fingerprint in precache.json changes. With no network and no copy, the game
// draws its built-in shape instead.
const BUILD = 392;   // stamped by tools/stamp.mjs
const CACHE = 'ordnance-b' + BUILD;
const MODELS = 'ordnance-models';
const url = (f) => new URL(f, self.registration.scope).href;

/** This build's models and their fingerprints. */
async function models() { const r = await (await caches.open(CACHE)).match(url('precache.json')); return r ? (await r.json()).models ?? {} : {}; }
async function model(req, f) {
  const h = (await models())[f]; if (!h) return fetch(req);
  const kept = await caches.open(MODELS), key = url(f) + '?h=' + h, hit = await kept.match(key); if (hit) return hit;
  const r = await fetch(url(f), { cache: 'no-cache' }); if (!r.ok || !r.body) return r;
  const [page, copy] = r.body.tee(), head = { status: r.status, headers: r.headers }, stored = kept.put(key, new Response(copy, head)).catch(() => {});   // no room to keep it: still usable now
  return new Response(page.pipeThrough(new TransformStream({ flush: () => stored })), head);   // passed on as it arrives, so the loading bar can count it; it ends once the copy is kept
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const list = await (await fetch(url('precache.json'), { cache: 'reload' })).json();
    if (list.build !== BUILD) throw new Error('precache.json is from build ' + list.build + ', expected ' + BUILD);
    const cache = await caches.open(CACHE); await cache.put(url('precache.json'), new Response(JSON.stringify(list)));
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
    const m = await models(), keep = new Set(Object.entries(m).map(([f, h]) => url(f) + '?h=' + h)), kept = await caches.open(MODELS);
    for (const k of await kept.keys()) if (!keep.has(k.url)) await kept.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); else if (e.data === 'build') e.source?.postMessage({ build: BUILD }); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const f = req.url.split(/[?#]/)[0].slice(self.registration.scope.length); if (f.startsWith('models/')) { e.respondWith(model(req, f)); return; }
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
