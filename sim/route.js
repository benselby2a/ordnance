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

/**
 * Where the target is, as offsets from its starting place in the ballistic frame: dx along the range (positive away from the gun),
 * dz across it (to the right). `r` = {speed, dir, course: 'across'|'along', kind: 'fro'|'once'|'weave'}. A weave sways toward and away from the
 * gun while it crosses (up to 8 m each way), so the range keeps changing.
 */
export function routeOffset(t, r, half = ROUTE_HALF) {
  const s = routeZ(t, r.speed, r.dir, half, r.kind === 'once'), sway = r.kind === 'weave' ? 8 * Math.sin(s / half * Math.PI * 1.5) : 0;
  return r.course === 'along' ? { dx: s, dz: sway } : { dx: sway, dz: s };
}

/**
 * A disabled vehicle rolls on and slows evenly to a stop. `c` = {t0 (s, when it was hit), p0 {dx,dz} (where), ux, uz (unit direction it was
 * going), v (m/s then), T (s to stop)}. Returns its offsets at time t (t >= c.t0).
 */
export function coastOffset(c, t) {
  const tau = Math.max(0, Math.min(t - c.t0, c.T)), d = c.v * tau - c.v * tau * tau / (2 * c.T);
  return { dx: c.p0.dx + c.ux * d, dz: c.p0.dz + c.uz * d };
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
