// The far horizon: rows of long dune ridges in pale gold, with a few dark rock outcrops, 3 to 12 km out, so the range has a skyline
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
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A distant dune ridge: a long, low, rounded swell with a sharper lee crest, in pale gold with a darker lee face. */
function duneRidge(rnd, len, h, tintc = [0.78, 0.62, 0.38]) {
  const SEG = 64, ROWS = 12, pos = [], col = [], idx = [], phase = rnd() * 6, lean = 0.3 + rnd() * 0.4;
  for (let r = 0; r <= ROWS; r++) {
    const t = r / ROWS * 2 - 1;   // across the ridge, -1..1; the crest is shifted to one side (wind side gentle, lee side steep)
    const prof = Math.max(0, 1 - Math.abs(t - lean * 0.4) ** (t > lean * 0.4 ? 1.1 : 1.8)), lee = t > lean * 0.4;
    for (let s = 0; s <= SEG; s++) {
      const u = s / SEG, along = Math.sin(Math.PI * u) ** 0.7 * (0.75 + 0.25 * Math.sin(u * 9 + phase));   // the ridge swells and dips along its length
      pos.push((u - 0.5) * len, h * along * prof, t * h * 4.5);
      const k = lee ? 0.82 : 1.05, sh = 0.9 + 0.1 * prof;
      col.push(tintc[0] * k * sh, tintc[1] * k * sh, tintc[2] * k * sh);
    }
  }
  const W = SEG + 1;
  for (let r = 0; r < ROWS; r++) for (let s = 0; s < SEG; s++) { const a = r * W + s, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A volcano: a concave cone with a crater lip, dark rock below a snowy top. height and width in metres. Returns a BufferGeometry with vertex colours. */
export function volcanoGeometry(rnd, height, width) {
  const SEG = 36, ROWS = 14, pos = [], col = [], idx = [];
  for (let r = 0; r <= ROWS; r++) {
    const t = r / ROWS, rad = width * 0.5 * Math.pow(1 - t, 1.7) + (t > 0.97 ? 0 : 0), y = height * (1 - Math.pow(1 - t, 1.0)) * (0.35 + 0.65 * t);
    const snow = Math.max(0, Math.min(1, (t - 0.55) / 0.2)), base = [0.30, 0.27, 0.24], green = [0.30, 0.34, 0.2];
    for (let s = 0; s < SEG; s++) {
      const a = s / SEG * Math.PI * 2, wob = 1 + 0.06 * Math.sin(a * 5 + rnd() * 0.3) + 0.05 * rnd(), rr = rad * wob, low = Math.max(0, 1 - t * 4);
      pos.push(Math.cos(a) * rr, y * (1 + 0.02 * rnd()), Math.sin(a) * rr);
      const k = 0.9 + 0.2 * rnd(), c0 = [base[0] * (1 - low) + green[0] * low, base[1] * (1 - low) + green[1] * low, base[2] * (1 - low) + green[2] * low];
      col.push((c0[0] * (1 - snow) + 0.92 * snow) * k, (c0[1] * (1 - snow) + 0.92 * snow) * k, (c0[2] * (1 - snow) + 0.94 * snow) * k);
    }
  }
  for (let r = 0; r < ROWS; r++) for (let s = 0; s < SEG; s++) { const a = r * SEG + s, b = r * SEG + (s + 1) % SEG, c = a + SEG, d = b + SEG; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildBackdrop(scene, { seed = 5, style = 'dunes', volcano = null, base = 0 } = {}) {
  const rnd = mulberry32(seed), group = new THREE.Group(), own = [];
  const mat = makeLitMaterial({ vertexColors: true, roughness: 1 }); own.push(mat);
  const sand = makeLitMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); own.push(sand);
  const hills = style === 'hills';   // rolling green-brown hills in place of dunes
  // the Sahara's horizon: a sea of long dune ridges in several rows, 3 to 11 km out, the far ones taller
  for (let row = 0; row < 4; row++) {
    const n = 22 + row * 6;
    for (let i = 0; i < n; i++) {
      const a = (i + rnd() * 0.9) / n * Math.PI * 2, dist = 3400 + row * 2300 + rnd() * 1500, h = 40 + row * 38 + rnd() * 50, len = 1400 + rnd() * 1800 + row * 500;
      const g = duneRidge(rnd, len, hills ? h * 0.7 : h, hills ? [0.36 + 0.05 * row, 0.36 + 0.04 * row, 0.22 + 0.05 * row] : undefined); own.push(g);
      const m = new THREE.Mesh(g, sand); m.position.set(Math.sin(a) * dist, -4, -Math.cos(a) * dist); m.rotation.y = a + Math.PI / 2 + (rnd() - 0.5) * 0.9; group.add(m);
    }
  }
  for (let i = 0; i < (hills ? 0 : 7); i++) {   // a few dark rock outcrops standing out of the sand, as the Sahara has (none among the hills: their flat tops and ragged sides read as a jagged block on the horizon)
    const a = rnd() * Math.PI * 2, dist = 7000 + rnd() * 4500, w = 500 + rnd() * 700, h = 90 + rnd() * 160, g = mass(rnd, w, h, rnd() < 0.5); own.push(g);
    const m = new THREE.Mesh(g, mat); m.position.set(Math.sin(a) * dist, -30, -Math.cos(a) * dist); m.rotation.y = rnd() * 6; m.scale.set(1 + rnd() * 0.8, 1, 1); group.add(m);
  }
  if (volcano) {   // Etna: a snow-capped cone with a plume of smoke leaning away on the wind
    const vg = volcanoGeometry(rnd, volcano.height, volcano.width); own.push(vg);
    const vm = new THREE.Mesh(vg, mat); vm.position.set(volcano.x, -20, volcano.z); group.add(vm);
    const smokeMat = makeLitMaterial({ color: new THREE.Color(0.82, 0.8, 0.78), roughness: 1, transparent: true, opacity: 0.55 }); own.push(smokeMat);
    for (let i = 0; i < 6; i++) {
      const sg = new THREE.SphereGeometry(1, 10, 6);
      own.push(sg);
      const sm = new THREE.Mesh(sg, smokeMat), k = 140 + i * 90;
      sm.scale.set(k * 1.4, k * 0.6, k);
      sm.position.set(volcano.x + 180 + i * 420, volcano.height + 60 + i * 120, volcano.z);
      group.add(sm);
    }
  }
  group.position.y = base; scene.add(group);
  return { group, dispose() { scene.remove(group); own.forEach((o) => o.dispose()); } };
}
