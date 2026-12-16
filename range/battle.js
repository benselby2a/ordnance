// Distant fighting: now and then a shell bursts somewhere out on the range, well away from the targets, with a flash, a fireball and a column of dark
// smoke. Purely for atmosphere. Draw-only-when-needed: update() returns true while a burst is playing, and a burst lasts a few seconds.
import * as THREE from 'three';
import { smokeTexture, fireTexture } from './firetex.js';

const POOL = 3, PUFFS = 9, LIFE = 4.2;   // bursts that can overlap, smoke billows per burst, seconds a burst lasts

export function createBattle(scene, groundAt) {
  const group = new THREE.Group(); scene.add(group);
  const smokeMap = smokeTexture(21), fireMap = fireTexture(23), own = [smokeMap, fireMap];
  const add = (map, colour, additive) => { const m = new THREE.SpriteMaterial({ map, color: colour, transparent: true, depthWrite: false, opacity: 0, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !additive }); own.push(m); const s = new THREE.Sprite(m); s.visible = false; group.add(s); return s; };
  const bursts = Array.from({ length: POOL }, () => ({
    age: -1, size: 1, haze: 1, base: new THREE.Vector3(),
    flash: add(fireMap, 0xfff0c0, true), ball: add(fireMap, 0xff8a30, true),
    puffs: Array.from({ length: PUFFS }, (_, i) => ({ s: add(smokeMap, i % 3 ? 0x3d342b : 0x7a6a55, false), a: Math.random() * 6.283, r: Math.random(), up: 0.6 + Math.random() * 0.9, grow: 1.2 + Math.random() * 1.2, delay: i * 0.06 })),
  }));
  let n = 0;
  return {
    /** Start a burst at render-frame (x, z); `dist` is how far it is from the camera, in metres (it sets the size). Returns false when every slot is busy. */
    burst(x, z, dist) {
      const b = bursts.find((q) => q.age < 0); if (!b) return false;
      const y = groundAt(x, z);
      b.age = 0; b.base.set(x, y, z); b.size = 5 + dist * 0.02; b.haze = Math.max(0.55, 1 - dist / 3000);   // far ones are fainter, as the haze would make them
      b.flash.visible = b.ball.visible = true; for (const p of b.puffs) { p.s.visible = false; p.a = Math.random() * 6.283; p.r = Math.random(); }
      n++; return true;
    },
    /** @returns true while any burst is still playing */
    update(dtMs) {
      let live = false;
      for (const b of bursts) {
        if (b.age < 0) continue;
        b.age += dtMs / 1000; const t = b.age, S = b.size;
        if (t >= LIFE) { b.age = -1; b.flash.visible = b.ball.visible = false; for (const p of b.puffs) p.s.visible = false; continue; }
        live = true;
        const f = Math.max(0, 1 - t / 0.14); b.flash.visible = f > 0.01; b.flash.position.set(b.base.x, b.base.y + S * 0.5, b.base.z); b.flash.scale.setScalar(S * (2.2 + 3 * t)); b.flash.material.opacity = 0.95 * f * b.haze;
        const k = Math.min(1, t / 1.3); b.ball.visible = k < 1; b.ball.position.set(b.base.x, b.base.y + S * (0.6 + 1.2 * k), b.base.z); b.ball.scale.setScalar(S * (1.4 + 1.6 * k)); b.ball.material.opacity = 0.85 * (1 - k) * (1 - k) * b.haze;
        for (const p of b.puffs) {
          const u = t - p.delay; if (u <= 0) { p.s.visible = false; continue; }
          const g = Math.min(1, u / 3.4);   // the column climbs, billows out and thins
          p.s.visible = true; p.s.position.set(b.base.x + Math.cos(p.a) * p.r * S * (0.6 + 1.4 * g), b.base.y + S * (0.5 + 3.8 * p.up * g), b.base.z + Math.sin(p.a) * p.r * S * (0.6 + 1.4 * g));
          p.s.scale.setScalar(S * (1.0 + 2.2 * p.grow * g)); p.s.material.opacity = 0.8 * b.haze * Math.min(1, u / 0.25) * (1 - g * g);
        }
      }
      return live;
    },
    get count() { return n; },
    dispose() { scene.remove(group); for (const o of own) o.dispose(); },
  };
}
