// The scenario intro (the camera turns round the gun, flies low past each target, pans back) and the briefing dialog that follows it.
// app.js owns the state; it hands in what is needed. `d.metric` and `d.targetSpec` are getters, because those change while the game runs.
import * as THREE from 'three';
import { toRender } from '../sim/frames.js';
import { briefing } from './briefing.js';

export function createIntro(d) {
  const { $, scn, slots, cams, panel, engine, terrain, trunnion, applyView, reduceMotion, sharedShot } = d;
  let introOn = false, introTimers = [], introRaf = 0;
  function endIntro() {
    if (!introOn) return;
    introOn = false; introTimers.forEach(clearTimeout); introTimers = []; cancelAnimationFrame(introRaf);
    removeEventListener('pointerdown', skipIntro, true);
    cams.autoOrbit(false); applyView('crew', true); document.body.classList.remove('intro'); d.afterIntro(); engine.invalidate(); showBriefing();   // the banner slides down fresh when the intro ends
  }
  // the briefing: what the scenario is for and how far off the targets are; shown when it starts (after the intro), closed with the X
  function showBriefing() {
    if (new URLSearchParams(location.search).get('brief') === '0' || sharedShot) return;
    const b = briefing({ ...scn, target: d.targetSpec ?? scn.target, targets: slots.length > 1 ? slots.map((S) => S.targetSpec).filter(Boolean) : null }, d.metric);
    $('br-title').textContent = b.title; const body = $('br-body'); body.textContent = '';
    for (const l of b.lines) { const p = document.createElement('p'); p.textContent = l; body.appendChild(p); }
    $('brief-x').textContent = scn.tutorial ? 'Start tutorial' : scn.mission ? 'Start mission' : 'Start'; $('briefing').hidden = false; $('brief-x').focus?.(); engine.invalidate();
  }
  $('brief-x').addEventListener('click', () => { $('briefing').hidden = true; engine.invalidate(); });
  function skipIntro(e) { e.stopPropagation(); e.preventDefault(); endIntro(); }
  function runIntro() {
    if (introOn || sharedShot) return;
    if (reduceMotion || new URLSearchParams(location.search).get('intro') === '0') { showBriefing(); return; }
    introOn = true; document.body.classList.add('intro'); $('settings').hidden = true; panel.closeAmmo?.();
    addEventListener('pointerdown', skipIntro, true);
    applyView('crew', true); cams.autoOrbit(true);   // 1: turning round the gun
    const at = (ms, fn) => introTimers.push(setTimeout(() => { if (introOn) fn(); }, ms));
    // each target in turn gets a low fly-past: the camera slides across in front of it, looking at it, then cuts to the next
    const stops = slots.filter((S) => S.targetSpec && (S.tankNow?.plates ?? S.platesNow)?.length).map((S) => ({ S, R: 0 }));
    if (!stops.length) { at(1500, endIntro); return; }
    const LEAD = 1000, PASS = 2200, V = new THREE.Vector3(), A = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3();
    const centre = (S, out) => {   // where the target is now, in the render frame
      const q = S.tankNow?.plates ?? S.platesNow, c = [0, 1, 2].map((k) => q.reduce((a, pl) => a + pl.c[k], 0) / q.length), r = toRender({ x: c[0], y: c[1], z: c[2] }, trunnion);
      return out.set(r.x + S.mover.position.x, r.y, r.z + S.mover.position.z);
    };
    for (const st of stops) { const q = st.S.tankNow?.plates ?? st.S.platesNow; const c = [0, 1, 2].map((k) => q.reduce((a, pl) => a + pl.c[k], 0) / q.length); st.R = q.reduce((m, pl) => Math.max(m, Math.hypot(pl.c[0] - c[0], pl.c[1] - c[1], pl.c[2] - c[2]) + 0.5 * Math.hypot(pl.width ?? 1, pl.height ?? 1)), 1.5); }
    const t0 = performance.now(), total = LEAD + PASS * stops.length;
    const step = (now) => {
      if (!introOn) return;
      const t = now - t0;
      if (t >= LEAD && t < total) {
        cams.autoOrbit(false);
        const k = Math.min(stops.length - 1, Math.floor((t - LEAD) / PASS)), u = ((t - LEAD) - k * PASS) / PASS, e = u * u * (3 - 2 * u), { S, R } = stops[k];   // eased 0..1 along this pass
        centre(S, A); V.set(trunnion.x - A.x, 0, trunnion.z - A.z); if (V.lengthSq() < 1e-6) V.set(0, 0, 1); V.normalize();   // from the target toward the gun
        const side = Q.set(-V.z, 0, V.x), reach = Math.max(16, R * 2.4), span = Math.max(14, R * 2.2) * (k % 2 ? -1 : 1);
        P.copy(A).addScaledVector(V, reach).addScaledVector(side, span * (2 * e - 1));
        P.y = Math.max(terrain.groundAt(P.x, P.z) + 1.7, A.y + 0.4);
        cams.lookFrom(P, A.clone().setY(A.y + 0.2), 42);
      }
      if (t < total) introRaf = requestAnimationFrame(step);
    };
    at(LEAD, () => { introRaf = requestAnimationFrame(step); });
    at(total, () => { cams.autoOrbit(false); applyView('crew', false, 1000); });   // the pan back
    at(total + 1050, endIntro);
  }
  return { runIntro, endIntro, showBriefing };
}
