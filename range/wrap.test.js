import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { gatherSkin, cutMark } from './wrap.js';

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) < e, `${m}: ${a} against ${b}`);
/** A 2 m box, moved and turned like a vehicle that has driven; the hit is on its front face, 0.2 m from the right-hand edge. */
function scene(instanced = false) {
  const root = new THREE.Group(), body = new THREE.Group(), g = new THREE.BoxGeometry(2, 2, 2), m = new THREE.MeshBasicMaterial();
  const box = instanced ? new THREE.InstancedMesh(g, m, 1) : new THREE.Mesh(g, m); if (instanced) box.setMatrixAt(0, new THREE.Matrix4());
  root.position.set(30, -24, -400); root.rotation.y = 0.7; root.add(body); body.add(box); root.updateMatrixWorld(true);
  return { root, body, box, P: root.localToWorld(new THREE.Vector3(0.8, 0, 1)), N: new THREE.Vector3(0, 0, 1).transformDirection(root.matrixWorld) };
}

test('a mark near an edge stops at the edge: every point of it lies on the skin', () => {
  for (const inst of [false, true]) {
    const { body, box, P, N } = scene(inst), skin = gatherSkin(body, P, N, 1); assert.equal(skin.parts.length, 1); assert.equal(skin.parts[0].obj, box);
    const cut = cutMark(skin, skin.parts[0], { w: 1, h: 1, roll: 0.6, lift: 0.004 }); let right = -9;
    for (let i = 0; i < cut.position.length; i += 3) {
      const [x, y, z] = cut.position.slice(i, i + 3); near(z, 1.004, 1e-6, 'on the face'); assert.ok(x <= 1 + 1e-6 && Math.abs(y) <= 1 + 1e-6, `off the plate at ${x}, ${y}`); right = Math.max(right, x);
    }
    near(right, 1, 1e-6, 'it reaches the edge'); for (const q of cut.uv) assert.ok(q > -1e-6 && q < 1 + 1e-6);
  }
});

test('a mark clear of the edges is whole, and hidden parts and other marks take none', () => {
  const { body, box, root, N } = scene(), P = root.localToWorld(new THREE.Vector3(0, 0, 1)), skin = gatherSkin(body, P, N, 0.5), cut = cutMark(skin, skin.parts[0], { w: 0.4, h: 0.2 });
  let area = 0; for (let i = 0; i < cut.position.length; i += 9) { const v = [0, 3, 6].map((k) => new THREE.Vector3(...cut.position.slice(i + k, i + k + 3))); area += new THREE.Triangle(...v).getArea(); }
  near(area, 0.08, 1e-6, 'area');
  box.visible = false; assert.equal(gatherSkin(body, P, N, 0.5).parts.length, 0);
  box.visible = true; box.userData.decal = true; assert.equal(gatherSkin(body, P, N, 0.5).parts.length, 0);
});
