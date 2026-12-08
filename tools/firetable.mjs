// Fire table: for each range, the elevation that lands a shot there on flat ground, with time of
// flight, remaining velocity and apex. Standard conditions, no wind, spin on. Task 1.B6.
//   node tools/firetable.mjs [yd ...]      (default 500 1000 1500 2000)
import { fly } from '../core/exterior.js';
import { PLACEHOLDER_ROUND, standardConditions } from '../sim/defaults.js';
import range from '../data/range.js';

const YD = 0.9144;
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

/** @returns {{rangeM:number, elevMin:number, time:number, speed:number, apex:number}[]} */
export function firetable(round, rangesM, conditions = standardConditions(), opts) {
  return rangesM.map((rangeM) => {
    const e = solveElevation(round, rangeM, conditions, opts);
    if (Number.isNaN(e)) return { rangeM, elevMin: NaN, time: NaN, speed: NaN, apex: NaN };   // out of the gun's reach
    const s = shoot(round, e, conditions, opts);
    return { rangeM, elevMin: e / MIN, time: s.time, speed: s.speed, apex: s.apex };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const yds = process.argv.slice(2).map(Number); if (!yds.length) yds.push(500, 1000, 1500, 2000);
  console.log(`Fire table, ${PLACEHOLDER_ROUND.id} (standard day, no wind)`);
  console.log('range yd   elev      time s   v ft/s   apex m');
  for (const r of firetable(PLACEHOLDER_ROUND, yds.map((y) => y * YD))) {
    const m = Math.round(r.elevMin);
    console.log(`${String(Math.round(r.rangeM / YD)).padStart(8)}   ${Math.floor(m / 60)}° ${String(m % 60).padStart(2, '0')}′   ${r.time.toFixed(3).padStart(6)}   ${(r.speed / 0.3048).toFixed(0).padStart(6)}   ${r.apex.toFixed(1).padStart(6)}`);
  }
}
