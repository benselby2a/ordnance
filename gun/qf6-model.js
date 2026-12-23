// The modelled 6-pounder: built and baked in Blender by tools/models/qf6.py, stored in models/. It hangs on the rig that buildQF6 makes (the groups
// that elevate, traverse and recoil), in place of the shapes drawn in code; those stay as the fallback when the files cannot be loaded and on
// the two lightest quality settings.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { makeLitMaterial } from '../render/materials.js';

const DIR = new URL('../models/', import.meta.url).href;

/** Fetch the model and its pictures. Resolves to null when anything is missing or it takes longer than `patience` ms. */
export async function loadQF6Model(patience = 20000) {
  const tex = new THREE.TextureLoader(), pic = async (name, srgb) => { const t = await tex.loadAsync(`${DIR}qf6-${name}.webp`); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const all = Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}qf6.glb`), pic('base', true), pic('normal'), pic('orm')]);
  const late = new Promise((r) => { setTimeout(r, patience, null); });
  try { const got = await Promise.race([all, late]); if (!got) return null; const [g, base, normal, orm] = got; return { scene: g.scene, base, normal, orm }; } catch (e) { console.warn('gun model not loaded, using the built-in one', e); return null; }
}

/** Dress the rig `gun` (from buildQF6) in the loaded model. */
export function wearQF6Model(gun, model) {
  const { parts, group: root } = gun, rec = gun.recoiling;
  const mat = makeLitMaterial({ map: model.base, normalMap: model.normal, aoMap: model.orm, roughnessMap: model.orm, metalnessMap: model.orm, roughness: 1, metalness: 1, env: 0.6 });
  // take the code-drawn shapes off, except the cartridge, the dark bore, the touch zones, the shadows on the ground (direct children of the root) and the eyepiece, which marks the eye
  const drop = [];
  root.traverse((o) => { if (!o.isMesh || o.parent === root || o.userData.hit || o === parts.bore || o === parts.eyepiece) return; for (let p = o; p; p = p.parent) if (p === parts.cartridge) return; drop.push(o); });
  for (const o of drop) { o.parent.remove(o); o.geometry.dispose(); }
  parts.eyepiece.visible = false;
  const lever = new THREE.Group(); lever.name = 'leverUp'; lever.position.set(0.155, 0.015, 0.46); rec.add(lever);   // it pivots beside the breech ring and stands upright when the breech is shut
  const zone = parts.leverHit; lever.add(zone); zone.position.set(0.05, 0.17, 0.01); zone.scale.setScalar(1.25);
  const pose = {
    wheel: [[parts.wheelR], [parts.wheelL, Math.PI]], lower: [[parts.lower]], trail: [[parts.lower], [parts.lower, 0, -1]], top: [[parts.top]], shield: [[parts.top]], cradle: [[parts.cradle]], recoiling: [[rec]],
    block: [[parts.block]], lever: [[lever]], sight: [[parts.sight]], handwheel: [[parts.elevHandwheelSpin, Math.PI], [parts.travHandwheelSpin]],
  };
  const made = {};
  for (const [name, spots] of Object.entries(pose)) {
    const src = model.scene.getObjectByName(name); if (!src) throw new Error('the gun model has no part ' + name);
    src.updateWorldMatrix(true, true); const inner = src.isMesh ? src : src.getObjectByProperty('isMesh', true);
    made[name] = spots.map(([parent, turn = 0, flip = 1]) => {
      const m = new THREE.Mesh(inner.geometry, mat); m.applyMatrix4(inner.matrixWorld); m.name = 'model_' + name; m.castShadow = m.receiveShadow = true;
      const g = new THREE.Group(); g.rotation.y = turn; g.scale.x = flip; g.add(m); parent.add(g); return g;
    });
  }
  const breech = gun.setBreech; gun.setBreech = (k) => { breech(k); lever.rotation.x = k * 1.15; };   // the lever comes back and down as the block drops
  const ahead = [...made.shield, ...made.top, ...made.lower];
  gun.setSightView = (on) => { parts.sight.visible = !on; for (const o of ahead) o.visible = !on; };   // looking through the telescope, its own tube and the shield must not block the view
  gun.modelled = true; return gun;
}
