// The desert range ground (task 1.L2): a gridded height mesh with sand colour variation,
// a flat skirt beyond its edge, and groundAt(x, z) for the sim. The height function and
// the mesh grid are in heightfield.js (pure maths, tested in Node).
// Render frame (docs/conventions.md): x right, y up, -z downrange, origin on the ground at the firing point.
import * as THREE from 'three';
import { makeLitMaterial } from '../render/materials.js';
import { mulberry32 } from '../render/params.js';
import { makeGrid, meshHeight, OASIS, EXTENT, ROAD } from './heightfield.js';
import { patchGround } from './grounddetail.js';

const TRACK = [0.66, 0.58, 0.44];   // the colour of a beaten road
const GROUND_TILE = 6;   // metres per texture repeat

/** Pasture detail that tiles (greyscale: the vertex colour sets the hue): dense short blades in two tones, bare earth and clover flecks, a few stones, no cracks. */
function grassTexture(seed) {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const rnd = mulberry32(seed ^ 0x51ed270b);
  g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, N, N);
  const wrap = (fn) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { g.save(); g.translate(dx, dy); fn(); g.restore(); } };
  // bare and wet patches
  for (let i = 0; i < 70; i++) {
    const x = rnd() * N, y = rnd() * N, r = 10 + rnd() * 28, v = 150 + rnd() * 40;
    wrap(() => { g.fillStyle = `rgba(${v},${v},${v},0.32)`; g.beginPath(); g.ellipse(x, y, r, r * 0.7, rnd() * 3, 0, 7); g.fill(); });
  }
  for (let i = 0; i < 9000; i++) {   // blades: short slightly leaning strokes, darker at the root
    const x = rnd() * N, y = rnd() * N, l = 3 + rnd() * 7, lean = (rnd() - 0.5) * 4, v = 120 + rnd() * 135;
    wrap(() => { g.strokeStyle = `rgba(${v},${v},${v},0.55)`; g.lineWidth = 1 + rnd(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + lean, y - l); g.stroke(); });
  }
  // clover and daisy flecks
  for (let i = 0; i < 260; i++) {
    const x = rnd() * N, y = rnd() * N, r = 1 + rnd() * 2.2, t = 200 + rnd() * 55;
    wrap(() => { g.fillStyle = `rgb(${t},${t},${t})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
  }
  // stones
  for (let i = 0; i < 40; i++) {
    const x = rnd() * N, y = rnd() * N, r = 1.5 + rnd() * 3.5;
    wrap(() => {
      g.fillStyle = 'rgba(70,70,70,0.5)';
      g.beginPath();
      g.ellipse(x + r * 0.3, y + r * 0.3, r * 1.1, r * 0.9, 0, 0, 7);
      g.fill();
      g.fillStyle = 'rgb(190,190,186)';
      g.beginPath();
      g.ellipse(x, y, r, r * 0.8, 0, 0, 7);
      g.fill();
    });
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}

/** Sand detail that tiles: fine grain, scattered pebbles with a tiny shadow, ripples and a few dry cracks. Mid-grey so the vertex colour still sets the hue. */
function groundTexture(seed, kind = 'sand') {
  if (typeof document === 'undefined') return null;
  if (kind === 'grass') return grassTexture(seed);
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const rnd = mulberry32(seed ^ 0x9e3779b9);
  g.fillStyle = '#efefef'; g.fillRect(0, 0, N, N);
  const wrap = (fn) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { g.save(); g.translate(dx, dy); fn(); g.restore(); } };
  for (let i = 0; i < 9000; i++) { const v = 185 + rnd() * 70; g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 2, 1 + rnd() * 2); }   // grain
  // wind ripples
  for (let i = 0; i < 26; i++) {
    const y = rnd() * N, a = 3 + rnd() * 5;
    g.strokeStyle = 'rgba(255,255,255,0.10)';
    g.lineWidth = 2 + rnd() * 3;
    g.beginPath();
    for (let x = 0; x <= N; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * a);
    g.stroke();
  }
  for (let i = 0; i < 230; i++) {   // pebbles: shadow, body, highlight
    const x = rnd() * N, y = rnd() * N, r = 0.9 + rnd() * rnd() * 2.4, t = 150 + rnd() * 90;
    wrap(() => {
      g.fillStyle = 'rgba(90,90,90,0.5)';
      g.beginPath();
      g.ellipse(x + r * 0.35, y + r * 0.35, r * 1.1, r * 0.9, 0, 0, 7);
      g.fill();
      g.fillStyle = `rgb(${t},${t - 6},${t - 14})`;
      g.beginPath();
      g.ellipse(x, y, r, r * 0.85, rnd() * 3, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.beginPath();
      g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.3, 0, 0, 7);
      g.fill();
    });
  }
  g.strokeStyle = 'rgba(110,100,90,0.3)'; g.lineCap = 'round';   // dry cracks: a few jointed polylines with branches
  for (let i = 0; i < 7; i++) {
    let x = rnd() * N, y = rnd() * N, a = rnd() * 6.28; g.lineWidth = 1.2;
    for (let s = 0; s < 22; s++) {
      const nx = x + Math.cos(a) * 14, ny = y + Math.sin(a) * 14;
      wrap(() => { g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); });
      x = nx;
      y = ny;
      a += (rnd() - 0.5) * 1.1;
      if (rnd() < 0.12) {
        const bx = x + Math.cos(a + 1.2) * 20, by = y + Math.sin(a + 1.2) * 20;
        wrap(() => { g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(bx, by); g.stroke(); g.lineWidth = 1.2; });
      }
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}

/**
 * @param {THREE.Scene} scene
 * @param {{seed?: number}} [opts]
 * @returns {{ groundAt: (x:number, z:number) => number, mesh: THREE.Object3D, dispose: () => void }}
 *   groundAt: ground height (m) at render-frame x, z, for any point; flat (0) beyond the generated edge.
 */
export function buildTerrain(scene, { seed = 1, style = 'dunes', sunDir = null, detail = true, perch = null, ground: gnd = { base: [0.70, 0.54, 0.31], speck: 0.04 } } = {}) {
  const grid = makeGrid(seed, style, perch);
  const { xs, zs, h } = grid, W = xs.length, H = zs.length, hf = grid.height;
  const NE = 0.8, CE = 3;   // metres: the step for the slope, and the wider one for the curvature (crest or trough)

  // the ground's colour at a point, before specks and light: the mesh and the plain beyond it share this, so no edge shows between them
  const colourAt = (x, z) => {
    const wx = x + 55 * Math.sin(z * 0.0071 + 1.3) + 22 * Math.sin(z * 0.021), wz = z + 55 * Math.sin(x * 0.0059) + 22 * Math.sin(x * 0.017 + 2);   // the colour field is warped, so its patches wander instead of lining up
    let v = 0.82 + 0.36 * (0.5 + 0.5 * Math.sin(wx * 0.013 + wz * 0.007) * Math.cos(wz * 0.011 - wx * 0.005)), tone = gnd.base;   // varied by long and short patches
    if (gnd.fields) {   // fields: each rectangle of pasture, crop or stubble has its own tone, with crisp edges, so the ground reads as farmland
      const fw = gnd.fields.w ?? 110, fh = gnd.fields.h ?? 140, ci = Math.floor(wx / fw), cj = Math.floor(wz / fh), hsh = (a, b) => {
        const t = Math.sin(a * 127.1 + b * 311.7 + seed) * 43758.5453;
        return t - Math.floor(t);
      };
      tone = gnd.fields.alt[Math.floor(hsh(ci, cj) * gnd.fields.alt.length)]; v *= 0.9 + 0.2 * hsh(cj, ci);
    }
    if (perch?.roadM) {   // the road below the high ground: a pale beaten track
      const off = Math.abs(z + perch.roadM), k = off < ROAD.half ? 1 : off < 2 * ROAD.half ? 2 - off / ROAD.half : 0, on = k * Math.max(0, Math.min(1, (ROAD.reach + 60 - Math.abs(x)) / 60));
      if (on > 0) { tone = tone.map((c, i) => c * (1 - on) + TRACK[i] * on); v = v * (1 - on) + on; }
    }
    return { tone, v };
  };

  const pos = new Float32Array(W * H * 3), col = new Float32Array(W * H * 3), uv = new Float32Array(W * H * 2);
  const rnd = mulberry32(seed ^ 0xC01025);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      pos[3 * k] = xs[i]; pos[3 * k + 1] = h[k]; pos[3 * k + 2] = zs[j]; uv[2 * k] = xs[i] / GROUND_TILE; uv[2 * k + 1] = zs[j] / GROUND_TILE;
      const { tone: bs, v: v0 } = colourAt(xs[i], zs[j]);
      // curvature from the height function: crests a little paler, troughs a little darker
      const hc = h[k], curv = (hf(xs[i] - CE, zs[j]) + hf(xs[i] + CE, zs[j]) + hf(xs[i], zs[j] - CE) + hf(xs[i], zs[j] + CE) - 4 * hc) / (CE * CE);
      const cv = 1 - Math.max(-0.14, Math.min(0.14, curv * 2.2));
      const speck = rnd() < gnd.speck ? 0.8 : 1;
      const v = v0 * speck * cv;
      // pale Saharan gold; round the oasis the sand darkens and greens with damp and scrub
      const od = style === 'dunes' && !perch ? Math.hypot(xs[i] - OASIS.x, zs[j] - OASIS.z) : 1e9, t = Math.min(1, Math.max(0, (OASIS.hollow * 1.3 - od) / (OASIS.hollow * 1.3 - OASIS.pond))),
        gr = t * t * (3 - 2 * t);
      col[3 * k] = (bs[0] * (1 - gr) + 0.28 * gr) * v; col[3 * k + 1] = (bs[1] * (1 - gr) + 0.33 * gr) * v; col[3 * k + 2] = (bs[2] * (1 - gr) + 0.14 * gr) * v;
    }
  }
  const idx = new Uint32Array((W - 1) * (H - 1) * 6);
  let n = 0;
  for (let j = 0; j < H - 1; j++) {
    for (let i = 0; i < W - 1; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      // split along a-d, matching heightfield.meshHeight; counter-clockwise seen from above, so both face up
      idx[n++] = a; idx[n++] = b; idx[n++] = d;
      idx[n++] = a; idx[n++] = d; idx[n++] = c;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  {   // normals from the height function itself (central differences), not the coarse triangles: smooth dune shading even where the grid is 8 m wide
    const nrm = new Float32Array(W * H * 3);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = xs[i], z = zs[j], dx = (hf(x - NE, z) - hf(x + NE, z)) / (2 * NE), dz = (hf(x, z - NE) - hf(x, z + NE)) / (2 * NE), l = Math.hypot(dx, 1, dz), k = 3 * (j * W + i);
      nrm[k] = dx / l; nrm[k + 1] = 1 / l; nrm[k + 2] = dz / l;
    }
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  }
  if (sunDir) {   // dunes read from their light and shade: slopes facing the sun glow, the lee sides darken (more than plain lighting shows at this low relief)
    const nrm = geo.attributes.normal, sl = sunDir.clone().normalize();
    for (let k = 0; k < W * H; k++) {
      const f = Math.min(1.4, Math.max(0.5, 1 + 7 * (nrm.getX(k) * sl.x + nrm.getY(k) * sl.y + nrm.getZ(k) * sl.z - sl.y)));
      col[3 * k] *= f;
      col[3 * k + 1] *= f;
      col[3 * k + 2] *= f;
    }
  }
  geo.computeBoundingSphere();

  const tex = groundTexture(seed, gnd.texture), texOwn = tex ? [tex] : [];
  const mat = makeLitMaterial({ vertexColors: true, roughness: 0.96, ...(tex ? { map: tex, bumpMap: tex, bumpScale: 2.5 } : {}) });
  if (tex && detail) {   // medium and high quality: the sand texture is sampled so its 6 m repeat does not show, and a second bump scale (never lining up with the first) is added
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      prev(sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        float ordHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float ordVN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ordHash(i), ordHash(i + vec2(1.0, 0.0)), f.x), mix(ordHash(i + vec2(0.0, 1.0)), ordHash(i + vec2(1.0, 1.0)), f.x), f.y); }
        vec4 ordNoTile(sampler2D t, vec2 uv) {   // two taps blended along a slow noise: the repeat is broken up
          float l = ordVN(uv * 0.11) * 8.0, f = fract(l), ia = floor(l + 0.5), ib = floor(l);
          f = min(f, 1.0 - f) * 2.0;
          vec4 a = texture2D(t, uv + sin(vec2(3.0, 7.0) * ia)), b = texture2D(t, uv + sin(vec2(3.0, 7.0) * ib));
          return mix(a, b, smoothstep(0.2, 0.8, f - 0.1 * (a.x - b.x)));
        }`).replace('vec4 sampledDiffuseColor = texture2D( map, vMapUv );', 'vec4 sampledDiffuseColor = ordNoTile( map, vMapUv );');
      sh.fragmentShader = sh.fragmentShader.replace(/texture2D\( bumpMap, ([^)]*?) \)\.x/g, '(texture2D( bumpMap, $1 ).x + 0.7 * texture2D( bumpMap, ($1) * 0.1622 + vec2(0.37, 0.11) ).x)');
      patchGround(sh, { sand: gnd.texture !== 'grass' });
    };
    mat.customProgramCacheKey = () => 'ord-ground-' + (gnd.texture ?? 'sand');
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;

  // Beyond the grid the ground is a flat plain at height 0, in the same sand. It has a hole under the grid (which is flat at 0 along its edges, and
  // overlaps the plain a little): a plain running on beneath would cover every trough deeper than itself with a flat sheet.
  // It is cut into cells: as two 40 km triangles its depth was rounded so coarsely that it drew over wheels close to the eye.
  const HOLE = { x0: EXTENT.xMin + 10, x1: EXTENT.xMax - 10, z0: EXTENT.zMin + 50, z1: EXTENT.zMax - 20 };
  const steps = (lo, hi) => {
    const n = Math.round((hi - lo) / 90), far = [1.5, 4, 9, 20].map((k) => k * 1000), near = [90, 180, 270, 360, 500, 700, 1000];
    return [...far.map((d) => lo - d).reverse(), ...near.map((d) => lo - d).reverse(), ...Array.from({ length: n + 1 }, (_, i) => lo + (hi - lo) * i / n), ...near.map((d) => hi + d),
      ...far.map((d) => hi + d)];
  };
  const px = steps(HOLE.x0, HOLE.x1), pz = steps(HOLE.z0, HOLE.z1), PW = px.length, pp = [], pn = [], pc = [], pu = [], pi = [];
  const mean = gnd.fields ? [0, 1, 2].map((k) => gnd.fields.alt.reduce((sum, c) => sum + c[k], 0) / gnd.fields.alt.length) : gnd.base;
  for (const z of pz) for (const x of px) {   // the colour carries on across the edge, then fades to the average, as the cells grow too wide to hold the patches
    const out = Math.max(HOLE.x0 - x, x - HOLE.x1, HOLE.z0 - z, z - HOLE.z1, 0), k = Math.min(1, out / 700), { tone, v } = colourAt(x, z);
    pp.push(x, 0, z); pn.push(0, 1, 0); pu.push(x / GROUND_TILE, z / GROUND_TILE); for (let c = 0; c < 3; c++) pc.push(tone[c] * v * (1 - k) + mean[c] * k);
  }
  for (let j = 0; j < pz.length - 1; j++) for (let i = 0; i < PW - 1; i++) {
    if (px[i] >= HOLE.x0 && px[i + 1] <= HOLE.x1 && pz[j] >= HOLE.z0 && pz[j + 1] <= HOLE.z1) continue;
    const a = j * PW + i, c = a + PW; pi.push(a, c, c + 1, a, c + 1, a + 1);
  }
  const plain = new THREE.BufferGeometry(); plain.setIndex(pi);
  for (const [name, list, size] of [['position', pp, 3], ['normal', pn, 3], ['color', pc, 3], ['uv', pu, 2]]) plain.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  plain.computeBoundingSphere();
  const skirt = new THREE.Mesh(plain, mat);
  skirt.position.y = grid.outside - 0.02; skirt.receiveShadow = true;   // just under the mesh's edge, so the two never fight for the same depth

  const group = new THREE.Group();
  group.add(mesh, skirt);
  scene.add(group);
  return {
    groundAt: (x, z) => grid.height(x, z),
    seenAt: (x, z) => Math.max(grid.height(x, z), meshHeight(grid, x, z)),   // the higher of the true ground and its triangles: what the camera must stay over
    mesh: group, grid,
    dispose() { texOwn.forEach((t) => t.dispose()); geo.dispose(); mat.dispose(); skirt.geometry.dispose(); scene.remove(group); },
  };
}
