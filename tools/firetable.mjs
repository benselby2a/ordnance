// Fire table: for each range, the elevation that lands a shot there on flat ground, with time of
// flight, remaining velocity and apex. Standard conditions, no wind, spin on. Task 1.B6.
//   node tools/firetable.mjs [yd ...]      (default 500 1000 1500 2000)
import { PLACEHOLDER_ROUND, standardConditions } from '../sim/defaults.js';
import { shoot, solveElevation, MIN } from '../sim/solve.js';

export { MIN, shoot, solveElevation };
const YD = 0.9144;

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
