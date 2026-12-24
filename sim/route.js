// A target's route across the range: it drives to and fro along the line across the field of fire (ballistic z, to the right), turning
// round at each end. Pure and deterministic. `once` drives one way and stops at the end of the route. `speed` in m/s (>= 0), `dir` +1 starts moving right, -1 starts moving left.

export const ROUTE_HALF = 30;   // m each side of the middle

/** Lateral offset (m) at time t seconds after the target set off from the middle. */
export function routeZ(t, speed, dir = 1, half = ROUTE_HALF, once = false) {
  if (!(speed > 0)) return 0;
  if (once) return Math.max(-half, Math.min(half, (dir >= 0 ? 1 : -1) * speed * t));   // one pass: from the middle to the end of the route, then stops
  const P = 4 * half, x = (((dir >= 0 ? 1 : -1) * speed * t + half) % P + P) % P;   // phase along the triangle wave, zero offset at x = half
  return x <= 2 * half ? x - half : 3 * half - x;
}

export const TURN_R = 8;   // m: the radius a vehicle steers round at the end of its run

// The path along the route, at distance u from the middle of the near leg: lateral position, offset from the near leg (positive = away from the gun / out to the side) and
// the direction of travel in those two. A racetrack: a straight leg across the field of fire, a half-circle turn, the straight leg back on a parallel lane, a turn the other way.
function trackAt(u0, half, r) {
  const L = 2 * half, A = Math.PI * r, P = 2 * L + 2 * A, u = ((u0 % P) + P) % P;
  if (u < L) return { lat: -half + u, off: 0, tl: 1, to: 0 };
  if (u < L + A) { const f = (u - L) / r; return { lat: half + r * Math.sin(f), off: r * (1 - Math.cos(f)), tl: Math.cos(f), to: Math.sin(f) }; }
  if (u < 2 * L + A) return { lat: half - (u - L - A), off: 2 * r, tl: -1, to: 0 };
  const f = (u - 2 * L - A) / r; return { lat: -half - r * Math.sin(f), off: r * (1 + Math.cos(f)), tl: -Math.cos(f), to: -Math.sin(f) };
}

const weaveAt = (d, side = 1) => { const k = Math.min(1, d / 40); return (side < 0 ? -1 : 1) * ADVANCE.sway * k * k * (3 - 2 * k) * Math.sin(2 * Math.PI * d / ADVANCE.wave); };

/**
 * Where the target is, as offsets from its starting place in the ballistic frame: dx along the range (positive away from the gun),
 * dz across it (to the right), and `yaw` (degrees, the Panzer convention: 0 = nose to the gun) it is steering at. `r` = {speed, dir, course: 'across'|'along', kind: 'fro'|'once'|'weave'|'advance', sway: +1|-1}.
 * 'fro' drives a racetrack: along the leg, round a turn of radius TURN_R, back on the next lane. A weave sways toward and away from the
 * gun while it crosses (up to 8 m each way), so the range keeps changing. An 'advance' drives one way, as 'once' does, snaking from side to side as it comes:
 * it sets off straight and the weave grows over the first stretch. `sway` is the side it swings to first.
 */
export const ADVANCE = { sway: 7.2, wave: 115 };   // m: how far an advancing vehicle swings each side of its line, and the length of one full weave (a heading of up to about 21 degrees: gentle enough to lead)
export const ONCE_HALF = 1000;   // m: a one-way run (an advance on the gun) keeps going this far from where it started, past the hold line from the longest mission range
export function routeOffset(t, r, half = ROUTE_HALF) {
  const oneWay = r.kind === 'once' || r.kind === 'advance';
  if (oneWay) half = Math.max(half, ONCE_HALF);
  const sg = r.dir >= 0 ? 1 : -1, along = r.course === 'along';
  const at = (tt) => {
    let lat, off, tl, to;
    if (r.kind === 'fro' && r.speed > 0) { const k = trackAt(r.speed * tt + half, half, TURN_R); lat = sg * k.lat; off = k.off; tl = sg * k.tl; to = k.to; }
    else {
      lat = routeZ(tt, r.speed, r.dir, half, oneWay);
      off = r.kind === 'weave' ? 8 * Math.sin(lat / half * Math.PI * 1.5) : r.kind === 'advance' ? weaveAt(Math.max(0, r.speed * tt), r.sway) : 0;
      tl = sg;
      to = 0;
    }
    return along ? { dx: lat + 0, dz: off, ux: tl, uz: to } : { dx: off, dz: lat, ux: to, uz: tl };
  };
  const p = at(t);
  let ux = p.ux, uz = p.uz;
  if ((r.kind === 'weave' || r.kind === 'advance') && r.speed > 0) {
    const a = at(t + 0.05), b = at(t - 0.05), n = Math.hypot(a.dx - b.dx, a.dz - b.dz);
    if (n > 1e-9) { ux = (a.dx - b.dx) / n; uz = (a.dz - b.dz) / n; }
  }
  return { dx: p.dx, dz: p.dz, yaw: Math.atan2(-uz, -ux) * 180 / Math.PI };
}

/**
 * A disabled vehicle rolls on and slows evenly to a stop. `c` = {t0 (s, when it was hit), p0 {dx,dz} (where), ux, uz (unit direction it was
 * going), v (m/s then), T (s to stop)}. Returns its offsets at time t (t >= c.t0).
 */
export function coastOffset(c, t) {
  const tau = Math.max(0, Math.min(t - c.t0, c.T)), d = c.v * tau - c.v * tau * tau / (2 * c.T);
  return { dx: c.p0.dx + c.ux * d, dz: c.p0.dz + c.uz * d, yaw: Math.atan2(-c.uz, -c.ux) * 180 / Math.PI };
}

/** Lateral speed (m/s, signed) at time t: for the lead, and to know which way it faces. */
export function routeVz(t, speed, dir = 1, half = ROUTE_HALF) {
  if (!(speed > 0)) return 0;
  const P = 4 * half, x = (((dir >= 0 ? 1 : -1) * speed * t + half) % P + P) % P;
  return (x <= 2 * half ? 1 : -1) * (dir >= 0 ? 1 : -1) * speed;
}

/** The lead a gunner must lay off: the angle (rad) the target moves across during the flight, at this range. */
export const leadAngle = (dz, rangeM) => Math.atan2(dz, rangeM);

export const MPH = 0.44704;
