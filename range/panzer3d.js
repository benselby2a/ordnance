// The visible extras of a Panzer III (task 5.B): the plates themselves are drawn by plates3d; this adds the gun barrel,
// cupola, road wheels, and smoke and flame once the tank burns. Cosmetic only. Draw-only-when-needed: update() returns
// true while the smoke moves (for at most 40 s of a fire, then it holds still).
import * as THREE from 'three';
import { toRender } from '../sim/frames.js';
import { buildPanzerModel } from './panzer-model.js';
import { buildTruckModel, buildHalftrackModel, buildWallMen } from './vehicle-models.js';

/** Track marks: a dark band with cross-bars, tiled along the rut. */
function rutTexture() {
  const N = 32, px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = 4 * (y * N + x), edge = Math.min(y, N - 1 - y) / (N / 2), bar = (x % 16) < 6 ? 1 : 0.55, a = Math.min(1, edge * 3) * bar;
    px[i] = px[i + 1] = px[i + 2] = 255; px[i + 3] = Math.round(255 * a);
  }
  const t = new THREE.DataTexture(px, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

function softTexture() {
  const N = 48, px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2, a = Math.max(0, 1 - d), i = 4 * (y * N + x);
    px[i] = px[i + 1] = px[i + 2] = 255; px[i + 3] = Math.round(255 * a * a * (3 - 2 * a));
  }
  const t = new THREE.DataTexture(px, N, N); t.needsUpdate = true; return t;
}

