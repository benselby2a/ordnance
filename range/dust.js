// Weather: blown sand. Fine grains and low drifting veils of dust that travel with the wind (the same wind as the settings, so the
// smoke from the muzzle and the sand agree), gusting. Cosmetic only (Math.sin and random are fine outside core/). While it is on the
// scene always moves, so the engine draws every frame: it can be switched off in the settings, and it is off on the low quality tier.
import * as THREE from 'three';
import { smokeTexture } from './firetex.js';

/** The way the air moves in the render frame, m/s, from the wind in mph and the bearing it blows from (as the muzzle smoke uses it). */
export function windVector(mph, deg) { const w = mph * 0.44704, a = deg * Math.PI / 180; return { x: w * Math.sin(a), z: -w * Math.cos(a) }; }

/** Strength 0.35 (a breath of wind) to 1.25 (a gale), from the wind speed in mph. */
export const strength = (mph) => Math.min(1.25, 0.35 + mph / 16);

/** Move grains by wind*gust for dt, wrapping inside a box of half-size R round (cx, cz). Pure: positions in a Float32Array (x, y, z), speed factors in k. Returns the indices wrapped. */
export function stepGrains(pos, k, dt, wind, gust, cx, cz, R) {
  const wrapped = [];
  for (let i = 0; i < k.length; i++) {
    pos[3 * i] += wind.x * gust * k[i] * dt; pos[3 * i + 2] += wind.z * gust * k[i] * dt;
    let w = false;
    for (const [o, c] of [[0, cx], [2, cz]]) { const d = pos[3 * i + o] - c; if (d > R || d < -R) { pos[3 * i + o] = c + (((d + R) % (2 * R)) + 2 * R) % (2 * R) - R; w = true; } }
    if (w) wrapped.push(i);
  }
  return wrapped;
}

