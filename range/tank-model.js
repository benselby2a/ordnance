// The modelled tanks and vehicles, one of each type, built and baked in Blender (tools/models/pz3.py, pz4.py, panther.py, m13.py, truck.py, halftrack.py)
// and stored in models/. dressTank() and dressVehicle() put one on a target in place of the shapes drawn in code (range/panzer-model.js), keeping what damage needs: the turret is its own group with
// a gun that can droop, each fitting is its own mesh that can be flung, and each side's track is one instanced mesh that can be thrown.
// Frame: the tank's own (x forward, y up, z right, ground at y = 0); the places below match the scripts.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ENV } from '../render/env.js';
import { trackPath } from './trackpath.js';
import { numberTexture, bandFor } from './marks.js';

const DIR = new URL('../models/', import.meta.url).href, k = 1 / 0.9, g = 0.8, K4 = 1.07, PI = Math.PI;
export const RIGS = {
  pz3: {
    ring: 0.1, gun: [1.12, 1.85], zt: 1.235, pitch: 0.12, linkY: 0.02,
    wheels: [1.2835, 0.7109, 0.1383, -0.4343, -1.0069, -1.5795].map((x) => [x, 0.305]), wheelR: 0.27, rollers: [[1.155, 0.938], [-0.1107, 0.975], [-1.16, 0.979]], rollerR: 0.15,
    sprocket: [2.043, 0.664, 0.366], idler: [-2.239, 0.734, 0.372],
    // drawn number: x, y, z out from the middle on the turret's side, how far the side leans, how it turns, and one on the bin behind
    mark: { at: [0.33, 1.86, 0.82], lean: 0.413, turn: 0, rear: [-1.55, 1.86], size: 1 },
    aerial: [-0.45, 1.34, 1.17],
  },
  m13: {
    ring: 0.1, gun: [0.8 * k, 1.725 * k], zt: 0.965 * k, pitch: 0.104 * k, linkY: 0.02,
    wheels: [1.355, 0.975, 0.545, 0.165, -0.235, -0.615, -1.045, -1.425].map((x) => [x * k, 0.235 * k]), wheelR: 0.21 * k, rollers: [0.95, -0.05, -1.05].map((x) => [x * k, 0.93 * k]), rollerR: 0.11 * k,
    sprocket: [1.93 * k, 0.63 * k, 0.285 * k], idler: [-2.02 * k, 0.56 * k, 0.268 * k],
    mark: { at: [-0.02, 1.75 * k, 0.665], lean: 0.16, turn: 0.02, rear: null, size: 0.85 },
    aerial: [-0.8, 1.5 * k, -0.95],
  },
  pz4: {   // true metres over 1.07
    ring: 0.1, gun: [1.02 / K4, 1.965 / K4], zt: 1.23 / K4, pitch: 0.12 / K4, linkY: 0.02,
    wheels: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [(1.62 - 0.5 * i) / K4, 0.27 / K4]), wheelR: 0.235 / K4, rollers: [1.36, 0.36, -0.64, -1.64].map((x) => [x / K4, 0.99 / K4]), rollerR: 0.125 / K4,
    sprocket: [2.22 / K4, 0.66 / K4, 0.355 / K4], idler: [-2.4 / K4, 0.64 / K4, 0.311 / K4],
    mark: { at: [0, 2.015 / K4, 1.08 / K4], lean: 0.117, turn: 0, rear: null, size: 0.8 },
    aerial: [-1.3, 1.6, 0.95],
  },
  panther: {   // true metres times 0.8; every other pair of wheels rides inside its neighbours, and there are no return rollers
    ring: 0.1, gun: [1.17 * g, 2.275 * g], zt: 1.305 * g, pitch: 0.15 * g, linkY: 0.02,
    wheels: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [(1.83 - 0.56 * i) * g, 0.485 * g]), wheelR: 0.43 * g, inner: true, rollers: [], rollerR: 0,
    sprocket: [2.62 * g, 0.9 * g, 0.39 * g], idler: [-2.78 * g, 0.74 * g, 0.33 * g],
    mark: { at: [-0.12, 1.855, 0.764], lean: 0.44, turn: 0.02, rear: null, size: 0.85 },
    aerial: [-2.64, 1.6, 0.69],
  },
  halftrack: {   // true metres; the front wheels steer, the rest carry the track
    zt: 0.89, pitch: 0.14, wheels: [0, 1, 2, 3, 4, 5].map((i) => [0.17 - 0.46 * i, 0.38]), wheelR: 0.33, inner: true, rollers: [], rollerR: 0,
    sprocket: [0.74, 0.5, 0.33], idler: [-2.62, 0.5, 0.275], tyres: [['frontWheel', 2.02, 0.46, 0.9]],
    mark: { at: [-1.0, 1.42, 0.897], lean: 0.307, turn: 0, size: 0.8 }, aerial: [-0.1, 1.75, -0.7],
  },
  truck: { tyres: [['frontWheel', 2.22, 0.47, 0.86], ['rearWheel', -1.38, 0.47, 0.86]], mark: { at: [1.12, 1.27, 0.955], lean: 0, turn: 0, size: 0.8 } },
};
/** Which model a version of the armour data, or a kind of vehicle, uses; or null. */
export const modelFor = (type) => ({ III: 'pz3', IV: 'pz4', P: 'panther', M: 'm13', truck: 'truck', halftrack: 'halftrack' })[type] ?? null;
/** That type, from a target's settings. */
export const typeOf = (spec) => { const k = spec?.layout ?? spec?.kind; return k === 'truck' || k === 'halftrack' ? k : k === 'panzer' || (spec?.version && !k) ? spec.version : null; };
const PARTS = ['frontWheel', 'rearWheel', 'hull', 'turret', 'gun', 'roadWheel', 'roadWheelInner', 'returnRoller', 'sprocket', 'idler', 'link'];

