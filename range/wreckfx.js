// Short-lived effects for a tank that is hit and wrecked: fireballs and flashes (additive sprites that swell and fade), a spray of
// glowing sparks that fall under gravity, and a shock ring that runs out over the ground. Cosmetic only; update(dt) says whether
// anything is still moving, so the engine keeps drawing exactly that long.
import * as THREE from 'three';
import { FX } from '../render/params.js';
import { sparkTexture } from './sparktex.js';
import { look } from './firelook.js';

/** @param {THREE.Group} group where the effects are added  @param {THREE.Texture} tex a flickerTexture for the fireballs  @param {THREE.Texture[]} billows billowTextures for the smoke */
export function createWreckFx(group, tex, billows) {
  const pops = [], NP = 28 * FX;
  for (let i = 0; i < NP; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, color: 0xffa040, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }); look(m, 'ball');
    const s = new THREE.Sprite(m); s.visible = false; group.add(s); pops.push({ s, on: false, age: 0, dur: 1, size: 1, grow: 1, rise: 0, y0: 0, hot: 0xffc060, cool: 0xd8501a });
  }
  /** A fireball or flash at p: `size` metres across at its largest, lasting `dur` s, drifting up by `rise` m. */
  function pop(p, size, dur, { rise = 0, hot = 0xffd070, cool = 0xd8501a, delay = 0 } = {}) {
    const q = pops.find((o) => !o.on) ?? pops[0];
    q.s.material.rotation = Math.random() * 6.283;
    q.on = true;
    q.age = -delay;
    q.dur = dur;
    q.size = size;
    q.rise = rise;
    q.hot = hot;
    q.cool = cool;
    q.s.position.copy(p);
    q.y0 = p.y;
    q.s.visible = false;
  }

  // smoke and dust: normal-blended puffs that grow, drift and thin out; they start dense and dark (or pale for dust) and fade
  const puffs = [], NPF = 44 * FX;
  for (let i = 0; i < NPF; i++) {
    const m = new THREE.SpriteMaterial({ map: billows[i % billows.length], color: 0x222222, transparent: true, depthWrite: true, alphaTest: 0.03,
      opacity: 0 })   /* depth written: the haze pass works from depth, and smoke must be hazed as far off as it is, not as the hills behind it */;
    look(m, 'smoke');
    const s = new THREE.Sprite(m);
    s.visible = false;
    group.add(s);
    puffs.push({ s, on: false, age: 0, dur: 1, size: 1, grow: 3, rise: 0, vx: 0, vz: 0, op: 0.8, c0: 0x111111, c1: 0x666666, spin: 0, p: new THREE.Vector3() });
  }
  /** A smoke or dust puff at p: starts `size` m across, grows to size*grow over `dur` s while rising `rise` m and drifting (vx, vz) m/s. */
  function puff(p, size, dur, { rise = 4, vx = 0, vz = 0, grow = 3.2, color = 0x141312, color2 = 0x6a6762, opacity = 0.8, delay = 0 } = {}) {
    const q = puffs.find((o) => !o.on) ?? puffs[0];
    q.on = true;
    q.age = -delay;
    q.dur = dur;
    q.size = size;
    q.grow = grow;
    q.rise = rise;
    q.vx = vx;
    q.vz = vz;
    q.op = opacity;
    q.c0 = color;
    q.c1 = color2;
    q.p.copy(p);
    q.spin = (Math.random() - 0.5) * 0.6;
    q.s.material.rotation = Math.random() * 6.283;
    q.s.visible = false;
  }

  const NS = 420 * FX, sp = { pos: new Float32Array(NS * 3), vel: new Float32Array(NS * 3), life: new Float32Array(NS), n: 0 };
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp.pos, 3));
  const sm = new THREE.PointsMaterial({ map: sparkTexture(), color: 0xffd0a0, size: 0.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    sizeAttenuation: true });
  const sparks = new THREE.Points(sg, sm); sparks.frustumCulled = false; sparks.visible = false; group.add(sparks);
  /** A spray of `n` glowing sparks from p, up to `speed` m/s, in a cone about `dir` (or all round when dir is null). */
  function spray(p, n, speed, dir = null, ground = 0) {
    n = Math.round(n * FX / 2);   // finer: 2.5 times as many sparks at the default setting
    for (let k = 0; k < n; k++) {
      const i = sp.n++ % NS, a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), v = speed * (0.35 + 0.65 * Math.random());
      let dx = r * Math.cos(a), dy = Math.abs(u) * 0.8 + 0.25, dz = r * Math.sin(a);
      if (dir) { dx = dir.x * 0.8 + dx * 0.5; dy = dir.y * 0.8 + dy * 0.5; dz = dir.z * 0.8 + dz * 0.5; }
      sp.pos[3 * i] = p.x; sp.pos[3 * i + 1] = p.y; sp.pos[3 * i + 2] = p.z; sp.vel[3 * i] = dx * v; sp.vel[3 * i + 1] = dy * v; sp.vel[3 * i + 2] = dz * v; sp.life[i] = 0.7 + Math.random() * 1.1;
    }
    sp.ground = ground; sparks.visible = true;
  }

  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), ringMat); ring.rotation.x = -Math.PI / 2; ring.visible = false; group.add(ring);
  let ringAge = -1, ringMax = 12;
  /** A shock ring that runs out over the ground from p to `radius` metres. */
  function shock(p, radius = 14) { ring.position.set(p.x, p.y + 0.06, p.z); ringAge = 0; ringMax = radius; ring.visible = true; }

  const c1 = new THREE.Color(), c2 = new THREE.Color();
  function update(dt) {
    let moving = false;
    for (const q of pops) {
      if (!q.on) continue;
      q.age += dt; if (q.age < 0) { moving = true; continue; }
      const k = q.age / q.dur; if (k >= 1) { q.on = false; q.s.visible = false; q.s.material.opacity = 0; continue; }
      moving = true; q.s.visible = true;
      q.s.scale.setScalar(q.size * (0.25 + 0.75 * Math.sqrt(k))); q.s.position.y = q.y0 + q.rise * k;
      q.s.material.opacity = Math.min(1, 1.6 * (1 - k)); q.s.material.userData.look.uAge.value = k; q.s.material.color.copy(c1.set(q.hot).lerp(c2.set(q.cool), Math.min(1, k * 1.6)));
    }
    for (const q of puffs) {
      if (!q.on) continue;
      q.age += dt; if (q.age < 0) { moving = true; continue; }
      const k = q.age / q.dur; if (k >= 1) { q.on = false; q.s.visible = false; q.s.material.opacity = 0; continue; }
      moving = true; q.s.visible = true; const e = 1 - Math.pow(1 - k, 2);   // quick at first, slowing as it spreads
      q.s.position.set(q.p.x + q.vx * q.age, q.p.y + q.rise * e, q.p.z + q.vz * q.age);
      q.s.scale.setScalar(q.size * (1 + (q.grow - 1) * e)); q.s.material.rotation += q.spin * dt;
      q.s.material.opacity = q.op * Math.min(1, k * 8) * Math.pow(1 - k, 1.4);
      q.s.material.userData.look.uGlow.value = (q.c0 & 255) < 0x30 ? 0.5 * Math.exp(-q.age * 5) : 0;
      q.s.material.color.copy(c1.set(q.c0).lerp(c2.set(q.c1), Math.min(1, k * 1.8)));
    }
    if (sparks.visible) {
      let live = 0;
      for (let i = 0; i < NS; i++) {
        if (sp.life[i] <= 0) { sp.pos[3 * i + 1] = -1000; continue; }
        sp.life[i] -= dt; sp.vel[3 * i + 1] -= 9.81 * dt;
        sp.pos[3 * i] += sp.vel[3 * i] * dt; sp.pos[3 * i + 1] += sp.vel[3 * i + 1] * dt; sp.pos[3 * i + 2] += sp.vel[3 * i + 2] * dt;
        if (sp.pos[3 * i + 1] < (sp.ground ?? 0) + 0.02) { sp.pos[3 * i + 1] = (sp.ground ?? 0) + 0.02; sp.vel[3 * i + 1] *= -0.3; sp.vel[3 * i] *= 0.6; sp.vel[3 * i + 2] *= 0.6; }
        live++;
      }
      sg.attributes.position.needsUpdate = true; if (live) moving = true; else sparks.visible = false;
    }
    if (ringAge >= 0) {
      ringAge += dt; const k = ringAge / 0.7;
      if (k >= 1) { ringAge = -1; ring.visible = false; } else { ring.scale.setScalar(1 + ringMax * Math.sqrt(k)); ringMat.opacity = 0.22 * (1 - k) * (1 - k); moving = true; }
    }
    return moving;
  }
  function clear() {
    for (const q of pops) { q.on = false; q.s.visible = false; q.s.material.opacity = 0; }
    for (const q of puffs) { q.on = false; q.s.visible = false; q.s.material.opacity = 0; }
    sp.life.fill(0); sparks.visible = false; ringAge = -1; ring.visible = false;
  }
  function dispose() {
    clear();
    for (const q of pops) { group.remove(q.s); q.s.material.dispose(); }
    for (const q of puffs) { group.remove(q.s); q.s.material.dispose(); }
    group.remove(sparks);
    sg.dispose();
    sm.dispose();
    group.remove(ring);
    ring.geometry.dispose();
    ringMat.dispose();
  }
  return { pop, puff, spray, shock, update, clear, dispose };
}
