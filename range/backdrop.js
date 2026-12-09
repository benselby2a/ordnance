// The far horizon: ringed mesas, buttes and jagged ranges in banded red and ochre rock, 6 to 12 km out, so the range has a skyline
// of its own. Pure decoration (the haze pass fades it with distance); placed from a seed, no image files.
import * as THREE from 'three';
import { makeLitMaterial } from '../render/materials.js';
import { mulberry32 } from '../render/params.js';

const STRATA = [[0.62, 0.36, 0.24], [0.74, 0.46, 0.28], [0.55, 0.30, 0.22], [0.80, 0.58, 0.36], [0.66, 0.38, 0.26], [0.86, 0.66, 0.44]];

/** A rock mass: a many-sided column, its sides ragged, banded in strata colours; flat-topped (mesa) or peaked (butte). */
function mass(rnd, w, h, peaked) {
  const SEG = 14, ROWS = 9, pos = [], col = [], idx = [];
  const ring = Array.from({ length: SEG }, () => 0.8 + rnd() * 0.45);
  const band0 = Math.floor(rnd() * STRATA.length);
  for (let r = 0; r <= ROWS; r++) {
    const t = r / ROWS, y = t * h, taper = peaked ? 1 - t * 0.93 : (t < 0.18 ? 1 + (0.18 - t) * 1.6 : 1 - (t - 0.18) * 0.12);   // a mesa: a talus slope, then a cliff, then a flat top
    const c = STRATA[(band0 + Math.floor(t * 7 + rnd() * 0.2)) % STRATA.length], shade = 0.85 + 0.3 * (1 - t) * rnd();
    for (let s = 0; s < SEG; s++) {
      const a = s / SEG * Math.PI * 2, rr = w * 0.5 * ring[s] * taper * (1 + (r % 2 ? 0.04 : -0.03) * rnd());
      pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr); col.push(c[0] * shade, c[1] * shade, c[2] * shade);
    }
  }
  for (let r = 0; r < ROWS; r++) for (let s = 0; s < SEG; s++) { const a = r * SEG + s, b = r * SEG + (s + 1) % SEG, c = a + SEG, d = b + SEG; idx.push(a, c, b, b, c, d); }
  const top = pos.length / 3; pos.push(0, h, 0); col.push(0.7, 0.5, 0.33); for (let s = 0; s < SEG; s++) idx.push(top, ROWS * SEG + (s + 1) % SEG, ROWS * SEG + s);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildBackdrop(scene, { seed = 5 } = {}) {
  const rnd = mulberry32(seed), group = new THREE.Group(), own = [];
  const mat = makeLitMaterial({ vertexColors: true, roughness: 1 }); own.push(mat);
  const N = 46;
  for (let i = 0; i < N; i++) {
    const a = (i + rnd() * 0.8) / N * Math.PI * 2, dist = 6500 + rnd() * 5500, big = rnd();
    const w = 500 + big * 1500, h = 260 + big * 700 + rnd() * 250, g = mass(rnd, w, h, rnd() < 0.35); own.push(g);
    const m = new THREE.Mesh(g, mat); m.position.set(Math.sin(a) * dist, -30, -Math.cos(a) * dist); m.rotation.y = rnd() * 6; m.scale.set(1 + rnd() * 0.8, 1, 1);
    group.add(m);
  }
  for (let i = 0; i < 40; i++) {   // a low jagged range between them, so the gaps are not empty
    const a = rnd() * Math.PI * 2, dist = 5200 + rnd() * 2500, g = mass(rnd, 900 + rnd() * 900, 120 + rnd() * 220, true); own.push(g);
    const m = new THREE.Mesh(g, mat); m.position.set(Math.sin(a) * dist, -30, -Math.cos(a) * dist); m.scale.set(1.6 + rnd(), 1, 1); m.rotation.y = rnd() * 6; group.add(m);
  }
  scene.add(group);
  return { group, dispose() { scene.remove(group); own.forEach((o) => o.dispose()); } };
}