const cache = new Map();   // name -> promise of the model; ready -> the model itself
const ready = new Map(); let on = false;
/** Turn the modelled tanks and vehicles on (medium and high quality). Until then nothing is loaded and code-drawn tanks are used. */
export function useTankModels(yes) { on = yes; }
/** Fetch the models these versions need. Resolves when all are there, have failed, or `patience` ms have passed. */
export function loadTankModels(versions, patience = 20000) {
  if (!on) return Promise.resolve();
  const names = [...new Set(versions.map(modelFor).filter(Boolean))];
  return Promise.race([Promise.all(names.map(fetchModel)), new Promise((r) => { setTimeout(r, patience); })]);
}
function fetchModel(name) {
  if (cache.has(name)) return cache.get(name);
  const tex = new THREE.TextureLoader(), pic = async (kind, srgb) => { const t = await tex.loadAsync(`${DIR}${name}-${kind}.webp`); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const p = Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}${name}.glb`), pic('base', true), pic('normal'), pic('orm')]).then(([g, base, normal, orm]) => {
    g.scene.updateMatrixWorld(true); const geo = {}, at = {};
    for (const o of g.scene.children) { const m = o.isMesh ? o : o.getObjectByProperty('isMesh', true); if (!m) continue; geo[o.name] = settle(m); at[o.name] = o.userData.at; }
    ready.set(name, { geo, at, base, normal, orm });
  }).catch((e) => { cache.delete(name); console.warn('tank model not loaded, using the built-in one', e); });
  cache.set(name, p); return p;
}
/** The packed mesh stores positions as whole numbers with a scale on its node. Work the scale into plain numbers, so a part's place in the tank is its position alone. */
function settle(m) {
  const g = m.geometry, out = new THREE.BufferGeometry(), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
  const read = (src, n, f) => { const a = new Float32Array(src.count * n); for (let i = 0; i < src.count; i++) f(a, i, src); return new THREE.BufferAttribute(a, n); };
  out.setAttribute('position', read(g.attributes.position, 3, (a, i, s) => v.fromBufferAttribute(s, i).applyMatrix4(m.matrixWorld).toArray(a, 3 * i)));
  out.setAttribute('normal', read(g.attributes.normal, 3, (a, i, s) => v.fromBufferAttribute(s, i).applyMatrix3(nm).normalize().toArray(a, 3 * i)));
  out.setAttribute('uv', read(g.attributes.uv, 2, (a, i, s) => { a[2 * i] = s.getX(i); a[2 * i + 1] = s.getY(i); }));
  out.setIndex(g.index); out.computeBoundingBox(); out.computeBoundingSphere(); return out;
}

export const hasTankModel = (type) => on && ready.has(modelFor(type));

const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
/** The paint of one target and the ways to put parts of its model on it. */
function kitOf(name, body) {
  const M = ready.get(name), R = RIGS[name], own = [];
  const mat = new THREE.MeshStandardMaterial({ map: M.base, normalMap: M.normal, aoMap: M.orm, roughnessMap: M.orm, metalnessMap: M.orm, roughness: 1, metalness: 1 }); if (ENV.tex) { mat.envMap = ENV.tex; mat.envMapIntensity = 0.5; }
  mat.userData.textures = []; mat.userData.shared = true; own.push(mat);   // the list marks it as paint that fire blackens
  const put = (parent, part, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(M.geo[part], mat); m.position.set(x, y, z); m.name = part; m.castShadow = m.receiveShadow = true; m.userData.keep = true; parent.add(m); return m; };
  const many = (part, n) => { const m = new THREE.InstancedMesh(M.geo[part], mat, n); m.name = part; m.castShadow = m.receiveShadow = true; m.userData.keep = true; body.add(m); own.push(m); return m; };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const spots = (part, list, z = R.zt) => { if (!list.length) return; const m = many(part, list.length * 2); let i = 0; for (const s of [-1, 1]) for (const [x, y] of list) { q.setFromAxisAngle(Y, s > 0 ? 0 : PI); m.setMatrixAt(i++, m4.compose(p3.set(x, y, s * z), q, one)); } m.computeBoundingSphere(); };
  return {
    M, R, own, put, spots,
    loose() {   // the loose fittings: anything the rig does not name, each in a group of its own
      for (const part of Object.keys(M.geo)) { if (PARTS.includes(part)) continue; const g = new THREE.Group(), p = M.at[part] ?? [0, 0, 0]; g.name = part; g.position.fromArray(p); put(g, part); body.add(g); }
    },
    runningGear() {   // one instanced mesh for each kind of wheel, and one for each side's track
      spots('roadWheel', R.inner ? R.wheels.filter((w, i) => i % 2 === 0) : R.wheels); if (R.inner) spots('roadWheelInner', R.wheels.filter((w, i) => i % 2)); spots('returnRoller', R.rollers); spots('sprocket', [R.sprocket]); spots('idler', [R.idler]);
      const W = R.wheels, L = W[W.length - 1], path = trackPath([[R.sprocket[0], R.sprocket[1], R.sprocket[2] + 0.018], [R.idler[0], R.idler[1], R.idler[2] + 0.012], [W[0][0], W[0][1], R.wheelR + 0.012], [L[0], L[1], R.wheelR + 0.012], ...R.rollers.map(([x, y]) => [x, y, R.rollerR + 0.008])], R.pitch);
      const fit = new THREE.Vector3(path.length / path.points.length / R.pitch, 1, 1);
      for (const s of [-1, 1]) { const m = many('link', path.points.length); m.name = 'track'; path.points.forEach((p, i) => { q.setFromAxisAngle(Z, p.a); m.setMatrixAt(i, m4.compose(p3.set(p.x, p.y, s * R.zt), q, fit)); }); m.computeBoundingSphere(); }
    },
    aerial() {
      const rod = new THREE.CylinderGeometry(0.004, 0.011, 1.7, 5), rodMat = new THREE.MeshStandardMaterial({ color: 0x24221d, roughness: 0.6, metalness: 0.5 }), ae = new THREE.Mesh(rod, rodMat); own.push(rod, rodMat);
      ae.position.set(R.aerial[0], R.aerial[1] + 0.85, R.aerial[2]); ae.castShadow = true; ae.name = 'aerial'; body.add(ae);
    },
    number(parent, text, w, h) {   // painted on both sides (and behind, where there is room); parent sits R.ring forward of the body
      const tex = numberTexture(text, bandFor(text)), pl = new THREE.PlaneGeometry(w * R.mark.size, h * R.mark.size), nm = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); own.push(tex, pl, nm);
      const stick = (x, y, z, rx, ry) => { const m = new THREE.Mesh(pl, nm); m.position.set(x - (R.ring ?? 0), y, z); m.rotation.set(rx, ry, 0, 'YXZ'); m.userData.decal = true; parent.add(m); };
      for (const s of [-1, 1]) stick(R.mark.at[0], R.mark.at[1], s * (R.mark.at[2] + 0.01), -R.mark.lean, s > 0 ? R.mark.turn : PI - R.mark.turn);
      if (R.mark.rear) stick(R.mark.rear[0], R.mark.rear[1], 0, 0, -PI / 2);
    },
    dispose: () => { for (const o of own) o.dispose(); },
  };
}

/**
 * Dress a target in its model. body: the tank's local-frame group; tur: its turret group (turned by the caller).
 * @returns {() => void} dispose what was made for this one tank (the shared meshes and pictures stay)
 */
export function dressTank(body, tur, tank) {
  const name = modelFor(tank.version), K = kitOf(name, body), { R, put } = K;
  put(body, 'hull'); tur.position.set(R.ring, 0, 0); put(tur, 'turret');
  const gun = new THREE.Group(); gun.name = 'gun'; gun.position.set(R.gun[0] - R.ring, R.gun[1], 0); tur.add(gun); tur.userData.gun = gun; put(gun, 'gun');
  K.loose(); K.runningGear(); K.aerial();
  if (tank.mark) K.number(tur, tank.mark, 0.8, 0.4); else if (name === 'pz3') K.number(tur, '133', 0.44, 0.22);
  return K.dispose;
}
/** The same for a truck or a halftrack (range/vehicle-models.js draws them in code when the models are off). */
export function dressVehicle(body, tank) {
  const K = kitOf(tank.id, body), { R, put } = K; put(body, 'hull'); K.loose(); if (R.wheels) K.runningGear(); if (R.aerial) K.aerial();
  for (const [part, x, y, z] of R.tyres) {
    if (tank.id === 'truck' && part === 'frontWheel') { put(body, part, x, y, z); put(body, part, x, y, -z).rotation.y = PI; } else K.spots(part, [[x, y]], z);   // a truck's front wheels are blown off with the fittings
  }
  if (tank.mark) K.number(body, tank.mark, 0.8, 0.4);
  return K.dispose;
}
