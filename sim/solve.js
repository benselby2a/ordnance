// Finding the elevation that lands a shot at a range on flat ground, shared by the fire-table tool and the
// sight graticule (the marks must come from the same physics the shot flies with).
import { fly } from '../core/exterior.js';
import { standardConditions } from './defaults.js';
import range from '../data/range.js';

export const MIN = Math.PI / (180 * 60);   // one minute of arc, rad

/** Range on flat ground (m, horizontal, from the trunnion) and the flight, for one elevation. */
export function shoot(round, elevation, conditions = standardConditions(), opts = {}) {
  const v = round.muzzleVelocity, ce = Math.cos(elevation);
  const f = fly(round, { pos: [0, 0, 0], vel: [v * ce, v * Math.sin(elevation), 0] }, conditions, { baseHeight: range.trunnionHeight.v, ...opts });
  const h = f.impact;
  if (!h) return { range: NaN, time: NaN, speed: NaN, apex: NaN };
  let apex = 0; for (let i = 1; i < f.r.length; i += 3) if (f.r[i] > apex) apex = f.r[i];
  return { range: Math.hypot(h.pos[0], h.pos[2]), time: h.t, speed: Math.hypot(...h.vel), apex };
}

/**
 * Elevation (rad) that lands at `rangeM` metres on flat ground, or NaN if the gun cannot reach it.
 * Secant iteration from the vacuum estimate (about five flights); bisection if that fails to settle.
 */
export function solveElevation(round, rangeM, conditions, opts) {
  const lim = [-5 * Math.PI / 180, 15 * Math.PI / 180];
  const f = (e) => shoot(round, e, conditions, opts).range - rangeM;
  let e0 = 0.5 * Math.asin(Math.min(1, 9.80665 * rangeM / (round.muzzleVelocity * round.muzzleVelocity))), f0 = f(e0);
  let e1 = e0 * 1.05 + 1e-4, f1 = f(e1);
  for (let i = 0; i < 14 && Math.abs(f1) > 1e-4; i++) {
    if (f1 === f0) break;
    const e2 = e1 - f1 * (e1 - e0) / (f1 - f0);
    if (!(e2 > lim[0] && e2 < lim[1])) break;
    e0 = e1; f0 = f1; e1 = e2; f1 = f(e1);
  }
  if (Math.abs(f1) <= 1e-4) return e1;
  let lo = lim[0], hi = lim[1];   // fall back to bisection between the gun's limits
  if (!(f(hi) >= 0) || f(lo) > 0) return NaN;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (f(mid) < 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
