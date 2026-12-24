// Spent brass cases thrown out of the breech, flown and settled with simple rigid-body physics (render frame, y up, metres, seconds):
// gravity, a bounce on sand that loses most of its energy, sliding and rolling friction, a lying case rolling along on its side, and
// contact with cases already on the ground (a case lands on a heap, rolls off it, or nests against it). Pure maths on THREE vectors,
// so it runs in Node tests; the same inputs always give the same flight.
import * as THREE from 'three';

export const CASE = { length: 0.3, radius: 0.031, mass: 0.42 };   // the 6-pounder's brass case: 57 mm bore, about 300 mm long
const G = 9.81, E_SAND = 0.18, MU_SLIDE = 0.55, ROLL_DECEL = 1.1, DT = 1 / 120;

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _u = new THREE.Vector3(0, 1, 0);

/** The closest points of two segments p1 + s u1 (|s| <= h) and p2 + t u2 (|t| <= h); returns the separation vector (from 1 to 2) and fills c1, c2. */
function closest(p1, u1, p2, u2, h, c1, c2) {
  const w = _d.copy(p1).sub(p2), b = u1.dot(u2), d = u1.dot(w), e = u2.dot(w), den = 1 - b * b;
  let s = den > 1e-9 ? (b * e - d) / den : 0, t = den > 1e-9 ? (e - b * d) / den : e;
  s = Math.max(-h, Math.min(h, s)); t = b * s + e; t = Math.max(-h, Math.min(h, t)); s = b * t - d; s = Math.max(-h, Math.min(h, s));
  c1.copy(p1).addScaledVector(u1, s); c2.copy(p2).addScaledVector(u2, t); return c2.clone().sub(c1);
}

/**
 * Fly one case from a throw. start: {pos, quat, vel (m/s), spin (rad/s, world)}; groundAt(x, z); others: [{pos: Vector3, axis: Vector3}] cases at rest.
 * Returns {t: Float32Array of frame times, p: Float32Array (x,y,z per frame), q: Float32Array (x,y,z,w per frame), rest: {pos, axis, quat}}.
 */
