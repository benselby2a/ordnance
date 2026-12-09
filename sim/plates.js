// Armour plates in the ballistic frame (task 4.A1): where a flight meets a plate, and what the armour model says.
// A plate stands at range D (x), offset z, on the ground, `width` wide and `height` tall, leaning back by `slope`
// (top further from the gun) and turned by `yaw` about the vertical. Pure and deterministic.
import { sin, cos, atan2, pow } from '../core/dmath.js';
import { hit as armourHit } from '../core/penetration.js';

const sqrt = Math.sqrt, DEG = Math.PI / 180;

/** @param {{id:string, range:number, z?:number, width:number, height:number, e:number, slope?:number, yaw?:number, faceHardened?:boolean}} s  (angles in degrees, metres) */
export function makePlate(s, groundY = 0) {
  const sl = (s.slope ?? 0) * DEG, ya = (s.yaw ?? 0) * DEG;
  // unit normal facing the gun, tangent along the plate's width, and the up-slope direction
  const n = [-cos(sl) * cos(ya), sin(sl), -cos(sl) * sin(ya)];
  const t1 = [-sin(ya), 0, cos(ya)];
  const t2 = [n[1] * t1[2] - n[2] * t1[1], n[2] * t1[0] - n[0] * t1[2], n[0] * t1[1] - n[1] * t1[0]];   // n x t1, pointing up the plate
  const up = t2[1] < 0 ? t2.map((q) => -q) : t2;
  const c = [s.range + (s.height / 2) * up[0], groundY + (s.height / 2) * up[1], (s.z ?? 0) + (s.height / 2) * up[2]];
  return { ...s, slope: s.slope ?? 0, yaw: s.yaw ?? 0, n, t1, up, c, faceHardened: !!s.faceHardened, groundY };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * The first plate a flight meets. `flight` has r (x,y,z per sample), v, t. Returns null or
 * {plate, i, f, pos, vel, t, u, w, theta} with the segment index i, fraction f along it, the local position on the plate
 * (u across, w up the slope) and the obliquity theta from the normal.
 */
export function firstPlateHit(flight, plates) {
  const n = flight.t.length;
  for (let i = 0; i + 1 < n; i++) {
    let best = null;
    for (const p of plates) {
      const a = [flight.r[3 * i], flight.r[3 * i + 1], flight.r[3 * i + 2]], b = [flight.r[3 * i + 3], flight.r[3 * i + 4], flight.r[3 * i + 5]];
      const da = dot(p.n, [a[0] - p.c[0], a[1] - p.c[1], a[2] - p.c[2]]), db = dot(p.n, [b[0] - p.c[0], b[1] - p.c[1], b[2] - p.c[2]]);
      if (!(da > 0 && db <= 0)) continue;
      const f = da / (da - db), pos = [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2])];
      const rel = [pos[0] - p.c[0], pos[1] - p.c[1], pos[2] - p.c[2]], u = dot(rel, p.t1), w = dot(rel, p.up);
      if (Math.abs(u) > p.width / 2 || Math.abs(w) > p.height / 2) continue;
      if (!best || f < best.f) {
        const vel = [0, 1, 2].map((k) => flight.v[3 * i + k] + f * (flight.v[3 * i + 3 + k] - flight.v[3 * i + k]));
        const sp = sqrt(dot(vel, vel));
        const cosT = Math.min(1, Math.abs(dot(vel, p.n)) / sp);
        best = { plate: p, i, f, pos, vel, t: flight.t[i] + f * (flight.t[i + 1] - flight.t[i]), u, w, theta: atan2(sqrt(1 - cosT * cosT), cosT) };
      }
    }
    if (best) return best;
  }
  return null;
}

/** The armour model's verdict, and the state the shot leaves with (null velocity if it stays). */
export function resolveHit(model, penetrator, h) {
  const speed = sqrt(dot(h.vel, h.vel)), p = h.plate;
  const r = armourHit(model, penetrator, { e: p.e, faceHardened: p.faceHardened }, speed, h.theta);
  let out = null;
  if (r.outcome === 'perforated') { const k = r.vResidual / speed; out = h.vel.map((q) => q * k); }
  else if (r.outcome === 'ricochet') { const d2 = 2 * dot(h.vel, p.n); out = [h.vel[0] - d2 * p.n[0], h.vel[1] - d2 * p.n[1], h.vel[2] - d2 * p.n[2]].map((q) => q * 0.6); }
  return { ...r, speed, theta: h.theta, u: h.u, w: h.w, pos: h.pos, vel: h.vel, t: h.t, out, plateId: p.id };
}
