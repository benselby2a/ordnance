// The scenario intro (the camera turns round the gun, pans over to every target at once with a yellow circle round each, pans back) and the briefing dialog that follows it.
// app.js owns the state; it hands in what is needed. `d.metric` and `d.targetSpec` are getters, because those change while the game runs.
import { later, cancel } from './clock.js';
import * as THREE from 'three';
import { toRender } from '../sim/frames.js';
import { briefing } from './briefing.js';

export function createIntro(d) {
  const { $, scn, slots, cams, panel, engine, terrain, trunnion, camera, applyView, reduceMotion, sharedShot } = d;
  let introOn = false, introTimers = [], introRaf = 0;
  function endIntro() {
    if (!introOn) return;
    introOn = false; introTimers.forEach(cancel); introTimers = []; cancelAnimationFrame(introRaf); rings.replaceChildren();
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
  // the circles are drawn over the picture, so they stay sharp and nothing on the range hides them
  const SVG = 'http://www.w3.org/2000/svg', rings = document.createElementNS(SVG, 'svg');
  rings.id = 'intro-rings'; rings.setAttribute('aria-hidden', 'true'); document.body.append(rings);
  const MIN_RING_PX = 22, p = new THREE.Vector3();
  function drawRings(stops) {
    while (rings.children.length < stops.length) rings.append(document.createElementNS(SVG, 'circle'));
    const pxPerRad = innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    stops.forEach(({ at, R }, i) => {
      const far = at.distanceTo(camera.position), c = rings.children[i]; p.copy(at).project(camera);
      c.setAttribute('cx', ((p.x + 1) / 2 * innerWidth).toFixed(1));
      c.setAttribute('cy', ((1 - p.y) / 2 * innerHeight).toFixed(1));
      c.setAttribute('r', Math.max(MIN_RING_PX, R * 1.15 * pxPerRad / far).toFixed(1));
    });
  }
  /** Pan the camera to the gun's side of the targets, raised a little, as close as it can be with every one in the picture. */
  function frameAll(stops, dur) {
    const mid = stops.reduce((a, st) => a.add(st.at), new THREE.Vector3()).multiplyScalar(1 / stops.length);
    const back = new THREE.Vector3(trunnion.x - mid.x, 0, trunnion.z - mid.z); if (back.lengthSq() < 1e-6) back.set(0, 0, 1);
    back.normalize(); const right = new THREE.Vector3(back.z, 0, -back.x), PITCH = 0.2;
    back.multiplyScalar(Math.cos(PITCH)).setY(Math.sin(PITCH)); const up = new THREE.Vector3().crossVectors(back, right);
    const aspect = innerWidth / innerHeight, tanV = Math.min(0.75, Math.max(0.38, 0.36 / aspect)), tanH = tanV * aspect, o = new THREE.Vector3();   // a tall screen gets a wider lens, so the targets need not be far off to fit across it
    let D = 45;   // never so close that a lone target loses its surroundings
    for (const { at, R } of stops) {
      o.copy(at).sub(mid); const near = o.dot(back), r = R * 1.3;   // `near`: how much closer to the camera than the middle
      D = Math.max(D, near + (Math.abs(o.dot(right)) + r) / (0.85 * tanH), near + (Math.abs(o.dot(up)) + r) / (0.7 * tanV));
    }
    const P = mid.clone().addScaledVector(back, D); P.y = Math.max(P.y, terrain.groundAt(P.x, P.z) + 3);
    cams.panTo(P, mid, THREE.MathUtils.radToDeg(2 * Math.atan(tanV)), dur);
  }
  function skipIntro(e) { e.stopPropagation(); e.preventDefault(); endIntro(); }
  function runIntro() {
    if (introOn || sharedShot) return;
    if (reduceMotion || new URLSearchParams(location.search).get('intro') === '0') { showBriefing(); return; }
    introOn = true; document.body.classList.add('intro'); $('settings').hidden = true; panel.closeAmmo?.();
    addEventListener('pointerdown', skipIntro, true);
    applyView('crew', true); cams.autoOrbit(true);   // 1: turning round the gun
    const at = (ms, fn) => introTimers.push(later(() => { if (introOn) fn(); }, ms));
    // 2: all the targets in one still picture, seen from the gun's side, with a yellow circle round each
    const stops = slots.filter((S) => S.targetSpec && (S.tankNow?.plates ?? S.platesNow)?.length).map((S) => ({ S, R: 0, at: new THREE.Vector3() }));
    if (!stops.length) { at(1500, endIntro); return; }
    const LEAD = 1800, PAN = 1800, HOLD = 3000, BACK = LEAD + PAN + HOLD;   // on the gun, over to the targets, on the targets
    const centre = (S, out) => {   // where the target is now, in the render frame
      const q = S.tankNow?.plates ?? S.platesNow, c = [0, 1, 2].map((k) => q.reduce((a, pl) => a + pl.c[k], 0) / q.length), r = toRender({ x: c[0], y: c[1], z: c[2] }, trunnion);
      return out.set(r.x + S.mover.position.x, r.y, r.z + S.mover.position.z);
    };
    for (const st of stops) {
      const q = st.S.tankNow?.plates ?? st.S.platesNow;
      const c = [0, 1, 2].map((k) => q.reduce((a, pl) => a + pl.c[k], 0) / q.length);
      st.R = q.reduce((m, pl) => Math.max(m, Math.hypot(pl.c[0] - c[0], pl.c[1] - c[1], pl.c[2] - c[2]) + 0.5 * Math.hypot(pl.width ?? 1, pl.height ?? 1)), 1.5);
    }
    let back = false;
    const step = () => {
      if (!introOn || back) return;
      if (!cams.panning) { for (const st of stops) centre(st.S, st.at); camera.updateMatrixWorld(); drawRings(stops); }   // once the camera is there, every frame: a moving target carries its circle with it
      introRaf = requestAnimationFrame(step);
    };
    at(LEAD, () => { for (const st of stops) centre(st.S, st.at); cams.autoOrbit(false); frameAll(stops, PAN); introRaf = requestAnimationFrame(step); });
    at(BACK, () => { back = true; rings.replaceChildren(); applyView('crew', false, PAN); });   // the pan back
    at(BACK + PAN + 50, endIntro);
  }
  return { runIntro, endIntro, showBriefing };
}
