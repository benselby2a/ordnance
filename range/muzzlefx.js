// Muzzle effects (task 3.A): the flash, a puff of smoke, blast dust on the ground ahead and a camera shake.
// Cosmetic only: nothing here feeds the sim. Draw-only-when-needed: update() returns true while anything moves.
// Particles are sprites with a computed soft round texture (no image files). A tiny local generator
// (seeded by the shot count) keeps every shot looking the same on every run.
import * as THREE from 'three';
import { sabotPetals } from './shell3d.js';
import { sparkTexture } from './sparktex.js';
import { FX, FXTEX } from '../render/params.js';

const SMOKE_N = 26 * FX, DUST_N = 22 * FX, DENS = FX > 1 ? 1 / Math.sqrt(FX) * 1.15 : 1,   // more, smaller, thinner puffs: the same cloud, but finer
   FLASH_S = 0.09, SMOKE_S = 5.5, DUST_S = 2.6, SHAKE_S = 0.45;

function softTexture() {
  const N = 48 * FXTEX, px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2, a = Math.max(0, 1 - d), i = 4 * (y * N + x);
    px[i] = px[i + 1] = px[i + 2] = 255; px[i + 3] = Math.round(255 * a * a * (3 - 2 * a));
  }
  const t = new THREE.DataTexture(px, N, N); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** A puff of smoke: several overlapping soft blobs, lit from the upper left, so it reads as a billowing cloud and not a round smudge. */
