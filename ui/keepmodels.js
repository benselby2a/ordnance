// Keeping every 3D model (models/) on the device, so any mission looks right with no network. sw.js keeps a model the first time it is asked for;
// this asks for the ones not kept yet, one at a time in the background once the game is up. It carries on where it left off after a reload or a
// lost connection, and fetches a model again only when a new build changes it.

/**
 * @param {{list:()=>Promise<Object<string,string>>, kept:()=>Promise<Set<string>>, get:(file:string)=>Promise<void>, wait:(ms:number)=>Promise<void>, onState?:(done:number, all:number)=>void}} o
 *   list: file to fingerprint; kept: the 'file?h=fingerprint' already on the device; get: download one (throws if it cannot)
 * @returns {Promise<boolean>} true once every model is on the device
 */
export async function keepAll({ list, kept, get, wait, onState = () => {} }) {
  const all = Object.entries(await list()), have = await kept(), left = all.filter(([f, h]) => !have.has(f + '?h=' + h));
  let done = all.length - left.length; onState(done, all.length);
  for (const [f] of left) {
    try { await get(f); } catch { return false; }
    onState(++done, all.length); await wait(150);   // a breath between them: whatever the game itself asks for goes first
  }
  return true;
}

/** Start it once the game is `loaded` and the service worker is in charge. `say` gets the words for the settings screen. */
export function keepModels({ loaded, say = () => {} }) {
  const sw = navigator.serviceWorker; if (!sw || typeof caches === 'undefined' || new URLSearchParams(location.search).get('sw') === '0') return;
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), url = (f) => new URL('../' + f, import.meta.url).href;
  let busy = false, complete = false, again = 0;
  const run = async () => {
    if (busy || complete || !sw.controller) return;
    if (navigator.connection?.saveData) { say('Data saver is on, so tank models are only saved as missions use them.'); return; }
    busy = true; clearTimeout(again);
    try {
      complete = await keepAll({ wait,
        list: async () => (await (await fetch(url('precache.json'))).json()).models ?? {},
        kept: async () => new Set((await (await caches.open('ordnance-models')).keys()).map((k) => k.url.slice(url('').length))),
        get: async (f) => { const r = await fetch(url(f), { priority: 'low' }); if (!r.ok) throw new Error(f + ' ' + r.status); await r.arrayBuffer(); },
        onState: (n, all) => say(n < all ? `Saving for offline play: ${n} of ${all}` : 'Ready to play offline.') });
    } catch { /* no storage, or no network: tried again below */ }
    busy = false; if (!complete) again = setTimeout(run, 120000);
  };
  loaded.then(() => wait(4000)).then(() => { run(); sw.addEventListener('controllerchange', () => { wait(4000).then(run); }); addEventListener('online', run); });
}