export function flyCase(start, groundAt, others = []) {
  const pos = start.pos.clone(), vel = start.vel.clone(), q = start.quat.clone(), w = start.spin.clone(), L2 = CASE.length / 2, r = CASE.radius;
  const ts = [], ps = [], qs = []; let step = 0, calm = 0;
  const axis = new THREE.Vector3(), push = new THREE.Vector3(), c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), oa = new THREE.Vector3(), op = new THREE.Vector3();
  const record = () => { ts.push(step * DT); ps.push(pos.x, pos.y, pos.z); qs.push(q.x, q.y, q.z, q.w); };
  record();
  while (step < 120 * 7) {
    step++;
    pos.addScaledVector(vel, DT); pos.y -= 0.5 * G * DT * DT; vel.y -= G * DT;
    axis.set(0, 0, 1).applyQuaternion(q);
    // spin: rotate the case by its angular velocity
    const wl = w.length(); if (wl > 1e-6) { _q.setFromAxisAngle(_a.copy(w).divideScalar(wl), wl * DT); q.premultiply(_q).normalize(); axis.set(0, 0, 1).applyQuaternion(q); }
    // the ground: the lowest point of the cylinder is its centre less (r sin + L/2 |cos|) with respect to the axis tilt
    const gy = groundAt(pos.x, pos.z), tiltCos = Math.abs(axis.y), reach = r * Math.sqrt(Math.max(0, 1 - tiltCos * tiltCos)) + L2 * tiltCos;
    let contact = false;
    if (pos.y - reach < gy) {
      contact = true; pos.y = gy + reach;
      if (vel.y < 0) {
        const vn = -vel.y;
        vel.y = vn > 0.5 ? vn * E_SAND : 0;
        const slow = Math.min(1, MU_SLIDE * (1 + E_SAND) * vn / Math.max(1e-6, Math.hypot(vel.x, vel.z)));
        vel.x *= 1 - slow;
        vel.z *= 1 - slow;
        w.multiplyScalar(vn > 1 ? 0.55 : 0.9);
      }
      // a tilted case falls over onto its side: turn the axis toward the horizontal
      if (tiltCos > 0.03) {
        const side = _b.crossVectors(axis, _u);
        if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
        { side.normalize(); const ang = Math.asin(Math.min(1, tiltCos)) * Math.min(1, 9 * DT); _q.setFromAxisAngle(side, axis.y > 0 ? -ang : ang); q.premultiply(_q).normalize(); }
      }
      // on its side it rolls across the axis and slides along it; sand takes the energy
      const ax = _a.set(axis.x, 0, axis.z); const al = ax.length();
      if (al > 1e-6) {
        ax.divideScalar(al); const along = vel.x * ax.x + vel.z * ax.z, perp = _b.set(vel.x - ax.x * along, 0, vel.z - ax.z * along), pl = perp.length();
        const slide = Math.min(Math.abs(along), MU_SLIDE * G * DT) * Math.sign(along), roll = Math.min(pl, ROLL_DECEL * DT);
        vel.x -= ax.x * slide; vel.z -= ax.z * slide; if (pl > 1e-6) { vel.x -= perp.x / pl * roll; vel.z -= perp.z / pl * roll; }
      }
      w.multiplyScalar(0.96);
    }
    // cases already lying there
    for (const o of others) {
      if (Math.abs(o.pos.x - pos.x) > 0.5 || Math.abs(o.pos.z - pos.z) > 0.5 || Math.abs(o.pos.y - pos.y) > 0.5) continue;
      const sep = closest(pos, axis, o.pos, oa.copy(o.axis), L2, c1, c2), dist = sep.length();
      if (dist < 2 * r && dist > 1e-6) {
        sep.divideScalar(dist); push.copy(sep).multiplyScalar(dist - 2 * r);   // move apart (sep points from this case to the other)
        pos.add(push); const vn = vel.dot(sep);
        if (vn > 0) { vel.addScaledVector(sep, -(1 + 0.15) * vn); vel.x *= 0.6; vel.z *= 0.6; w.multiplyScalar(0.5); }
        vel.x *= 0.93; vel.z *= 0.93;   // resting on another case: brass on brass grips, a heap does not roll apart
        contact = true;
      }
    }
    if (pos.y < gy) pos.y = gy + 0.5 * r;   // never below the ground
    if (step % 2 === 0) record();
    const speed = vel.length(); calm = contact && speed < 0.03 && w.length() < 0.5 ? calm + 1 : 0;
    if (calm > 40) break;
  }
  axis.set(0, 0, 1).applyQuaternion(q); record();
  return { t: Float32Array.from(ts), p: Float32Array.from(ps), q: Float32Array.from(qs), rest: { pos: pos.clone(), axis: axis.clone(), quat: q.clone() } };
}

/** Pose at time t along a flight (clamped): writes position and quaternion. */
export function poseAt(flight, t, outPos, outQuat) {
  const T = flight.t, n = T.length; let i = 0;
  if (t >= T[n - 1]) i = n - 2; else { let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; } i = lo; }
  const f = Math.max(0, Math.min(1, (t - T[i]) / ((T[i + 1] - T[i]) || 1)));
  outPos.set(flight.p[3 * i] + f * (flight.p[3 * i + 3] - flight.p[3 * i]), flight.p[3 * i + 1] + f * (flight.p[3 * i + 4] - flight.p[3 * i + 1]),
    flight.p[3 * i + 2] + f * (flight.p[3 * i + 5] - flight.p[3 * i + 2]));
  _q.fromArray(flight.q, 4 * i); outQuat.fromArray(flight.q, 4 * i + 4); outQuat.copy(_q.slerp(outQuat, f)); return outQuat;
}
export const duration = (flight) => flight.t[flight.t.length - 1];
