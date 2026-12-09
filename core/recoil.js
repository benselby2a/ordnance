// Recoil (task 3.L2): docs/physics.md section 5.
//   Free recoil momentum: M V = (m + kg C) v0     (shot plus the gas that follows it, kg ~ 1.5)
//   Recoil: the recoiling mass M against a hydraulic buffer (force K v^2, throttled orifice) and a spring
//   with a preload; gravity along the bore helps recoil when the barrel is raised.
//   Run-out: the spring returns the mass, the buffer damping it with a second coefficient Kr.
// Deterministic (no platform maths). x is metres of recoil, positive backward.
const G0 = 9.80665, DT = 2e-4;

/**
 * @typedef {object} RecoilSystem
 * @property {number} M recoiling mass kg  @property {number} kg gas momentum factor
 * @property {number} F0 spring preload N  @property {number} ks spring rate N/m
 * @property {number} K buffer coefficient on recoil N s2/m2  @property {number} Kr buffer coefficient on run-out
 */

/** Free recoil velocity (m/s) of the recoiling parts for a shot of mass m, muzzle velocity v0 and charge C. */
export const freeRecoilVelocity = (sys, m, v0, C) => ((m + sys.kg * C) * v0) / sys.M;

/**
 * Run one recoil and run-out. `elev` radians. Returns the full time history.
 * @returns {{maxRecoil:number, tMax:number, tReturn:number, V0:number, inBattery:boolean, t:number[], x:number[]}}
 */
export function recoil(sys, { m, v0, C, elev = 0, sample = 25 }) {
  const V0 = freeRecoilVelocity(sys, m, v0, C), gAxial = G0 * sinSmall(elev);
  const acc = (x, v) => {
    const buf = v >= 0 ? sys.K * v * v : -sys.Kr * v * v;       // opposes the motion either way
    return (-buf - (sys.F0 + sys.ks * x) + sys.M * gAxial) / sys.M;   // the spring pushes forward; gravity along the bore helps recoil
  };
  let x = 0, v = V0, t = 0, maxRecoil = 0, tMax = 0, tReturn = NaN, n = 0, out = false;
  const T = [], X = [];
  while (t < 5) {
    const a1 = acc(x, v), v2 = v + 0.5 * DT * a1, a2 = acc(x + 0.5 * DT * v, v2), v3 = v + 0.5 * DT * a2, a3 = acc(x + 0.5 * DT * v2, v3), v4 = v + DT * a3, a4 = acc(x + DT * v3, v4);
    const nx = x + (DT / 6) * (v + 2 * v2 + 2 * v3 + v4), nv = v + (DT / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
    if (n++ % sample === 0) { T.push(t); X.push(x); }
    x = nx; v = nv; t += DT;
    if (x > maxRecoil) { maxRecoil = x; tMax = t; }
    if (v < 0) out = true;
    if (x <= 0 && out) { x = 0; tReturn = t; break; }                  // back in battery
    if (out && v >= 0 && x > 0) { tReturn = NaN; break; }              // stuck out: the spring cannot return it
  }
  T.push(t); X.push(0);
  return { maxRecoil, tMax, tReturn, V0, inBattery: Number.isFinite(tReturn), t: T, x: X };
}
function sinSmall(e) { return e - (e * e * e) / 6 + (e * e * e * e * e) / 120; }   // the gun never rises past 15 degrees

/** Fit K so the recoil at level elevation is `length`, and Kr so the run-out takes `returnTime`. Bisections. */
export function fitRecoil(sys, shot, { length, returnTime }) {
  let lo = 1, hi = 1e5;
  for (let i = 0; i < 50; i++) { const K = Math.sqrt(lo * hi); (recoil({ ...sys, K }, shot).maxRecoil > length ? (lo = K) : (hi = K)); }
  const K = Math.sqrt(lo * hi);
  lo = 1; hi = 1e5;
  for (let i = 0; i < 50; i++) { const Kr = Math.sqrt(lo * hi); const r = recoil({ ...sys, K, Kr }, shot); (!r.inBattery || r.tReturn > returnTime ? (hi = Kr) : (lo = Kr)); }
  return { ...sys, K, Kr: Math.sqrt(lo * hi) };
}
