// Installing for offline play and keeping up to date (sw.js). The page registers the service worker, asks it to look for a new build
// every half hour, whenever the app comes back to the front and whenever the network returns, and when one has been downloaded shows a
// bar: "A new version is ready. Restart". Nothing switches until the player taps Restart, so a shot is never interrupted.
// ?sw=0 turns it off (the test tools do this so cached files never mask a change).

const CHECK_MS = 30 * 60 * 1000;

/**
 * @param {{onReady:(restart:()=>void)=>void}} cb  called once when a downloaded update is waiting; restart() applies it and reloads
 * loaded: on a first visit, storing the game for offline play waits for this, so it does not compete with the loading itself
 * @returns {{check:()=>Promise<'unsupported'|'offline'|'ready'|'current'|'error'>, supported:boolean}}
 */
export function setupUpdates({ onReady, loaded = Promise.resolve() }) {
  const off = new URLSearchParams(location.search).get('sw') === '0';
  if (off || !('serviceWorker' in navigator)) return { supported: false, check: async () => 'unsupported' };
  let reg = null, restarting = false, announced = false, waiting = null;
  const announce = (w) => {
    if (announced || !navigator.serviceWorker.controller) return;   // the very first install is not an update
    announced = true; waiting = w;
    onReady(() => {
      restarting = true;
      (reg?.waiting || waiting || w).postMessage('skip');   // the worker that is waiting now (a newer build may have replaced the one first announced)
      // if the switch does not happen (the worker was dropped, or the message was lost) do not leave the button dead: clear the old copy and load fresh
      setTimeout(async () => {
        try {
          for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
          for (const k of await caches.keys()) if (k.startsWith('ordnance-b')) await caches.delete(k);
        } catch { /* ignore */ }
        location.reload();
      }, 2500);
    });
  };
  const watch = (w) => w.addEventListener('statechange', () => { if (w.state === 'installed') announce(w); });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (restarting) location.reload(); });
  if (!navigator.serviceWorker.controller) {   // the first visit: models fetched before the worker took over are asked for once more through it (from the browser's own cache), so it keeps them for playing offline
    const keep = () => { for (const e of performance.getEntriesByType('resource')) if (e.name.includes('/models/')) fetch(e.name).catch(() => {}); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { keep(); setTimeout(keep, 15000); }, { once: true });
  }
  (navigator.serviceWorker.controller ? Promise.resolve() : loaded).then(() => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })).then((r) => {
    reg = r;
    if (r.waiting) announce(r.waiting);
    r.addEventListener('updatefound', () => { if (r.installing) watch(r.installing); });
    const again = () => { r.update().catch(() => {}); };
    setInterval(again, CHECK_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); });
    addEventListener('online', again);
  }).catch(() => {});
  return {
    supported: true,
    async check() {
      if (!reg) return 'error';
      if (waiting) return 'ready';
      if (!navigator.onLine) return 'offline';
      try {
        await reg.update();
        // an install takes a moment: wait for it to settle
        for (let i = 0; i < 40 && reg.installing; i++) await new Promise((r) => setTimeout(r, 250));
        return waiting || reg.waiting ? 'ready' : 'current';
      } catch { return 'error'; }
    },
  };
}
