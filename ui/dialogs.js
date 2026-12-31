// The dialogs round the game: the shot log (and its store), the settings, and the report a shared shot opens with.
import { later } from './clock.js';
import { renderLog } from './logview.js';
import { scenarioById } from './scenarios.js';
import { append, parseLog, toCsv, encodeLink } from '../sim/shotlog.js';

/** The log of the shots that knocked a vehicle out, and its dialog. */
export function createShotLog(d) {
  const { $, engine, say, replayShot } = d;
  let log = (() => { try { return parseLog(localStorage.getItem('ord-log') || '[]'); } catch { return []; } })();
  const dlg = $('shotlog'), body = $('shotlog-body');
  let only = null;
  const kills = () => log.filter((r) => r.kill);   // shots kept by builds before 414 do not say whether they killed: they stay out of sight until newer ones push them out
  const draw = () => renderLog(body, { log: kills(), only, metric: d.metric, titleOf: (id) => scenarioById(id).title.replace(/\s+[★☆]+$/, ''),
    onReplay: (r) => {
      dlg.hidden = true;
      $('settings').hidden = true;
      const fromMenu = !$('menu').hidden;
      if (fromMenu) { $('menu').hidden = true; try { sessionStorage.setItem('ord-started', '1'); } catch { /* ignore */ } }
      replayShot(r, { wait: fromMenu, fromMenu });
    },
    onShare: (r) => {
      const url = location.origin + location.pathname + '#s=' + encodeLink(r);
      (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(() => say('Link copied.'), () => { prompt('Copy this link', url); });
    },
    onCsv: () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([toCsv(kills())], { type: 'text/csv' }));
      a.download = 'ordnance-shots.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    onClear: () => { log = []; try { localStorage.removeItem('ord-log'); } catch { /* ignore */ } draw(); } });
  $('help-close').addEventListener('click', () => { $('help').hidden = true; engine.invalidate(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') $('help').hidden = true; });
  $('shotlog-close').addEventListener('click', () => { dlg.hidden = true; engine.invalidate(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') dlg.hidden = true; });
  return {
    get list() { return kills(); },
    add(rec) {
      log = append(log, rec);
      try { localStorage.setItem('ord-log', JSON.stringify(log)); } catch { /* storage full or off: the log lives for this visit */ }
      if (!dlg.hidden) draw();
    },
    open(scnId = null) { only = scnId; draw(); dlg.hidden = false; engine.invalidate(); },
  };
}

/** The settings dialog: opened by the cog, closed by its button, the cog again, or Escape. */
export function wireSettings({ $, engine }) {
  const dlg = $('settings'), show = (on) => { dlg.hidden = !on; $('cog').setAttribute('aria-expanded', String(on)); engine.invalidate(); };
  $('cog').addEventListener('click', () => show(dlg.hidden));
  $('settings-close').addEventListener('click', () => show(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') show(false); });
}

/** A shared shot: a pop-up with the shot report and a Start replay button first, then the replay (Exit goes to the main menu). */
export function openSharedShot({ $, shot, metric, engine, replayShot }) {
  history.replaceState(null, '', location.pathname + location.search);
  const r = shot, OUT = { perforation: 'Through the armour', ricochet: 'Ricochet', shatter: 'The shell shattered', failure: 'The shell failed', embedded: 'Stuck in the armour',
    ground: 'Hit the ground', burst: 'Burst' };
  const rng = metric ? `${Math.round(r.out.range)} m` : `${Math.round(r.out.range / 0.9144)} yd`, vel = metric ? `${Math.round(r.mv)} m/s` : `${Math.round(r.mv / 0.3048)} ft/s`;
  $('br-title').textContent = 'Shot report'; const body = $('br-body'); body.textContent = '';
  for (const l of [`${r.round.toUpperCase()} from the ${r.year} gun: ${(r.elev / 60).toFixed(2)}° up, ${vel} at the muzzle.`, `Range ${rng}, flight ${r.out.tof.toFixed(2)} s.`,
    `Result: ${OUT[r.out.outcome] ?? r.out.outcome}.`]) {
    const p = document.createElement('p');
    p.textContent = l;
    body.appendChild(p);
  }
  $('brief-x').textContent = 'Start replay'; $('briefing').hidden = false; engine.invalidate();
  $('brief-x').addEventListener('click', () => later(() => replayShot(shot), 200), { once: true });
}
