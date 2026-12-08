// The desert range ground (task 1.L2): a gridded height mesh with sand colour variation,
// a flat skirt beyond its edge, and groundAt(x, z) for the sim. The height function and
// the mesh grid are in heightfield.js (pure maths, tested in Node).
// Render frame (docs/conventions.md): x right, y up, -z downrange, origin on the ground at the firing point.
import * as THREE from 'three';
import { makeLitMaterial } from '../render/materials.js';
import { mulberry32 } from '../render/params.js';
import { makeGrid } from './heightfield.js';

/**
 * @param {THREE.Scene} scene
 * @param {{seed?: number}} [opts]
 * @returns {{ groundAt: (x:number, z:number) => number, mesh: THREE.Object3D, dispose: () => void }}
 *   groundAt: ground height (m) at render-frame x, z, for any point; flat (0) beyond the generated edge.
 */
export function buildTerrain(scene, { seed = 1 } = {}) {
  const grid = makeGrid(seed);
  const { xs, zs, h } = grid, W = xs.length, H = zs.length;

  const pos = new Float32Array(W * H * 3), col = new Float32Array(W * H * 3);
  const rnd = mulberry32(seed ^ 0xC01025);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      pos[3 * k] = xs[i]; pos[3 * k + 1] = h[k]; pos[3 * k + 2] = zs[j];
      // pale sand, varied by long and short patches, and a few dark gravel specks
      const patch = 0.82 + 0.36 * (0.5 + 0.5 * Math.sin(xs[i] * 0.013 + zs[j] * 0.007) * Math.cos(zs[j] * 0.011 - xs[i] * 0.005));
      const speck = rnd() < 0.04 ? 0.8 : 1;
      const v = patch * speck;
      col[3 * k] = 0.60 * v; col[3 * k + 1] = 0.43 * v; col[3 * k + 2] = 0.25 * v;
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
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mat = makeLitMaterial({ vertexColors: true, roughness: 0.96 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;

  // Beyond the grid the ground is flat at height 0, just under the mesh edge so the two never z-fight.
  const skirtMat = makeLitMaterial({ color: new THREE.Color(0.55, 0.39, 0.22), roughness: 0.96 });
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), skirtMat);
  skirt.rotation.x = -Math.PI / 2; skirt.position.y = -0.02; skirt.receiveShadow = true;

  const group = new THREE.Group();
  group.add(mesh, skirt);
  scene.add(group);
  return {
    groundAt: (x, z) => grid.height(x, z),
    mesh: group, grid,
    dispose() { geo.dispose(); mat.dispose(); skirt.geometry.dispose(); skirtMat.dispose(); scene.remove(group); },
  };
}
