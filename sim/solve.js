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

/** Elevation (rad) that lands at `rangeM` metres, by bisection between 0 and 15 degrees. */
export function solveElevation(round, rangeM, conditions, opts) {
  let lo = -5 * Math.PI / 180, hi = 15 * Math.PI / 180;   // the gun's limits
  if (!(shoot(round, hi, conditions, opts).range >= rangeM) || shoot(round, lo, conditions, opts).range > rangeM) return NaN;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (shoot(round, mid, conditions, opts).range < rangeM) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

