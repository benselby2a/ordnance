// The visible extras of a Panzer III (task 5.B): the plates themselves are drawn by plates3d; this adds the gun barrel,
// cupola, road wheels, and smoke and flame once the tank burns. Cosmetic only. Draw-only-when-needed: update() returns
// true while the smoke moves (for at most 40 s of a fire, then it holds still).
import * as THREE from 'three';
import { toRender } from '../sim/frames.js';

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
  let body = null, smoke = [], flame = null, burn = 0, tankPos = new THREE.Vector3();

  function clear() {
    if (body) { group.remove(body); body.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); body = null; }
    for (const s of smoke) { group.remove(s); s.material.dispose(); } smoke = [];
    if (flame) { group.remove(flame); flame.material.dispose(); flame = null; }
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
      const tur = new THREE.Group(); tur.position.set(tank.turretCentre[0], 0, tank.turretCentre[1]); tur.rotation.y = -(tank.turretYaw || 0) * Math.PI / 180; body.add(tur);
      const addT = (geo, mat, x, y, z, rot) => { const o = new THREE.Mesh(geo, mat); o.position.set(x - tank.turretCentre[0], y, z - tank.turretCentre[1]); if (rot) o.rotation.set(...rot); o.castShadow = o.receiveShadow = true; tur.add(o); return o; };
      addT(new THREE.CylinderGeometry(0.045, 0.045, 2.3, 10), dark, 2.25, 1.95, 0, [0, 0, Math.PI / 2]);      // gun barrel
      addT(new THREE.BoxGeometry(0.3, 0.5, 0.7), dark, 1.15, 1.95, 0);                                        // mantlet
      addT(new THREE.CylinderGeometry(0.26, 0.28, 0.28, 14), dark, -0.35, 2.3, -0.35);                         // cupola
      addT(new THREE.BoxGeometry(0.5, 0.4, 1.7), canvas, -1.15, 1.95, 0);                                       // the stowage bin on the turret rear
      addT(new THREE.BoxGeometry(0.5, 0.06, 0.5), dark, 0.0, 2.2, 0.45);                                        // hatch
      for (let i = 0; i < 8; i++) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.31, 0.31, 0.08, 14), rubber, -1.9 + i * 0.55, 0.38, sz * 1.42, [Math.PI / 2, 0, 0]);   // road wheels
      for (const sz of [-1, 1]) { add(new THREE.BoxGeometry(5.0, 0.04, 0.35), dark, -0.05, 0.78, sz * 1.22); add(new THREE.BoxGeometry(0.9, 0.22, 0.28), dark, -0.8, 0.92, sz * 1.22); }   // fenders and a toolbox on each
      add(new THREE.BoxGeometry(0.9, 0.1, 0.4), dark, 2.0, 1.55, -0.6);                                           // spare track links on the glacis
      add(new THREE.BoxGeometry(0.08, 0.14, 0.3), rubber, 2.55, 1.25, -0.5);                                      // the driver's visor
    } else if (tank.id === 'truck') {   // wheels on three axles and a bumper
      for (const x of [2.3, -1.2, -2.5]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16), rubber, x, 0.5, sz * 1.0, [Math.PI / 2, 0, 0]);
      add(new THREE.BoxGeometry(0.2, 0.2, 2.1), dark, 3.1, 0.45, 0);
    } else if (tank.id === 'wall') {   // three men behind the wall: a body and a head each
      const skin = new THREE.MeshStandardMaterial({ color: 0x8c6a4a, roughness: 0.9 }), cloth = new THREE.MeshStandardMaterial({ color: 0x5b5a3e, roughness: 1 }); own.push(skin, cloth);
      for (const m of tank.parts) { const zz = (m.box[4] + m.box[5]) / 2, xx = (m.box[0] + m.box[1]) / 2; add(new THREE.CylinderGeometry(0.22, 0.2, 1.4, 10), cloth, xx, 0.7, zz); add(new THREE.SphereGeometry(0.14, 10, 8), skin, xx, 1.55, zz); }
    } else {   // halftrack: front wheels and the rear tracks
      for (const sz of [-1, 1]) { add(new THREE.CylinderGeometry(0.45, 0.45, 0.25, 16), rubber, 2.1, 0.45, sz * 0.95, [Math.PI / 2, 0, 0]); add(new THREE.BoxGeometry(2.8, 0.7, 0.3), dark, -1.0, 0.4, sz * 1.1); }
    }
    group.add(body);
    tankPos.set(b.x, b.y + (tank.id === 'pz3' ? 1.6 : 1.3), b.z);
    for (let i = 0; i < 14; i++) {
      const mt = new THREE.SpriteMaterial({ map: tex, color: 0x201e1c, transparent: true, depthWrite: false, opacity: 0 }); const s = new THREE.Sprite(mt); s.visible = false; group.add(s); smoke.push(s);
    }
    const fm = new THREE.SpriteMaterial({ map: tex, color: 0xff8a2a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false });
    flame = new THREE.Sprite(fm); flame.visible = false; group.add(flame);
  }

  /** Set the tank burning (or out). */
  function setFire(on) { burn = on ? 0.001 : 0; if (!on) { for (const s of smoke) s.visible = false; if (flame) flame.visible = false; } }

  function update(dtMs) {
    if (burn <= 0) return false;
    const live = burn < 40; if (live) burn += Math.min(0.05, dtMs / 1000);
    const t = burn;
    smoke.forEach((s, i) => {
      const ph = ((t * 0.35 + i / smoke.length) % 1);   // each puff rises through one cycle, then starts again
      s.visible = true; s.position.set(tankPos.x + Math.sin(i * 2.4) * 0.35 + ph * 1.2, tankPos.y + ph * 9, tankPos.z + Math.cos(i * 1.7) * 0.35);
      s.scale.setScalar(0.9 + ph * 4.5); s.material.opacity = 0.55 * (1 - ph) * Math.min(1, t * 2);
    });
    flame.visible = true; flame.position.set(tankPos.x, tankPos.y + 0.2, tankPos.z); flame.scale.setScalar(1.3 + 0.35 * Math.sin(t * 17) + 0.2 * Math.sin(t * 29)); flame.material.opacity = 0.55 + 0.2 * Math.sin(t * 23);
    return live;
  }

  return { group, set, clear, setFire, update, get burning() { return burn > 0; }, dispose() { clear(); scene.remove(group); own.forEach((o) => o.dispose()); } };
}