export function createDust(scene, { groundAt, count = 1000, veils = 26, R = 45 } = {}) {
  const group = new THREE.Group(), own = [];
  const pos = new Float32Array(count * 3), k = new Float32Array(count), h0 = new Float32Array(count);
  const place = (i, cx, cz) => {
    pos[3 * i] = cx + (Math.random() * 2 - 1) * R;
    pos[3 * i + 2] = cz + (Math.random() * 2 - 1) * R;
    h0[i] = Math.random() < 0.7 ? 0.05 + Math.random() * 1.2 : 1 + Math.random() * 6;
    pos[3 * i + 1] = groundAt(pos[3 * i], pos[3 * i + 2]) + h0[i];
  };
  for (let i = 0; i < count; i++) { place(i, 0, 0); k[i] = 0.55 + Math.random() * 0.9; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); own.push(geo);
  const px = new Uint8Array(16 * 16 * 4);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot((x + 0.5) / 16 - 0.5, (y + 0.5) / 16 - 0.5) * 2, a = Math.max(0, 1 - d), i = 4 * (y * 16 + x);
    px[i] = px[i + 1] = px[i + 2] = 255;
    px[i + 3] = Math.round(255 * a * a);
  }
  const dot = new THREE.DataTexture(px, 16, 16); dot.minFilter = dot.magFilter = THREE.LinearFilter; dot.needsUpdate = true; own.push(dot);
  const mat = new THREE.PointsMaterial({ map: dot, color: 0xe0c698, size: 0.11, sizeAttenuation: true, transparent: true, opacity: 0.5, depthWrite: false }); own.push(mat);
  mat.onBeforeCompile = (sh) => {   // a grain close to the eye would be a big pale disc washing out the ground (a flickering, texture-less patch): they fade out inside a few metres
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vNear;').replace('#include <project_vertex>',
      '#include <project_vertex>\nvNear = smoothstep(3.0, 9.0, length(mvPosition.xyz));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNear;').replace('#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.a *= vNear;');
  };
  mat.customProgramCacheKey = () => 'ord-dust-fade';
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; group.add(pts);
  // low veils: big faint puffs of dust sliding along the ground
  const smokeTex = smokeTexture(31); own.push(smokeTex);
  const vs = Array.from({ length: 0 * veils }, (_, i) => {
    const m = new THREE.SpriteMaterial({ map: smokeTex, color: 0xd9bf92, transparent: true, depthWrite: false, opacity: 0 });
    own.push(m);
    const s = new THREE.Sprite(m);
    group.add(s);
    const wisp = i >= 12;   /* the first dozen are broad low veils; the rest are thin wispy streaks at all heights, drifting slower and swaying */
    if (wisp) m.color.setHex(0xf3e8d0);
    if (wisp) m.rotation = (Math.random() - 0.5) * 0.5;
    return { s, wisp, asp: wisp ? 0.12 + Math.random() * 0.2 : 0.45, k: wisp ? 0.35 + Math.random() * 0.5 : 0.7 + Math.random() * 0.6, size: wisp ? 5 + Math.random() * 11 : 7 + Math.random() * 9,
      h: wisp ? 0.3 + Math.random() * Math.random() * 6 : 0.6 + Math.random() * 1.6, ph: Math.random() * 6 };
  });
  const vp = vs.map((v) => { const sp = v.wisp ? R * 0.8 : R * 1.4; return new THREE.Vector3((Math.random() * 2 - 1) * sp, 0, (Math.random() * 2 - 1) * sp); });
  scene.add(group);
  let t = 0;
  return {
    group,
    /** dt seconds; cam: camera position; wind {x, z} m/s; str 0.35..1.25. Always returns true: it is always moving. */
    update(dt, cam, wind, str = 0.6) {
      t += dt; const gust = 0.75 + 0.35 * Math.sin(t * 0.6) + 0.25 * Math.sin(t * 1.7 + 1.3);
      const wrapped = stepGrains(pos, k, dt, { x: wind.x + 0.6, z: wind.z + 0.2 }, Math.max(0.2, gust) * (0.8 + str), cam.x, cam.z, R);
      for (const i of wrapped) { pos[3 * i + 1] = groundAt(pos[3 * i], pos[3 * i + 2]) + h0[i]; }
      for (let i = 0; i < count; i++) {
        const g = groundAt(pos[3 * i], pos[3 * i + 2]) + h0[i] + 0.04 * Math.sin(t * 4 + i);
        pos[3 * i + 1] += (g - pos[3 * i + 1]) * Math.min(1, dt * 4);
        pos[3 * i] += Math.sin(t * 2.3 + i * 1.7) * 0.25 * dt;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = 0.3 + 0.3 * Math.min(1, str);
      mat.size = 0.045 + 0.03 * str;   /* fine grains: bigger ones overlapped into a pale veil that washed the ground texture out */
      vs.forEach((v, i) => {
        const p = vp[i]; p.x += (wind.x + 0.8) * Math.max(0.2, gust) * v.k * dt * (0.8 + str); p.z += (wind.z + 0.3) * Math.max(0.2, gust) * v.k * dt * (0.8 + str);
        const R2 = R * 1.5; for (const o of ['x', 'z']) { const c = cam[o], d = p[o] - c; if (d > R2 || d < -R2) p[o] = c + (((d + R2) % (2 * R2)) + 2 * R2) % (2 * R2) - R2; }
        v.s.position.set(p.x + (v.wisp ? 0.8 * Math.sin(t * 0.4 + v.ph) : 0), groundAt(p.x, p.z) + v.h + (v.wisp ? 0.35 * Math.sin(t * 0.7 + v.ph * 2) : 0), p.z);
        v.s.scale.set(v.size * (1 + 0.1 * Math.sin(t * 0.5 + v.ph)), v.size * v.asp * (1 + (v.wisp ? 0.35 * Math.sin(t * 0.6 + v.ph) : 0)), 1);
        if (v.wisp) v.s.material.rotation += 0.02 * Math.sin(t * 0.3 + v.ph) * dt;
        const edge = 1 - Math.min(1, Math.hypot(p.x - cam.x, p.z - cam.z) / (R * 1.5));   // fades in and out at the edge of the box
        v.s.material.opacity = (v.wisp ? 0.32 * (0.6 + 0.4 * Math.sin(t * 0.35 + v.ph)) * (0.55 + 0.45 * Math.min(1, str)) : 0.3 * str) * Math.min(1,
          edge * 3);   /* the wisps thicken and thin as they drift */
      });
      return true;
    },
    setVisible(on) { group.visible = on; },
    dispose() { scene.remove(group); own.forEach((o) => o.dispose()); },
  };
}
