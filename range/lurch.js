// How a struck vehicle reacts (cosmetic): it is shoved back along the line of the shot and rolls forward again on its suspension, rocks
// away from the gun on its tracks, and the hull squashes briefly along the line of the blow, as if the plate had buckled. Three damped
// springs; update(dt) returns true while any is still moving, and `matrix` is the transform for everything that belongs to the vehicle.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

export function createLurch() {
  const s = { x: 0, vx: 0, th: 0, w: 0, q: 0, vq: 0 }, dir = new THREE.Vector3(1, 0, 0), pivot = new THREE.Vector3(), axis = new THREE.Vector3(), matrix = new THREE.Matrix4();
  const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), qt = new THREE.Quaternion();
  const K = 14, C = 5.5, KT = 60, CT = 5.5, KQ = 900, CQ = 24;   // slide, rock, buckle: spring and damping
  let live = false;
  function compose() {
    // translate to the pivot, rock about the ground line, squash along the shot, translate back, then slide along the shot
    axis.crossVectors(UP, dir).normalize(); qt.setFromAxisAngle(axis, s.th);
    const sq = 1 - s.q, sc = { x: 1 + (sq - 1) * Math.abs(dir.x), y: 1, z: 1 + (sq - 1) * Math.abs(dir.z) };
    m1.makeTranslation(-pivot.x, -pivot.y, -pivot.z); matrix.copy(m1);
    m2.makeScale(sc.x, sc.y, sc.z); matrix.premultiply(m2);
    m2.makeRotationFromQuaternion(qt); matrix.premultiply(m2);
    m2.makeTranslation(pivot.x + dir.x * s.x, pivot.y, pivot.z + dir.z * s.x); matrix.premultiply(m2);
  }
  return {
    matrix, get active() { return live; }, get state() { return s; },
    /** A blow: `d` the direction the shell was travelling (horizontal part used), `about` the point on the ground under the vehicle, `power` about 0.3 (ricochet) to 2.5 (a penetrating big round). */
    kick(d, about, power = 1) {
      dir.set(d.x, 0, d.z); if (dir.lengthSq() < 1e-8) dir.set(0, 0, -1); dir.normalize(); pivot.copy(about);
      const p = Math.min(2.5, Math.max(0.2, power));
      s.vx += 2.6 * p; s.w += 0.55 * p; s.vq += 2.4 * p; live = true; compose();
    },
    update(dt) {
      if (!live) return false;
      dt = Math.min(0.03, dt);
      for (let i = 0, n = Math.ceil(dt / 0.005); i < n; i++) {   // a few small steps keep the stiff squash spring stable
        const h = dt / n;
        s.vx += (-K * s.x - C * s.vx) * h; s.x += s.vx * h;
        s.w += (-KT * s.th - CT * s.w) * h; s.th += s.w * h;
        s.vq += (-KQ * s.q - CQ * s.vq) * h; s.q += s.vq * h;
      }
      compose();
      if (Math.abs(s.x) < 0.0008 && Math.abs(s.vx) < 0.004 && Math.abs(s.th) < 0.0004 && Math.abs(s.w) < 0.004 && Math.abs(s.q) < 0.0004) { this.reset(); return false; }
      return true;
    },
    reset() { s.x = s.vx = s.th = s.w = s.q = s.vq = 0; live = false; matrix.identity(); },
  };
}
