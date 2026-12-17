// Distant fighting: now and then a shell bursts somewhere out on the range, well away from the targets: a white flash, a rolling fireball, a shock ring
// along the ground, a skirt of dust thrown out low, and a dark column that climbs, mushrooms and drifts, with embers glowing at its foot. One in four is a
// heavy one (an ammunition dump going up): bigger, with a second blast. Purely for atmosphere. Draw-only-when-needed: update() returns true while a burst plays.
import * as THREE from 'three';
import { smokeTexture, fireTexture } from './firetex.js';

const POOL = 4, COLUMN = 14, SKIRT = 7, LIFE = 7;   // bursts that can overlap, billows in the column, billows in the dust skirt, seconds a burst lasts

export function createBattle(scene, groundAt) {
  const group = new THREE.Group(); scene.add(group);
  const smokeMap = smokeTexture(21), fireMap = fireTexture(23), own = [smokeMap, fireMap];
  const sprite = (map, colour, additive) => { const m = new THREE.SpriteMaterial({ map, color: colour, transparent: true, depthWrite: true, alphaTest: 0.03, opacity: 0, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !additive }); own.push(m); const s = new THREE.Sprite(m); s.visible = false; group.add(s); return s; };
  const ringGeo = new THREE.RingGeometry(0.5, 1, 40); ringGeo.rotateX(-Math.PI / 2); own.push(ringGeo);
  const bursts = Array.from({ length: POOL }, () => {
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xe8dcc0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }); own.push(ringMat);
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.visible = false; group.add(ring);
    return {
      age: -1, size: 1, haze: 1, heavy: false, base: new THREE.Vector3(), ring,
      flash: sprite(fireMap, 0xfff4d0, true), flash2: sprite(fireMap, 0xffe0a0, true), ball: sprite(fireMap, 0xff7a20, true), glow: sprite(fireMap, 0xff4a10, true),
      column: Array.from({ length: COLUMN }, (_, i) => ({ s: sprite(smokeMap, i % 4 ? 0x2c2520 : 0x6a5a48, false), a: Math.random() * 6.283, r: 0, up: 0, grow: 0, delay: i * 0.07, drift: 0 })),
      skirt: Array.from({ length: SKIRT }, () => ({ s: sprite(smokeMap, 0x9a8465, false), a: Math.random() * 6.283, grow: 0 })),
    };
  });
  let n = 0;
  return {
    /** Start a burst at render-frame (x, z); `dist` is how far it is from the camera, in metres (it sets the size). Returns false when every slot is busy. */
    burst(x, z, dist, heavy = Math.random() < 0.25) {
      const b = bursts.find((q) => q.age < 0); if (!b) return false;
      b.age = 0; b.heavy = heavy; b.base.set(x, groundAt(x, z), z); b.size = (10 + dist * 0.035) * (heavy ? 1.6 : 1.1); b.haze = Math.max(0.85, 1 - dist / 6000);   // far ones a little fainter, as the haze would make them
      for (const p of b.column) { p.a = Math.random() * 6.283; p.r = Math.random(); p.up = 0.55 + Math.random() * 0.75; p.grow = 1 + Math.random() * 1.3; p.drift = (Math.random() - 0.3) * 0.6; }
      for (const p of b.skirt) { p.a = Math.random() * 6.283; p.grow = 0.7 + Math.random() * 0.8; }
      n++; return true;
    },
    /** @returns true while any burst is still playing */
    update(dtMs) {
      let live = false;
      for (const b of bursts) {
        if (b.age < 0) continue;
        b.age += dtMs / 1000; const t = b.age, S = b.size, M = S * 0.45, { x, y, z } = b.base, H = b.haze;
        if (t >= LIFE) { b.age = -1; for (const o of [b.flash, b.flash2, b.ball, b.glow, b.ring]) o.visible = false; for (const p of b.column) p.s.visible = false; for (const p of b.skirt) p.s.visible = false; continue; }
        live = true;
        // the flash, and for a heavy one a second blast a moment later
        const f = Math.max(0, 1 - t / 0.18); b.flash.visible = f > 0.01; b.flash.position.set(x, y + S * 0.5, z); b.flash.scale.setScalar(S * (3 + 5 * t)); b.flash.material.opacity = f * H;
        const t2 = t - 0.45, f2 = b.heavy && t2 > 0 ? Math.max(0, 1 - t2 / 0.25) : 0; b.flash2.visible = f2 > 0.01; b.flash2.position.set(x, y + S * 0.9, z); b.flash2.scale.setScalar(S * (3.5 + 4 * t2)); b.flash2.material.opacity = f2 * H;
        // the fireball rolls up and cools; embers glow at the foot for a few seconds
        const k = Math.min(1, t / 1.8); b.ball.visible = k < 1; b.ball.position.set(x, y + S * (0.7 + 1.6 * k), z); b.ball.scale.setScalar(S * (1.8 + 2.2 * k)); b.ball.material.opacity = (1 - k) * (1 - k) * H;
        const gk = Math.min(1, t / 4.5); b.glow.visible = gk < 1; b.glow.position.set(x, y + S * 0.35, z); b.glow.scale.setScalar(S * (1.3 + 0.5 * Math.sin(t * 13) * 0.3)); b.glow.material.opacity = 0.55 * (1 - gk) * Math.min(1, t / 0.3) * H;
        // the shock ring racing out along the ground
        const rk = Math.min(1, t / 1.1); b.ring.visible = rk < 1; b.ring.position.set(x, y + 0.3, z); b.ring.scale.setScalar(S * (0.5 + 5.5 * rk)); b.ring.material.opacity = 0.1 * (1 - rk) * (1 - rk) * H;
        // the smoke (skirt and column) is drawn at M, a little over half the flash's scale S: big columns read as close and crowd the view
        // the dust skirt thrown out low
        for (const p of b.skirt) {
          const g = Math.min(1, t / 3); p.s.visible = t > 0.05; p.s.position.set(x + Math.cos(p.a) * M * (0.5 + 3.2 * g), y + M * (0.25 + 0.5 * g), z + Math.sin(p.a) * M * (0.5 + 3.2 * g));
          p.s.scale.setScalar(M * (1.1 + 1.6 * p.grow * g)); p.s.material.opacity = 0.55 * H * Math.min(1, t / 0.2) * (1 - g * g);
        }
        // the column climbs, mushrooms at the top and drifts with the wind
        for (const p of b.column) {
          const u = t - p.delay; if (u <= 0) { p.s.visible = false; continue; }
          const g = Math.min(1, u / 5.2), spread = 0.5 + 1.9 * g * (0.4 + p.up * 0.8);
          p.s.visible = true; p.s.position.set(x + Math.cos(p.a) * p.r * M * spread + p.drift * M * g * 1.5, y + M * (0.1 + 6 * p.up * Math.sqrt(g)), z + Math.sin(p.a) * p.r * M * spread);
          p.s.scale.setScalar(M * (1.2 + 2.8 * p.grow * Math.sqrt(g))); p.s.material.opacity = 0.85 * H * Math.min(1, u / 0.3) * (1 - g * g * g);
        }
      }
      return live;
    },
    get count() { return n; },
    dispose() { scene.remove(group); for (const o of own) o.dispose(); },
  };
}
