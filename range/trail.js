// Dust kicked up behind a moving vehicle: soft sand-coloured puffs left at its tail that swell, rise a little, drift with the wind and fade.
// Cosmetic only. update() returns true while any puff is alive, so the engine keeps drawing only while there is something to see.
import * as THREE from 'three';
import { look, billowTexture } from './firelook.js';

const POOL = 36, LIFE = 2.6;   // puffs alive at once, seconds each lasts

export function createTrail(scene, groundAt) {
  const group = new THREE.Group(); scene.add(group);
  const map = billowTexture(33);
  const puffs = Array.from({ length: POOL }, () => {
    const m = new THREE.SpriteMaterial({ map, color: 0xc4ad88, transparent: true, depthWrite: false, opacity: 0 }); look(m, 'smoke'); m.rotation = Math.random() * 6.283;
    const s = new THREE.Sprite(m); s.visible = false; group.add(s);
    return { s, age: -1, x: 0, y: 0, z: 0, size: 1, vx: 0, vz: 0 };
  });
  let carry = 0, next = 0;
  return {
    /** Leave dust at (x, z) as a vehicle moves at `speed` m/s (the more speed, the more dust); `dt` seconds since the last call, wind in m/s. */
    emit(x, z, speed, dt, wind = { x: 0, z: 0 }) {
      carry += Math.min(speed, 12) * 0.9 * dt;
      while (carry >= 1) {
        carry -= 1; const p = puffs[next++ % POOL];
        p.age = 0; p.x = x + (Math.random() - 0.5) * 2.2; p.z = z + (Math.random() - 0.5) * 2.2; p.y = groundAt(p.x, p.z) + 0.4; p.size = 1.6 + Math.random() * 1.2;
        p.vx = wind.x * 0.5 + (Math.random() - 0.5) * 0.6; p.vz = wind.z * 0.5 + (Math.random() - 0.5) * 0.6;
      }
    },
    /** @returns true while any puff is alive */
    update(dtMs) {
      let live = false; const dt = dtMs / 1000;
      for (const p of puffs) {
        if (p.age < 0) continue;
        p.age += dt; const k = p.age / LIFE;
        if (k >= 1) { p.age = -1; p.s.visible = false; continue; }
        live = true; p.x += p.vx * dt; p.z += p.vz * dt;
        p.s.visible = true; p.s.position.set(p.x, p.y + 0.9 * k * 2, p.z); p.s.scale.setScalar(p.size * (1 + 2.6 * Math.sqrt(k)));
        p.s.material.opacity = 0.3 * Math.min(1, p.age / 0.3) * (1 - k) * (1 - k);
      }
      return live;
    },
    clear() { for (const p of puffs) { p.age = -1; p.s.visible = false; } },
    dispose() { scene.remove(group); map.dispose(); for (const p of puffs) p.s.material.dispose(); },
  };
}
