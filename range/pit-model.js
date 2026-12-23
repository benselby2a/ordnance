// The sandbags and ammunition boxes round the gun, built and baked in Blender (tools/models/pit.py) and stored in models/. buildProps() draws plain
// ones in code first; wearPit() puts these in their places. The code-drawn ones stay when the files cannot be loaded and on the two lightest settings.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { makeLitMaterial } from '../render/materials.js';

const DIR = new URL('../models/', import.meta.url).href, BAGS = ['bag0', 'bag1', 'bag2'];

/** Fetch the model and its pictures. Resolves to null when anything is missing or it takes longer than `patience` ms. */
export async function loadPitModel(patience = 20000) {
  const tex = new THREE.TextureLoader(), pic = async (name, srgb) => { const t = await tex.loadAsync(`${DIR}pit-${name}.webp`); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const all = Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}pit.glb`), pic('base', true), pic('normal'), pic('orm')]), late = new Promise((r) => { setTimeout(r, patience, null); });
  try { const got = await Promise.race([all, late]); if (!got) return null; const [g, base, normal, orm] = got; return { scene: g.scene, base, normal, orm }; } catch (e) { console.warn('sandbags and boxes not loaded, using the built-in ones', e); return null; }
}

/**
 * Put the model's bags and boxes where the code-drawn ones stand.
 * @param {{group: THREE.Group, bags: THREE.InstancedMesh, crates: {group: THREE.Group, open: boolean}[], plain: THREE.Object3D[]}} pit what buildProps() placed
 */
export function wearPit(pit, model) {
  const mat = makeLitMaterial({ map: model.base, normalMap: model.normal, aoMap: model.orm, roughnessMap: model.orm, metalnessMap: model.orm, roughness: 1, metalness: 1, env: 0.5 });
  const part = (name) => {
    const src = model.scene.getObjectByName(name); if (!src) throw new Error('the sandbag model has no part ' + name);
    src.updateWorldMatrix(true, true); const m = src.isMesh ? src : src.getObjectByProperty('isMesh', true); return { geometry: m.geometry, at: m.matrixWorld };   // `at` undoes the packing of the vertex positions
  };
  const parts = BAGS.map(part), shut = part('crate'), open = part('crateOpen'), old = pit.bags, n = old.count, m4 = new THREE.Matrix4(), turn = new THREE.Matrix4().makeRotationY(Math.PI), col = new THREE.Color();
  parts.forEach(({ geometry, at }, k) => {   // the three shapes are dealt out in turn, every other one facing the other way
    const mine = []; for (let i = 0; i < n; i++) if ((i * 7 + (i >> 2)) % 3 === k) mine.push(i);
    const mesh = new THREE.InstancedMesh(geometry, mat, mine.length); mesh.name = 'model_' + BAGS[k];
    mine.forEach((i, j) => { old.getMatrixAt(i, m4); if (i % 2) m4.multiply(turn); mesh.setMatrixAt(j, m4.multiply(at)); old.getColorAt(i, col); mesh.setColorAt(j, col.multiplyScalar(0.8)); });
    mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); pit.group.add(mesh);
  });
  pit.group.remove(old); for (const o of pit.plain) pit.group.remove(o);
  for (const c of pit.crates) {
    for (const o of [...c.group.children]) if (!o.userData.contact) c.group.remove(o);
    const src = c.open ? open : shut, m = new THREE.Mesh(src.geometry, mat); m.applyMatrix4(src.at); m.name = c.open ? 'model_crateOpen' : 'model_crate'; m.castShadow = m.receiveShadow = true; c.group.add(m);
  }
  return mat;
}
