// A new version of the game: it starts again from the main menu. On the main menu nothing is at stake, so a waiting update
// is applied at once (also when the app comes back to the front); in a game the bar offers it. (ui/update.js asks the
// service worker for a new build; with no service worker the page just stays as it is.)
import { setupUpdates } from './update.js';

export function createRestart({ $, loaded, menuUp }) {
  let pendingRestart = null;   // set when a new build is downloaded and waiting
  const UPDATE_TEXT = 'Restarting to Pick up App Update';
  const applyUpdate = () => {
    try { sessionStorage.removeItem('ord-started'); sessionStorage.setItem('ord-updating', '1'); } catch { /* ignore */ }
    { let ld = document.getElementById('loading');   // the reload screen says why it is reloading, now and again when the new page starts
      if (!ld) {
        ld = document.createElement('div');
        ld.id = 'loading';
        ld.setAttribute('role', 'status');
        ld.innerHTML = '<div class="ld-box"><div class="ld-title">ORDNANCE</div><div class="ld-bar"><i></i></div><div class="ld-txt"></div></div>';
        document.body.appendChild(ld);
      }
      ld.classList.remove('done'); const t = ld.querySelector('.ld-txt'); if (t) t.textContent = UPDATE_TEXT + '…'; const bi = ld.querySelector('.ld-bar i'); if (bi) bi.style.width = '100%'; }
    pendingRestart();
  };   // a new version starts again from the main menu
  // on the main menu nothing is at stake, so a waiting update is applied at once (also when the app comes back to the front); in a game the bar offers it
  document.addEventListener('visibilitychange', () => { if (!document.hidden && pendingRestart && menuUp()) applyUpdate(); });
  // a new version starts again from the main menu
  const updates = setupUpdates({ loaded, onReady: (restart) => {
    pendingRestart = restart;
    if (menuUp()) { applyUpdate(); return; }
    const bar = $('update-bar');
    bar.hidden = false;
    $('update-go').onclick = applyUpdate;
    $('update-later').onclick = () => { bar.hidden = true; }; } });
  return {
    /** Restart now if a new build is waiting; says whether it did. */
    applyIfWaiting() { if (!pendingRestart) return false; applyUpdate(); return true; },
    check: () => updates.check(),
  };
}
