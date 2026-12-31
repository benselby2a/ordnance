// The shot report card: it slides down when the shell lands, shows a short report (More shows the rest) and a picture of the
// target as it stands. `d` carries the app's parts; its getters read what changes during play.
import { later, cancel } from './clock.js';
import * as THREE from 'three';
import { describe } from './setup.js';
import { layout } from './layout.js';

export function createReportCard(d) {
  const { $, engine, camera, reduceMotion, slots, coach, tryGameOver, replayShot } = d;
  const card = $('card');
  // the shot report is a pop up: it opens when the shell lands and closes with its button, Escape, or the next shot
  const KEEP = ['range', 'effect', 'tank'], KEEP_PLATE = ['range', 'plate', 'wall'];   // the short report; More shows the rest. A bare plate or wall has no effect or tank row, so its verdict stands in
  const fitReport = () => {
    const more = card.classList.contains('more'), name = (tr) => tr.cells[0].textContent.trim().toLowerCase(), all = [...$('numbers').rows];
    const keep = all.some((tr) => name(tr) === 'tank') ? KEEP : KEEP_PLATE;
    for (const tr of all) tr.hidden = !more && !keep.includes(name(tr));
  };
  new MutationObserver(fitReport).observe($('numbers'), { childList: true });
  const setMore = (on) => {
    card.classList.toggle('more', on);
    if (on) cancel(toastTimer); else toastStart();
    $('card-more').textContent = on ? 'Less' : 'More';
    $('card-more').setAttribute('aria-expanded', String(on));
    fitReport();
    engine.invalidate();
  };
  $('card-more').addEventListener('click', () => setMore(!card.classList.contains('more')));
  // the report is a toast: it slides down from the top after a shot, waits 2 seconds (touching or hovering over it, or opening More, keeps it), then slides back up
  let toastTimer = 0, toastHeld = false, toastHide = 0;
  const toastStart = () => { cancel(toastTimer); if (!card.hidden && !toastHeld && !card.classList.contains('more')) toastTimer = later(hideReport, 2000); };
  card.addEventListener('pointerenter', () => { toastHeld = true; cancel(toastTimer); }); card.addEventListener('pointerleave', () => { toastHeld = false; toastStart(); });
  card.addEventListener('pointerdown', () => { toastHeld = true; cancel(toastTimer); });
  // the picture: the hit close up with the shell's path (ui/hitpicture.js), or, with no hit to show, the target as it stands now (damage, fire and its number) from a three-quarter view
  const thumbSize = new THREE.Vector3(), thumbC = new THREE.Vector3();
  function targetThumb() {
    const cv = $('tgt-thumb'), nm = $('tgt-name'); cv.hidden = true; nm.hidden = true;
    // the model, as a line of its own
    {
      const sp = slots[d.cur]?.targetSpec;
      if (sp && sp.kind !== 'none') { nm.textContent = 'Target: ' + describe(sp, d.weather, d.metric).target.split(', ')[0] + (sp.mark ? ` (no. ${sp.mark})` : ''); nm.hidden = false; }
    }
    try {
      const S = slots[d.cur]; if (!S || !S.mover || !S.mover.visible || !S.targetSpec || !['panzer', 'truck', 'halftrack'].includes(S.targetSpec.kind)) return;
      if (d.hitPicture.show(cv)) { cv.hidden = false; return; }
      cv.setAttribute('aria-label', 'The target'); delete cv.dataset.path;
      S.panzer3d.group.updateWorldMatrix(true, false); thumbC.copy(S.panzer3d.center); S.panzer3d.group.localToWorld(thumbC); thumbC.y += 1.1;
      // the model's place on the range: its own centre, carried by the shove and the slide of its group
      const size = thumbSize.set(S.targetSpec.kind === 'panzer' ? 7.2 : 6.4, 3, 7.2);   // the vehicle's own length and height: the mover's box takes in the ruts and scorch marks too
      const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(28) / 2) * Math.min(16 / 9, camera.aspect)), dist = Math.max(size.x, size.z) * 0.58 / Math.tan(hfov / 2) + size.y * 0.5;
      d.hitPicture.snapshot(cv, new THREE.Vector3(thumbC.x + dist * 0.5, thumbC.y + dist * 0.18 + 0.3, thumbC.z + dist * 0.82), new THREE.Vector3(thumbC.x, thumbC.y - size.y * 0.3, thumbC.z), 28);
      cv.hidden = false;
    } catch (err) { cv.hidden = true; window.__thumbErr = String(err); }
  }
  window.__thumb = () => { targetThumb(); const cv = $('tgt-thumb'); return cv.hidden ? '' : cv.toDataURL('image/png'); };
  const showReport = () => {
    targetThumb();
    $('card-tip').hidden = true;
    document.querySelectorAll('#card .tut-hi').forEach((e) => e.classList.remove('tut-hi'));
    cancel(toastHide);
    setMore(false);
    $('card-replay').hidden = d.inReplay || !d.lastRec;
    toastHeld = false;
    card.classList.remove('in');
    card.hidden = false;
    coach();
    void card.offsetWidth;
    card.classList.add('in');
    toastStart();
    engine.invalidate();
  };
  function hideReport() {
    cancel(toastTimer);
    if (card.hidden) return;
    card.classList.remove('in');
    cancel(toastHide);
    toastHide = later(() => { card.hidden = true; coach(); engine.invalidate(); later(tryGameOver, 400); }, reduceMotion ? 0 : 350);
    engine.invalidate();
  }
  $('card-replay').addEventListener('click', () => { if (d.lastRec) { hideReport(); replayShot(d.lastRec); } });
  $('card-close').addEventListener('click', hideReport);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hideReport(); });
  function placeCard() {
    document.body.dataset.mode = layout(innerWidth, innerHeight).mode;
  }
  return { showReport, hideReport, placeCard };
}
