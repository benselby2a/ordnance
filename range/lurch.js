// How a struck vehicle reacts (cosmetic): it is knocked back along the line of the shot, its tracks skid to a stop and it stays there; the hull
// rocks away from the gun once and settles level without bouncing, and squashes briefly along the line of the blow, as if the plate had buckled.
// update(dt) returns true while anything is still moving, and `matrix` is the transform for everything that belongs to the vehicle.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

export function createLurch() {
  const s = { x: 0, vx: 0, th: 0, w: 0, q: 0, vq: 0 }, moved = new THREE.Vector3(), dir = new THREE.Vector3(1, 0, 0), pivot = new THREE.Vector3(), axis = new THREE.Vector3(), matrix = new THREE.Matrix4();
  const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), qt = new THREE.Quaternion();
  const SKID = 12, FURTHEST = 0.6;   // how hard the tracks grip (m/s2), and how far blow upon blow can move it in all (m)
  const KT = 40, CT = 12.6, KQ = 900, CQ = 60;   // rock and buckle: spring, and damping enough that neither swings past where it began
  let live = false;
  function compose() {
    // translate to the pivot, rock about the ground line, squash along the shot, translate back, then slide along the shot
    axis.crossVectors(UP, dir).normalize(); qt.setFromAxisAngle(axis, s.th);
    const sq = 1 - s.q, sc = { x: 1 + (sq - 1) * Math.abs(dir.x), y: 1, z: 1 + (sq - 1) * Math.abs(dir.z) };
    m1.makeTranslation(-pivot.x, -pivot.y, -pivot.z); matrix.copy(m1);
    m2.makeScale(sc.x, sc.y, sc.z); matrix.premultiply(m2);
    m2.makeRotationFromQuaternion(qt); matrix.premultiply(m2);
    m2.makeTranslation(pivot.x + moved.x + dir.x * s.x, pivot.y, pivot.z + moved.z + dir.z * s.x); matrix.premultiply(m2);
  }
  return {
    matrix, get active() { return live; }, get state() { return s; }, /** How far earlier blows have moved it (m). */ get moved() { return moved; },
    /** A blow: `d` the direction the shell was travelling (horizontal part used), `about` the point on the ground under the vehicle, `power` about 0.3 (ricochet) to 2.5 (a penetrating big round). */
    kick(d, about, power = 1) {
      moved.addScaledVector(dir, s.x); s.x = s.vx = 0;   // it starts from wherever the last blow left it
      dir.set(d.x, 0, d.z); if (dir.lengthSq() < 1e-8) dir.set(0, 0, -1); dir.normalize(); pivot.copy(about);
      const p = Math.min(2.5, Math.max(0.2, power));
      s.vx = 2 * Math.sqrt(p * Math.max(0, 1 - moved.length() / FURTHEST)); s.w += 0.75 * p; s.vq += 3.2 * p; live = true; compose();
    },
    update(dt) {
      if (!live) return false;
      dt = Math.min(0.03, dt);
      for (let i = 0, n = Math.ceil(dt / 0.005); i < n; i++) {   // a few small steps keep the stiff squash spring stable
        const h = dt / n;
        s.vx = Math.max(0, s.vx - SKID * h); s.x += s.vx * h;
        s.w += (-KT * s.th - CT * s.w) * h; s.th += s.w * h;
        s.vq += (-KQ * s.q - CQ * s.vq) * h; s.q += s.vq * h;
      }
      compose();
      if (s.vx === 0 && Math.abs(s.th) < 0.0004 && Math.abs(s.w) < 0.004 && Math.abs(s.q) < 0.0004) { s.th = s.w = s.q = s.vq = 0; live = false; compose(); return false; }
      return true;
    },
    reset() { s.x = s.vx = s.th = s.w = s.q = s.vq = 0; moved.set(0, 0, 0); live = false; matrix.identity(); },
  };
}
