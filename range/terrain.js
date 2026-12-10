// The desert range ground (task 1.L2): a gridded height mesh with sand colour variation,
// a flat skirt beyond its edge, and groundAt(x, z) for the sim. The height function and
// the mesh grid are in heightfield.js (pure maths, tested in Node).
// Render frame (docs/conventions.md): x right, y up, -z downrange, origin on the ground at the firing point.
import * as THREE from 'three';
import { makeLitMaterial } from '../render/materials.js';
import { mulberry32 } from '../render/params.js';
import { makeGrid, OASIS } from './heightfield.js';

const GROUND_TILE = 6;   // metres per texture repeat

/** Sand detail that tiles: fine grain, scattered pebbles with a tiny shadow, ripples and a few dry cracks. Mid-grey so the vertex colour still sets the hue. */
function groundTexture(seed) {
  if (typeof document === 'undefined') return null;
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const rnd = mulberry32(seed ^ 0x9e3779b9);
  g.fillStyle = '#efefef'; g.fillRect(0, 0, N, N);
  const wrap = (fn) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { g.save(); g.translate(dx, dy); fn(); g.restore(); } };
  for (let i = 0; i < 9000; i++) { const v = 185 + rnd() * 70; g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 2, 1 + rnd() * 2); }   // grain
  for (let i = 0; i < 26; i++) { const y = rnd() * N, a = 3 + rnd() * 5; g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 2 + rnd() * 3; g.beginPath(); for (let x = 0; x <= N; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * a); g.stroke(); }   // wind ripples
  for (let i = 0; i < 230; i++) {   // pebbles: shadow, body, highlight
    const x = rnd() * N, y = rnd() * N, r = 1.2 + rnd() * rnd() * 5.5, t = 150 + rnd() * 90;
    wrap(() => { g.fillStyle = 'rgba(90,90,90,0.5)'; g.beginPath(); g.ellipse(x + r * 0.35, y + r * 0.35, r * 1.1, r * 0.9, 0, 0, 7); g.fill(); g.fillStyle = `rgb(${t},${t - 6},${t - 14})`; g.beginPath(); g.ellipse(x, y, r, r * 0.85, rnd() * 3, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.3, 0, 0, 7); g.fill(); });
  }
  g.strokeStyle = 'rgba(110,100,90,0.55)'; g.lineCap = 'round';   // dry cracks: a few jointed polylines with branches
  for (let i = 0; i < 7; i++) {
    let x = rnd() * N, y = rnd() * N, a = rnd() * 6.28; g.lineWidth = 1.2;
    for (let s = 0; s < 22; s++) { const nx = x + Math.cos(a) * 14, ny = y + Math.sin(a) * 14; wrap(() => { g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); }); x = nx; y = ny; a += (rnd() - 0.5) * 1.1; if (rnd() < 0.12) { const bx = x + Math.cos(a + 1.2) * 20, by = y + Math.sin(a + 1.2) * 20; wrap(() => { g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(bx, by); g.stroke(); g.lineWidth = 1.2; }); } }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/**
 * @param {THREE.Scene} scene
 * @param {{seed?: number}} [opts]
 * @returns {{ groundAt: (x:number, z:number) => number, mesh: THREE.Object3D, dispose: () => void }}
 *   groundAt: ground height (m) at render-frame x, z, for any point; flat (0) beyond the generated edge.
 */
export function buildTerrain(scene, { seed = 1, sunDir = null } = {}) {
  const grid = makeGrid(seed);
  const { xs, zs, h } = grid, W = xs.length, H = zs.length;

  const pos = new Float32Array(W * H * 3), col = new Float32Array(W * H * 3), uv = new Float32Array(W * H * 2);
  const rnd = mulberry32(seed ^ 0xC01025);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      pos[3 * k] = xs[i]; pos[3 * k + 1] = h[k]; pos[3 * k + 2] = zs[j]; uv[2 * k] = xs[i] / GROUND_TILE; uv[2 * k + 1] = zs[j] / GROUND_TILE;
      // pale sand, varied by long and short patches, and a few dark gravel specks
      const patch = 0.82 + 0.36 * (0.5 + 0.5 * Math.sin(xs[i] * 0.013 + zs[j] * 0.007) * Math.cos(zs[j] * 0.011 - xs[i] * 0.005));
      const speck = rnd() < 0.04 ? 0.8 : 1;
      const v = patch * speck;
      // pale Saharan gold; round the oasis the sand darkens and greens with damp and scrub
      const od = Math.hypot(xs[i] - OASIS.x, zs[j] - OASIS.z), t = Math.min(1, Math.max(0, (OASIS.hollow * 1.3 - od) / (OASIS.hollow * 1.3 - OASIS.pond))), gr = t * t * (3 - 2 * t);
      col[3 * k] = (0.70 * (1 - gr) + 0.28 * gr) * v; col[3 * k + 1] = (0.54 * (1 - gr) + 0.33 * gr) * v; col[3 * k + 2] = (0.31 * (1 - gr) + 0.14 * gr) * v;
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
  geo.computeVertexNormals();
  if (sunDir) {   // dunes read from their light and shade: slopes facing the sun glow, the lee sides darken (more than plain lighting shows at this low relief)
    const nrm = geo.attributes.normal, sl = sunDir.clone().normalize();
    for (let k = 0; k < W * H; k++) { const f = Math.min(1.4, Math.max(0.5, 1 + 7 * (nrm.getX(k) * sl.x + nrm.getY(k) * sl.y + nrm.getZ(k) * sl.z - sl.y))); col[3 * k] *= f; col[3 * k + 1] *= f; col[3 * k + 2] *= f; }
  }
  geo.computeBoundingSphere();

  const tex = groundTexture(seed), texOwn = tex ? [tex] : [];
  const mat = makeLitMaterial({ vertexColors: true, roughness: 0.96, ...(tex ? { map: tex, bumpMap: tex, bumpScale: 2.5 } : {}) });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;

  // Beyond the grid the ground is flat at height 0, just under the mesh edge so the two never z-fight.
  const skirtMat = makeLitMaterial({ color: new THREE.Color(0.64, 0.47, 0.27), roughness: 0.96 });
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), skirtMat);
  skirt.rotation.x = -Math.PI / 2; skirt.position.y = -0.02; skirt.receiveShadow = true;

  const group = new THREE.Group();
  group.add(mesh, skirt);
  scene.add(group);
  return {
    groundAt: (x, z) => grid.height(x, z),
    mesh: group, grid,
    dispose() { texOwn.forEach((t) => t.dispose()); geo.dispose(); mat.dispose(); skirt.geometry.dispose(); skirtMat.dispose(); scene.remove(group); },
  };
}