function puffTexture(seed) {
  if (typeof document === 'undefined') return null;
  const K = FXTEX, N = 96 * K, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  let a = seed; const rnd = () => (a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 22 * K; i++) {
    const r = (10 + rnd() * 20) * K * (K > 1 ? 0.75 : 1), ang = rnd() * 6.283, d = rnd() * 22 * K, x = N / 2 + Math.cos(ang) * d, y = N / 2 + Math.sin(ang) * d;
    const lit = 0.5 + 0.5 * (-(Math.cos(ang)) * 0.6 - Math.sin(ang) * 0.8), v = Math.round(150 + 105 * lit);
    const gr = g.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r); gr.addColorStop(0, `rgba(${v},${v},${v},0.55)`); gr.addColorStop(1, `rgba(${v - 40},${v - 40},${v - 40},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // soft round fade so the edge never shows
  g.globalCompositeOperation = 'destination-in'; const m = g.createRadialGradient(N / 2, N / 2, N * 0.2, N / 2, N / 2, N / 2); m.addColorStop(0, '#fff'); m.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = m; g.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function ringTexture() {
  if (typeof document === 'undefined') return null;
  const N = 128 * FXTEX, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const gr = g.createRadialGradient(N / 2, N / 2, N * 0.30, N / 2, N / 2, N / 2); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.8)'); gr.addColorStop(0.85, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, N, N); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * @param {THREE.Scene} scene @param {(x:number,z:number)=>number} groundAt
 * @param {{shakeScale?:number}} [opts]
 */
export function createMuzzleFx(scene, groundAt, { shakeScale = 1 } = {}) {
  const group = new THREE.Group(); scene.add(group);
  const own = [], tex = softTexture(); own.push(tex);
  const puffs = [puffTexture(3), puffTexture(8), puffTexture(21)].filter(Boolean); own.push(...puffs);
  let pi = 0;
  const sprite = (color, additive, puff) => {
    const m = new THREE.SpriteMaterial({ map: puff && puffs.length ? puffs[pi++ % puffs.length] : tex, rotation: puff ? pi * 1.7 : 0, color, transparent: true, depthWrite: true, alphaTest: 0.03, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !additive, opacity: 0 });
    own.push(m); const s = new THREE.Sprite(m); s.visible = false; group.add(s); return s;
  };
  const flash = sprite(0xffd890, true), flash2 = sprite(0xff9a40, true);
  // the flame: a small, intense jet licking out of the muzzle along the line of fire, white-hot at the mouth and orange further out, for a tenth of a second
  const JET = [[0.12, 0xfff6dc, 0.2], [0.32, 0xffe6b0, 0.26], [0.55, 0xffc070, 0.3], [0.8, 0xffa818, 0.3], [1.1, 0xff7a10, 0.26], [1.45, 0xf05a0a, 0.2], [1.85, 0xd0420a, 0.14]].map(([off, c, size], i) => { const sp = sprite(c, i < 3); sp.material.toneMapped = false; return { off, size, s: sp }; });   // the outer orange is ordinary blending, so it also shows against a pale sky
  const JET_S = 0.13;
  const smoke = Array.from({ length: SMOKE_N }, () => sprite(0xb9b4a8, false, true));
  const dust = Array.from({ length: DUST_N }, () => sprite(0xcbb898, false, true));
  const light = new THREE.PointLight(0xffb060, 0, 9, 2); group.add(light);
  const rtex = ringTexture(); if (rtex) own.push(rtex);
  const shockM = new THREE.SpriteMaterial({ map: rtex, color: 0xffe6c0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); own.push(shockM);
  const shock = new THREE.Sprite(shockM); shock.visible = false; group.add(shock);   // the muzzle blast wave seen as a bright ring
  const gringM = new THREE.MeshBasicMaterial({ map: rtex, color: 0xc9b08a, transparent: true, depthWrite: false, opacity: 0 }); own.push(gringM);
  const gring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), gringM); gring.rotation.x = -Math.PI / 2; gring.visible = false; group.add(gring); own.push(gring.geometry);   // the same wave sweeping dust across the ground
  const sv = smoke.map(() => new THREE.Vector3()), dv = dust.map(() => new THREE.Vector3());

  // Sabot petals (APDS only, visual): three dark scraps thrown off the shot just past the muzzle that fall and tumble.
  const petals = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.14), new THREE.MeshStandardMaterial({ color: 0x6a6d70, metalness: 0.8, roughness: 0.35 })); own.push(m.geometry, m.material); m.visible = false; group.add(m); return m; });
  const pv = petals.map(() => new THREE.Vector3()), landed = petals.map(() => false);   // a petal that lands stays where it fell, until the next shot

  // Smoke curling out of the breech when it is opened on a fired case: a few wisps that drift back and rise.
  const WISPS = 20 * FX, wisps = Array.from({ length: WISPS }, () => sprite(0xd6d2c6, false, true)), wv = wisps.map(() => new THREE.Vector3());
  let wAge = -1, wAmt = 1; const WISP_S = 5;

  // sparks: hot specks thrown from the muzzle with the shot, which fly on along the line of fire, fall and fade
  const NSP = 60 * FX, spPos = new Float32Array(NSP * 3), spVel = new Float32Array(NSP * 3), spLife = new Float32Array(NSP);
  const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3)); own.push(spGeo);
  const spMat = new THREE.PointsMaterial({ map: sparkTexture(), color: 0xffd8a8, size: 0.1, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); own.push(spMat);
  const sparks = new THREE.Points(spGeo, spMat); sparks.frustumCulled = false; sparks.visible = false; group.add(sparks);
  let emph = 1;

  let age = -1, shot = 0, base = 1, windX = 0, windZ = 0;
  const shake = { x: 0, y: 0, rot: 0 };
  const rng = (n) => { const x = (Math.imul(n | 0, 1103515245) + 12345 + Math.imul(shot, 2654435761)) >>> 0; return ((x ^ (x >>> 15)) % 10000) / 10000; };

  /** Fire at the muzzle position `p` along unit direction `d` (render frame). `big`: a stronger blast. */
  function fire(p, d, { power = 1, wind = null, sabot = false, smoke: smokeK = 1, sight = null, replay = false } = {}) {
    emph = smokeK;   // a replay asks for thicker, longer-lived smoke from the muzzle
    for (let i = 0; i < NSP; i++) {   // sparks: a forward cone with the shot, a few thrown out sideways
      const a = rng(i + 700) * 6.283, sp = rng(i + 720), side = i % 5 === 0, v = side ? 3 + sp * 9 : 12 + sp * 40, cone = side ? 1.1 : 0.18 + 0.35 * rng(i + 740);
      const o = rng(i + 760) * 0.35;
      spPos[3 * i] = p.x + d.x * o; spPos[3 * i + 1] = p.y + d.y * o; spPos[3 * i + 2] = p.z + d.z * o;
      spVel[3 * i] = d.x * v + Math.cos(a) * cone * v * 0.6; spVel[3 * i + 1] = d.y * v + Math.sin(a) * cone * v * 0.6 + 0.5; spVel[3 * i + 2] = d.z * v + Math.sin(a * 1.7) * cone * v * 0.6;
      spLife[i] = 0.35 + rng(i + 780) * 0.9;
    }
    sparks.visible = true; spGeo.attributes.position.needsUpdate = true;
    petals.forEach((m, i) => {
      m.visible = sabot && !replay; landed[i] = false; m.rotation.set(0, 0, 0); m.scale.setScalar(replay ? 3.5 : 1);   /* the replay shows the petals falling away, so they are drawn large */
      if (!sabot || replay) return;   /* in a replay the petals peel off the dart itself (see release) */
      const a = i * 2.0944 + 0.4;
      m.position.copy(p).addScaledVector(d, 1.5);
      pv[i].copy(d).multiplyScalar((60 + rng(i + 400) * 30) * (replay ? 0.45 : 1)).add(new THREE.Vector3(Math.cos(a) * 14, Math.sin(a) * 14 + 4, Math.sin(a) * 7));
    });
    shock.position.copy(p).addScaledVector(d, 0.6); { const gx0 = p.x + d.x * 2, gz0 = p.z + d.z * 2; gring.position.set(gx0, groundAt(gx0, gz0) + 0.05, gz0); }
    age = 0; shot++; base = power;  windX = wind ? wind.x : 0; windZ = wind ? wind.z : 0;   // m/s the air moves: it carries the smoke
    flash.position.copy(p).addScaledVector(d, 0.35); flash2.position.copy(p).addScaledVector(d, 0.9);
    for (const j of JET) j.s.position.copy(p).addScaledVector(d, j.off);
    if (sight) {   // through the sight the telescope sits to the side of the barrel, so the real flame would be out of the picture: it is drawn on the sight's own line of view
      const pull = (o) => { const t = o.position.clone().sub(sight.pos).dot(sight.dir), q = sight.pos.clone().addScaledVector(sight.dir, t); o.position.lerp(q, 0.8); };
      for (const j of JET) pull(j.s); pull(flash); pull(flash2);
    }
    light.position.copy(p).addScaledVector(d, 0.6);
    smoke.forEach((s, i) => {
      s.position.copy(p).addScaledVector(d, 0.2 + rng(i) * 0.5);
      sv[i].copy(d).multiplyScalar(2.5 + rng(i + 40) * 5).add(new THREE.Vector3((rng(i + 80) - 0.5) * 1.6, 0.5 + rng(i + 120) * 1.0, (rng(i + 160) - 0.5) * 1.6));
      s.visible = true;
    });
    // blast dust: kicked up on the ground a few metres ahead, spreading outward
    const gx = p.x + d.x * 4, gz = p.z + d.z * 4, g = groundAt(gx, gz);
    dust.forEach((s, i) => {
      const a = (i * 2.399963) % (Math.PI * 2), r = 0.4 + rng(i + 200) * 1.6;
      s.position.set(gx + Math.cos(a) * r, g + 0.15, gz + Math.sin(a) * r);
      dv[i].set(Math.cos(a) * (1.5 + rng(i + 240) * 2.5), 0.4 + rng(i + 280) * 0.9, Math.sin(a) * (1.5 + rng(i + 240) * 2.5));
      s.visible = true;
    });
  }

  /** Smoke from the open breech at `p`, drifting along unit direction `back` (away from the muzzle). */
  function breechSmoke(p, back, { amount = 1 } = {}) {
    wAge = 0; wAmt = amount; shot++;
    wisps.forEach((s, i) => {
      s.position.copy(p).addScaledVector(back, 0.3).add(new THREE.Vector3(0, 0.12, 0)).add(new THREE.Vector3((rng(i + 500) - 0.5) * 0.25, (rng(i + 520) - 0.5) * 0.12, (rng(i + 540) - 0.5) * 0.12));
      wv[i].copy(back).multiplyScalar(0.25 + rng(i + 560) * 0.5).add(new THREE.Vector3((rng(i + 580) - 0.5) * 0.3, 0.35 + rng(i + 600) * 0.4, (rng(i + 620) - 0.5) * 0.3));
      s.visible = true;
    });
  }
  function updateWisps(dtMs) {
    if (wAge < 0) return false;
    const dt = Math.min(0.05, dtMs / 1000); wAge += dt;
    const k = wAge / WISP_S;
    wisps.forEach((s, i) => {
      s.position.x += windX * dt * 0.3; s.position.z += windZ * dt * 0.3;
      s.position.addScaledVector(wv[i], dt); wv[i].multiplyScalar(Math.max(0, 1 - 0.8 * dt)); wv[i].y += 0.12 * dt;
      s.scale.setScalar((0.35 + 1.2 * k * (0.7 + rng(i + 640))) * DENS);
      s.material.opacity = Math.max(0, 0.4 * DENS * wAmt * (1 - k) * Math.min(1, wAge * 5));
      s.visible = k < 1;
    });
    if (k >= 1) { wAge = -1; wisps.forEach((s) => { s.visible = false; }); return false; }
    return true;
  }

  /** Advance by dtMs. True while anything is still moving. */
  function update(dtMs) {
    const w = updateWisps(dtMs);
    if (age < 0) return w;
    const dt = Math.min(0.05, dtMs / 1000); age += dt;
    if (sparks.visible) {
      let live = 0;
      for (let i = 0; i < NSP; i++) {
        if (spLife[i] <= 0) { spPos[3 * i + 1] = -1000; continue; }
        spLife[i] -= dt; spVel[3 * i + 1] -= 9.81 * dt; spVel[3 * i] *= 1 - 1.2 * dt; spVel[3 * i + 2] *= 1 - 1.2 * dt;
        spPos[3 * i] += spVel[3 * i] * dt; spPos[3 * i + 1] += spVel[3 * i + 1] * dt; spPos[3 * i + 2] += spVel[3 * i + 2] * dt;
        const gy = groundAt(spPos[3 * i], spPos[3 * i + 2]); if (spPos[3 * i + 1] < gy) { spPos[3 * i + 1] = gy + 0.01; spVel[3 * i + 1] *= -0.25; spVel[3 * i] *= 0.5; spVel[3 * i + 2] *= 0.5; }
        live++;
      }
      spGeo.attributes.position.needsUpdate = true; if (!live) sparks.visible = false;
    }
    const fk = age / FLASH_S;
    for (const [s, sz] of [[flash, 0.9], [flash2, 0.5]]) { s.visible = fk < 1; s.material.opacity = Math.max(0, 1 - fk); s.scale.setScalar(sz * base * (0.6 + fk)); }
    { const jk = age / JET_S; for (const [i, j] of JET.entries()) { j.s.visible = jk < 1; const fl = 0.75 + 0.25 * Math.sin(age * 140 + i * 2.3); j.s.material.opacity = Math.min(1, Math.max(0, (1 - jk * jk) * fl * 1.3)); j.s.scale.setScalar(j.size * base * (0.8 + 0.5 * jk) * (1 + 0.5 * (JET.length - i) / JET.length)); } }
    light.intensity = fk < 1 ? 8 * base * (1 - fk) : 0;
    { const sk2 = age / 0.22; shock.visible = sk2 < 1; shock.material.opacity = 0.5 * (1 - sk2) * base; shock.scale.setScalar((0.5 + 7 * Math.sqrt(sk2)) * base);
      const gk = age / 0.7; gring.visible = gk < 1; gringM.opacity = 0.3 * (1 - gk) * (1 - gk) * base; gring.scale.setScalar((2 + 24 * Math.sqrt(gk)) * base); }
    petals.forEach((m, i) => { if (!m.visible || landed[i]) return; pv[i].multiplyScalar(Math.max(0, 1 - 0.5 * dt)); pv[i].y -= 9.81 * dt; m.position.addScaledVector(pv[i], dt); m.rotation.x += 9 * dt; m.rotation.y += 6 * dt; { const gy = groundAt(m.position.x, m.position.z); if (m.position.y < gy + 0.012) { m.position.y = gy + 0.012; pv[i].set(0, 0, 0); m.rotation.x = Math.PI / 2 * Math.round(m.rotation.x / (Math.PI / 2)); m.rotation.y = Math.PI / 2 * Math.round(m.rotation.y / (Math.PI / 2)); landed[i] = true; } } });
    const sk = age / SMOKE_S;
    smoke.forEach((s, i) => {
      s.position.x += windX * dt * Math.min(1, age); s.position.z += windZ * dt * Math.min(1, age);   // a head wind blows it back over the crew
      s.position.addScaledVector(sv[i], dt); sv[i].multiplyScalar(Math.max(0, 1 - 1.6 * dt)); sv[i].y += 0.25 * dt;
      s.scale.setScalar((0.7 + 2.4 * sk * (0.6 + rng(i + 300))) * base * (1 + 0.45 * (emph - 1)) * DENS);
      s.material.opacity = Math.max(0, Math.min(0.85, 0.45 * emph * DENS) * (1 - sk) * Math.min(1, age * 6));
      s.material.color.setRGB(0.72 + 0.28 * Math.exp(-age * 5), 0.70 + 0.2 * Math.exp(-age * 5), 0.66 + 0.05 * Math.exp(-age * 5));   // sun-warmed and bright at first, then grey
      s.visible = sk < 1;
    });
    const dk = age / DUST_S;
    dust.forEach((s, i) => {
      s.position.x += windX * dt * 0.4; s.position.z += windZ * dt * 0.4;
      s.position.addScaledVector(dv[i], dt); dv[i].multiplyScalar(Math.max(0, 1 - 1.8 * dt)); dv[i].y -= 0.5 * dt;
      s.scale.setScalar((0.4 + 1.1 * dk) * base * DENS);
      s.material.opacity = Math.max(0, 0.14 * DENS * (1 - dk) * Math.min(1, age * 8));
      s.visible = dk < 1;
    });
    const sh = Math.max(0, 1 - age / SHAKE_S), env = sh * sh * shakeScale * base;
    shake.x = Math.sin(age * 71 + shot) * 0.012 * env; shake.y = Math.sin(age * 53 + 2 * shot) * 0.01 * env; shake.rot = Math.sin(age * 63 + 3 * shot) * 0.006 * env;
    if (age >= SMOKE_S) { age = -1; shake.x = shake.y = shake.rot = 0; group.children.forEach((c) => { if ((c.isSprite && !wisps.includes(c)) || c === gring) c.visible = false; }); light.intensity = 0; return wAge >= 0; }
    return true;
  }

  /** A replay of an APDS shot: the petals have peeled off the dart at the muzzle and are let go here, in the shape and place they had, to fall and tumble. */
  let petalGeos = null;
  function release(list) {
    petalGeos ??= sabotPetals().map((q) => { own.push(q.geometry); return q.geometry; });
    list.forEach((it, i) => {
      const m = petals[i]; if (!m) return;
      m.geometry = petalGeos[i]; m.material.side = THREE.DoubleSide;
      m.position.copy(it.pos); m.quaternion.copy(it.quat); m.scale.setScalar(it.scale); m.visible = true; landed[i] = false; pv[i].copy(it.vel);
    });
  }
  /** Everything gone at once: the flash, the smoke round the barrel, the breech wisps, sparks and flying petals, and the light. For a replay that must start from a clean gun. */
  function clear() { age = -1; wAge = -1; shake.x = shake.y = shake.rot = 0; group.children.forEach((c) => { if (c !== light) c.visible = false; }); light.intensity = 0; }
  return { group, jet: JET.map((j) => j.s), fire, release, clear, breechSmoke, update, shake, get active() { return age >= 0; }, dispose() { scene.remove(group); own.forEach((o) => o.dispose()); } };
}
