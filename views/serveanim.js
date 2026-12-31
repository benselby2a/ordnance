// What moves as the gun is served and fired: the breech block, the round going in and out, the spent cases thrown out and the recoil.
// app.js steps it once a frame and asks whether anything is still moving, so the page can stop drawing when nothing is.
import * as THREE from 'three';
import { flyCase, poseAt, duration } from '../range/casephys.js';
import { now, later, cancel } from '../ui/clock.js';

const ease = (k) => k * k * (3 - 2 * k);

/** `d.slowK()` is the speed of the moment (below 1 in a slow-motion replay); `d.done()` redraws the panel once the round or case is at rest. */
export function createServeAnim(d) {
  const { scene, gun, groundAt, normalRecoil } = d;
  const anims = [];
  let breechK = 0, cartBusy = 0, waits = [];
  const wait = (fn, ms) => { waits.push(later(fn, ms)); if (waits.length > 8) waits.shift(); };
  const tween = (dur, fn, done) => { anims.push({ t0: now(), dur, fn, done }); d.engine.kick(); };
  function setBreech(k) { breechK = k; gun.setBreech(k); }
  function moveBreech(to, dur) { const from = breechK; tween(dur * 1000, (k) => setBreech(from + (to - from) * ease(k))); }

  // spent cases thrown out of the breech are flown with real physics (range/casephys.js): gravity, a dead bounce on sand, friction, rolling, and
  // contact with the cases already on the ground, so they land, roll, nest and pile up where they fall, and stay
  const caseGeo = new THREE.CylinderGeometry(0.031, 0.026, 0.3, 14).rotateX(Math.PI / 2), caseMat = new THREE.MeshStandardMaterial({ color: 0x9e7330, roughness: 0.4, metalness: 0.85 });
  const cases = new THREE.Group(); scene.add(cases);
  const caseRest = [];
  let caseN = 0;
  function throwCase() {
    const p = gun.casePose(), n = caseN++, j = (k) => Math.sin(n * 12.9898 + k * 78.233) * 0.5;   // a repeatable scatter from case to case
    const vel = new THREE.Vector3().addScaledVector(p.back, 2.3 + j(1) * 0.5).addScaledVector(p.left, 0.75 + j(2) * 0.5); vel.y += 0.35 + j(3) * 0.3;
    const spin = new THREE.Vector3(7 + j(4) * 6, j(5) * 6, 2 + j(6) * 4);
    const flight = flyCase({ pos: p.pos, quat: p.quat, vel, spin }, groundAt, caseRest); caseRest.push(flight.rest);
    const m = new THREE.Mesh(caseGeo, caseMat); m.castShadow = true; cases.add(m); poseAt(flight, 0, m.position, m.quaternion);
    const place = (t) => { poseAt(flight, t, m.position, m.quaternion); d.engine.invalidate(); };
    tween(duration(flight) * 1000 / d.slowK(), (k) => place(k * duration(flight)), () => place(duration(flight)));
  }
  function ejectCase(delay) {
    cartBusy++;
    wait(() => tween(120 / d.slowK(), (k) => { gun.animateCartridge('eject', k, { live: false }); d.engine.invalidate(); }, () => { throwCase(); cartBusy--; d.done(); }), delay);
  }
  /** Move the round or case (`kind`: load, ram, unload) over `dur` seconds, after `delay` ms. */
  function cartridge(kind, dur, opts, delay = 0) {
    cartBusy++; gun.animateCartridge(kind, 0, opts);
    const go = () => tween(Math.max(80, dur * 1000) / d.slowK(), (k) => { gun.animateCartridge(kind, k, opts); d.engine.invalidate(); }, () => { cartBusy--; d.done(); });
    if (delay) wait(go, delay); else go();
  }
  /** Recoil plays back the physics history `{t, x}` (core/recoil.js): the gun goes out, is caught by the buffer, and runs out. */
  function recoil({ t: T, x: X }) {
    anims.push({ t0: now(), dur: Math.max(60, 1000 * T[T.length - 1]) / d.slowK(), fn(k) {
      const t = k * T[T.length - 1]; let i = 1; while (i < T.length - 1 && T[i] < t) i++;
      const f = (t - T[i - 1]) / ((T[i] - T[i - 1]) || 1), x = X[i - 1] + f * (X[i] - X[i - 1]);
      gun.setRecoil(Math.min(1.2, x / normalRecoil)); d.engine.invalidate();
    }, done() { gun.setRecoil(0); } });
  }
  /** Carry every movement on to the time `t` (ms, the game's clock). */
  function step(t) {
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i], k = Math.min(1, (t - a.t0) / a.dur);
      a.fn(k);
      if (k >= 1) { anims.splice(i, 1); a.done?.(); }
    }
  }

  /** The gun at rest as it starts a scenario: nothing moving, the breech closed, the ground clear of spent cases. */
  function reset() {
    waits.forEach(cancel); waits = []; anims.length = 0; cartBusy = 0; caseRest.length = 0; cases.clear();
    gun.setRecoil(0); setBreech(0); gun.setCartridge(null, false);
  }

  return { cases, reset, setBreech, moveBreech, ejectCase, cartridge, recoil, step,
    /** True while the round or case is being animated: the panel's refresh then leaves the cartridge alone. */
    get cartridgeBusy() { return cartBusy > 0; },
    get running() { return anims.length > 0; } };
}
