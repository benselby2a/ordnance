// Range props (task 1.C4): distance boards at exact distances from the trunnion, wind flags,
// the firing point, sandbags and an ammunition box. Render frame (docs/conventions.md).
// A board stands on the range centre line at distance d from the trunnion measured along -z,
// so "1,000 yd" is the same number here as in the sim (the origin comes from data/range.js).
import * as THREE from 'three';
import { makeLitMaterial } from '../render/materials.js';
import { trunnionRender } from '../sim/frames.js';

const BOARD_W = 3.2, BOARD_H = 2.2, POST_H = 3.0;

function labelTexture(text) {
  if (typeof document === 'undefined') return null;          // Node tests build without a canvas
  const c = document.createElement('canvas'); c.width = 256; c.height = 176;
  const g = c.getContext('2d');
  g.fillStyle = '#efe9d8'; g.fillRect(0, 0, 256, 176);
  g.fillStyle = '#b3261e'; g.fillRect(0, 0, 256, 18); g.fillRect(0, 158, 256, 18);
  g.fillStyle = '#1b1b1b'; g.font = 'bold 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 90);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/**
 * @param {THREE.Scene} scene
 * @param {{range: typeof import('../data/range.js').default, groundAt: (x:number,z:number)=>number}} opts
 * @returns {{ boards: {yd:number, d:number, position: THREE.Vector3, object: THREE.Object3D}[], group: THREE.Group, dispose: () => void }}
 */
export function buildProps(scene, { range, groundAt }) {
  const tr = trunnionRender(range);
  const group = new THREE.Group(), disposables = [];
  const mat = (p) => { const m = makeLitMaterial(p); disposables.push(m); return m; };
  const geo = (g) => { disposables.push(g); return g; };
  const wood = mat({ color: new THREE.Color(0.30, 0.22, 0.14), roughness: 0.9 });
  const postGeo = geo(new THREE.BoxGeometry(0.12, POST_H, 0.12));
  const boardGeo = geo(new THREE.BoxGeometry(BOARD_W, BOARD_H, 0.06));

  const boards = range.boardsYd.map((yd, i) => {
    const d = range.boardsM[i], z = tr.z - d, x = 0, y0 = groundAt(x, z);
    const obj = new THREE.Group(); obj.position.set(x, y0, z);
    for (const px of [-BOARD_W * 0.38, BOARD_W * 0.38]) {
      const p = new THREE.Mesh(postGeo, wood); p.position.set(px, POST_H / 2, 0); p.castShadow = p.receiveShadow = true; obj.add(p);
    }
    const tex = labelTexture(String(yd)); if (tex) disposables.push(tex);
    const face = mat({ map: tex, color: tex ? 0xffffff : 0xe8e2d0, roughness: 0.8 });
    const edge = mat({ color: 0xe8e2d0, roughness: 0.8 });
    const b = new THREE.Mesh(boardGeo, [edge, edge, edge, edge, face, edge]);   // +z face looks back at the gun
    b.position.set(0, POST_H - BOARD_H / 2 + 0.3, 0); b.castShadow = b.receiveShadow = true; obj.add(b);
    group.add(obj);
    return { yd, d, position: obj.position, object: obj };
  });

  // wind flags beside every second board, a pole with a cloth that hangs off the wind axis
  const poleGeo = geo(new THREE.CylinderGeometry(0.03, 0.04, 6, 6)), clothGeo = geo(new THREE.PlaneGeometry(1.4, 0.8));
  const pole = mat({ color: 0x8a8a8a, roughness: 0.6, metalness: 0.4 });
  const cloth = mat({ color: 0xc8372d, roughness: 0.9, side: THREE.DoubleSide });
  boards.forEach((b, i) => {
    if (i % 2) return;
    const x = i % 4 ? -14 : 14, z = b.position.z, y0 = groundAt(x, z);
    const p = new THREE.Mesh(poleGeo, pole); p.position.set(x, y0 + 3, z); p.castShadow = true; group.add(p);
    const c = new THREE.Mesh(clothGeo, cloth); c.position.set(x + 0.7, y0 + 5.5, z); c.castShadow = true; group.add(c);
  });

  // firing point: a ground mark under the trunnion, a half ring of sandbags behind and an ammunition box
  const bagGeo = geo(new THREE.BoxGeometry(0.5, 0.22, 0.28)), bagMat = mat({ color: new THREE.Color(0.55, 0.47, 0.33), roughness: 1 });
  const bags = new THREE.InstancedMesh(bagGeo, bagMat, 3 * 14);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  let n = 0;
  for (let row = 0; row < 3; row++) for (let k = 0; k < 14; k++) {
    const a = Math.PI * (0.12 + 0.76 * k / 13), r = 3.4 + 0.1 * row;
    const x = Math.cos(a) * r * 1.0, z = tr.z + Math.sin(a) * r * 0.8 + 0.8;   // behind and to the sides of the gun (+z)
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + Math.PI / 2);
    v.set(x, groundAt(x, z) + 0.11 + (row === 2 ? 0.22 : 0), z);
    m4.compose(v, q, s); bags.setMatrixAt(n++, m4);
  }
  bags.castShadow = bags.receiveShadow = true; group.add(bags);

  const box = new THREE.Mesh(geo(new THREE.BoxGeometry(0.9, 0.45, 0.4)), mat({ color: new THREE.Color(0.22, 0.26, 0.16), roughness: 0.7, metalness: 0.2 }));
  box.position.set(2.2, groundAt(2.2, tr.z + 1.5) + 0.225, tr.z + 1.5); box.rotation.y = 0.35; box.castShadow = box.receiveShadow = true; group.add(box);
  const mark = new THREE.Mesh(geo(new THREE.CircleGeometry(0.35, 24)), mat({ color: 0x2b2b2b, roughness: 1 }));
  mark.rotation.x = -Math.PI / 2; mark.position.set(0, groundAt(0, tr.z) + 0.01, tr.z); mark.receiveShadow = true; group.add(mark);

  scene.add(group);
  return { boards, group, dispose() { scene.remove(group); disposables.forEach((d) => d.dispose()); } };
}