/** @param {THREE.Scene} scene @param {{x:number,y:number,z:number}} origin the trunnion in the render frame */
export function createPanzer3d(scene, origin) {
  const group = new THREE.Group(); scene.add(group);
  const own = [], tex = softTexture(); own.push(tex);
  const dark = new THREE.MeshStandardMaterial({ color: 0x3b3b34, roughness: 0.8, metalness: 0.5 }), rubber = new THREE.MeshStandardMaterial({ color: 0x25231f, roughness: 0.95 });
  const canvas = new THREE.MeshStandardMaterial({ color: 0x7a6a4c, roughness: 1 }); own.push(dark, rubber, canvas);
  let pieces = [], blast = null, blastAge = -1, exploded = false, turretNode = null, groundY = 0, disposeModel = null, body = null, fireLight = null, scorch = null, ruts = null, smoke = [], flame = null, burn = 0, tankPos = new THREE.Vector3();

  function clear() {
    if (disposeModel) { disposeModel(); disposeModel = null; }
    for (const o of [fireLight, scorch, ruts]) if (o) { group.remove(o); o.traverse((q) => { if (q.material) { q.material.map?.dispose?.(); q.material.dispose(); } q.geometry?.dispose?.(); }); }
    fireLight = scorch = ruts = null;
    if (body) { group.remove(body); body.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); body = null; }
    for (const s of smoke) { group.remove(s); s.material.dispose(); } smoke = [];
    if (flame) { group.remove(flame); flame.material.dispose(); flame = null; }
    for (const p of pieces) { group.remove(p.obj); p.obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); } pieces = [];
    if (blast) { group.remove(blast); blast.material.dispose(); blast = null; } blastAge = -1; exploded = false; turretNode = null;
    burn = 0;
  }

  /** Build the extras for a tank from sim/tank.js buildPanzer. */
  function set(tank) {
    clear(); if (!tank) return;
    const b = toRender({ x: tank.base[0], y: tank.base[1], z: tank.base[2] }, origin);
    const R = (v) => toRender({ x: v[0], y: v[1], z: v[2] }, origin, true);
    const f = R(tank.fwd), r = R(tank.right);
    body = new THREE.Group(); body.position.set(b.x, b.y, b.z);
    body.matrixAutoUpdate = false;
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(f.x, f.y, f.z), new THREE.Vector3(0, 1, 0), new THREE.Vector3(r.x, r.y, r.z)); m.setPosition(b.x, b.y, b.z);
    body.matrix.copy(m); body.matrixWorldNeedsUpdate = true;
    const add = (geo, mat, x, y, z, rot) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); if (rot) o.rotation.set(...rot); o.castShadow = o.receiveShadow = true; body.add(o); return o; };
    if (tank.id === 'pz3') {
      const tur = new THREE.Group(); tur.rotation.y = -(tank.turretYaw || 0) * Math.PI / 180; body.add(tur); turretNode = tur;
      disposeModel = buildPanzerModel(body, tur, tank);
    } else if (tank.id === 'truck') disposeModel = buildTruckModel(body, tank.parts);
    else if (tank.id === 'wall') disposeModel = buildWallMen(body, tank.parts);
    else disposeModel = buildHalftrackModel(body, tank.parts);
    group.add(body);
    // ruts behind the vehicle, a scorch mark and a firelight (for when it burns) on the ground
    const flat = (w, l, x0, z0, tex, opacity, color = 0x000000) => {
      const m = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
      const q = new THREE.Mesh(new THREE.PlaneGeometry(l, w), m); q.rotation.x = -Math.PI / 2; q.position.set(x0, 0.03, z0); return q;
    };
    if (tank.id !== 'wall') {
      ruts = new THREE.Group(); const T = rutTexture(), wide = tank.id === 'truck' ? 0.34 : 0.4, zs = tank.id === 'pz3' ? 1.38 : 1.0;
      for (const sz of [-1, 1]) { const q = flat(wide, 12, -8.5, sz * zs, T, 0.55, 0x2a2118); q.material.map.repeat.set(12 / 0.16, 1); ruts.add(q); }
      ruts.matrixAutoUpdate = false; ruts.matrix.copy(body.matrix); ruts.matrixWorldNeedsUpdate = true; group.add(ruts);
    }
    scorch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
    scorch.rotation.x = -Math.PI / 2; scorch.position.set(b.x, b.y + 0.04, b.z); scorch.scale.setScalar(9); scorch.visible = false; group.add(scorch);
    fireLight = new THREE.PointLight(0xff7a30, 0, 28, 2); fireLight.position.set(b.x, b.y + 2.2, b.z); group.add(fireLight);
    tankPos.set(b.x, b.y + (tank.id === 'pz3' ? 1.6 : 1.3), b.z); groundY = b.y;
    blast = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffa040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false })); blast.visible = false; group.add(blast);
    for (let i = 0; i < 14; i++) {
      const mt = new THREE.SpriteMaterial({ map: tex, color: 0x201e1c, transparent: true, depthWrite: false, opacity: 0 }); const s = new THREE.Sprite(mt); s.visible = false; group.add(s); smoke.push(s);
    }
    const fm = new THREE.SpriteMaterial({ map: tex, color: 0xff8a2a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false });
    flame = new THREE.Sprite(fm); flame.visible = false; group.add(flame);
  }

  /** Set the tank burning (or out). */
  function setFire(on) {
    burn = on ? 0.001 : 0;
    if (body) body.traverse((o) => { if (o.isMesh && o.material?.color && o.material.userData.textures) o.material.color.setHex(on ? 0x4a4640 : 0xffffff); });   // a burnt-out hull is blackened
    if (scorch) { scorch.visible = !!on; scorch.material.opacity = on ? 0.55 : 0; }
    if (fireLight && !on) fireLight.intensity = 0; if (!on) { for (const s of smoke) s.visible = false; if (flame) flame.visible = false; } }

  /**
   * The ammunition goes up: the turret is thrown clear, loose parts of the hull fly off, and everything comes down on the ground round the
   * wreck (gravity, a bounce, a skid, then still), under a fireball; the hulk burns on after.
   */
  function explode() {
    if (!body || exploded) return; exploded = true; body.updateMatrixWorld(true);
    const parts = [...body.children].filter((o) => o !== turretNode), pick = [];
    parts.forEach((o, i) => { if (i % 3 === 0 && pick.length < 16) pick.push(o); });
    if (turretNode) pick.unshift(turretNode);
    const box = new THREE.Box3(), size = new THREE.Vector3(), c = new THREE.Vector3();
    pick.forEach((obj, i) => {
      box.setFromObject(obj); box.getSize(size); box.getCenter(c);
      group.attach(obj);
      const heavy = obj === turretNode, a = i * 2.399963, sp = heavy ? 3.2 : 2.5 + (i % 5) * 1.5;   // heavy parts go slower; light ones are flung
      pieces.push({ obj, rad: Math.max(0.03, Math.min(size.x, size.y, size.z) * 0.5), v: new THREE.Vector3(Math.cos(a) * sp, (heavy ? 9 : 4 + (i % 6) * 1.6), Math.sin(a) * sp), w: new THREE.Vector3(Math.sin(a * 3) * (heavy ? 1.5 : 7), Math.cos(a * 2) * 4, Math.sin(a * 5) * (heavy ? 1.2 : 6)), lift: c.y - obj.position.y, rest: false });
    });
    blastAge = 0; if (blast) { blast.position.set(tankPos.x, tankPos.y + 0.6, tankPos.z); blast.visible = true; }
    burn = Math.max(burn, 0.001);
  }

  function stepPieces(dt) {
    let moving = false; const q = new THREE.Quaternion(), ax = new THREE.Vector3();
    for (const p of pieces) {
      if (p.rest) continue; moving = true;
      p.v.y -= 9.81 * dt; p.obj.position.addScaledVector(p.v, dt);
      const wl = p.w.length(); if (wl > 1e-5) { q.setFromAxisAngle(ax.copy(p.w).divideScalar(wl), wl * dt); p.obj.quaternion.premultiply(q); }
      const floor = groundY + p.rad;
      if (p.obj.position.y < floor) {
        p.obj.position.y = floor; const vn = -p.v.y; p.v.y = vn > 1.2 ? vn * 0.25 : 0; const f = Math.min(1, 0.6 * (1 + 0.25) * vn / Math.max(1e-6, Math.hypot(p.v.x, p.v.z))); p.v.x *= 1 - f; p.v.z *= 1 - f; p.w.multiplyScalar(0.5);
        const sp = Math.hypot(p.v.x, p.v.z); if (sp > 0) { const dec = Math.min(sp, 4 * dt); p.v.x -= p.v.x / sp * dec; p.v.z -= p.v.z / sp * dec; }
        if (Math.abs(p.v.y) < 0.05 && Math.hypot(p.v.x, p.v.z) < 0.05) { p.rest = true; p.v.set(0, 0, 0); p.w.set(0, 0, 0); }
      }
    }
    return moving;
  }

  function update(dtMs) {
    let moving = false;
    if (pieces.length) moving = stepPieces(Math.min(0.05, dtMs / 1000)) || moving;
    if (blastAge >= 0 && blast) {
      blastAge += dtMs / 1000; const k = blastAge / 1.1;
      blast.scale.setScalar(4 + 16 * Math.sqrt(Math.min(1, k))); blast.material.opacity = Math.max(0, 0.95 * (1 - k)); blast.material.color.setHex(k < 0.35 ? 0xffc060 : 0xd8501a);
      if (k >= 1) { blastAge = -1; blast.visible = false; } else moving = true;
    }
    if (burn <= 0) return moving;
    const live = burn < 40; if (live) burn += Math.min(0.05, dtMs / 1000);
    const t = burn;
    smoke.forEach((s, i) => {
      const ph = ((t * 0.35 + i / smoke.length) % 1);   // each puff rises through one cycle, then starts again
      s.visible = true; s.position.set(tankPos.x + Math.sin(i * 2.4) * 0.35 + ph * 1.2, tankPos.y + ph * 9, tankPos.z + Math.cos(i * 1.7) * 0.35);
      s.scale.setScalar(0.9 + ph * 4.5); s.material.opacity = 0.55 * (1 - ph) * Math.min(1, t * 2);
    });
    if (fireLight) fireLight.intensity = (14 + 6 * Math.sin(t * 13) + 4 * Math.sin(t * 31 + 1)) * Math.min(1, t * 2) * (live ? 1 : 0.6);
    flame.visible = true; flame.position.set(tankPos.x, tankPos.y + 0.2, tankPos.z); flame.scale.setScalar(1.3 + 0.35 * Math.sin(t * 17) + 0.2 * Math.sin(t * 29)); flame.material.opacity = 0.55 + 0.2 * Math.sin(t * 23);
    return live || moving;
  }

  return { group, set, clear, setFire, explode, get exploded() { return exploded; }, debris: () => pieces.map((p) => ({ x: p.obj.position.x, y: p.obj.position.y, z: p.obj.position.z, rest: p.rest })), update, get burning() { return burn > 0; }, dispose() { clear(); scene.remove(group); own.forEach((o) => o.dispose()); } };
}
