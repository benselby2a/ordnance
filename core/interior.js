// Inside the barrel (task 3.L1): the single-chamber model of docs/physics.md section 4.
//   Noble-Abel energy balance, Lagrange gradient, linear (Vieille, n = 1) burn rate on a neutral grain.
// Deterministic: fixed 10 microsecond RK4, no platform maths (core/ rules). SI units throughout.

/**
 * @typedef {object} Charge
 * @property {number} C charge mass kg  @property {number} F force constant J/kg  @property {number} eta covolume m3/kg
 * @property {number} delta propellant density kg/m3  @property {number} gamma ratio of specific heats
 * @property {number} k burn constant 1/(Pa s) (dz/dt = k p)  @property {number} startP shot-start pressure Pa
 * @typedef {object} Barrel
 * @property {number} Vc chamber volume m3  @property {number} A bore area m2  @property {number} travel shot travel m
 * @property {number} Eloss fraction of the shot's kinetic energy lost to heat, friction and engraving (E_loss / (m_e v^2 / 2))
 */

const DT = 1e-5;   // the igniter has burnt 0.2% of the charge at t = 0 (pressure is zero until some burns)

function derivs(s, ch, br, m) {
  const [x, v, z] = s;
  const me = m + ch.C / 3, vol = br.Vc + br.A * x - (ch.C / ch.delta) * (1 - z) - ch.eta * ch.C * z;
  const p = Math.max(0, (ch.F * ch.C * z - (ch.gamma - 1) * (1 + br.Eloss) * 0.5 * me * v * v) / vol);
  const pBase = p / (1 + ch.C / (3 * m));
  const moving = v > 0 || pBase >= ch.startP;
  return { p, pBase, d: [moving ? v : 0, moving ? br.A * pBase / m : 0, z < 1 ? Math.min(ch.k * p, (1 - z) / DT) : 0] };
}

/**
 * Fire the charge. `wear` (0..1) adds chamber volume; `tempK` scales the burn rate (powder temperature).
 * @returns {{mv:number, pMax:number, pBreechMax:number, tBarrel:number, burnt:number, curve:{t:number[],x:number[],v:number[],p:number[]}}}
 */
export function fireInterior(m, ch, br, { sample = 50, chargeTempC = 15, tRefC = 15, kT = 0.004, extraVc = 0 } = {}) {
  const c = { ...ch, k: ch.k * (1 + kT * (chargeTempC - tRefC)) }, b = { ...br, Vc: br.Vc + extraVc };
  let s = [0, 0, 0.002], t = 0, pMax = 0, pBreechMax = 0, n = 0;
  const curve = { t: [], x: [], v: [], p: [] };
  while (s[0] < b.travel && t < 0.05) {
    const k1 = derivs(s, c, b, m);
    const mid = (a, d, h) => a.map((q, i) => q + h * d[i]);
    const k2 = derivs(mid(s, k1.d, DT / 2), c, b, m), k3 = derivs(mid(s, k2.d, DT / 2), c, b, m), k4 = derivs(mid(s, k3.d, DT), c, b, m);
    if (k1.p > pMax) pMax = k1.p;
    const pb = k1.pBase * (1 + c.C / (2 * m)); if (pb > pBreechMax) pBreechMax = pb;
    if (n++ % sample === 0) { curve.t.push(t); curve.x.push(s[0]); curve.v.push(s[1]); curve.p.push(k1.p); }
    s = s.map((q, i) => q + (DT / 6) * (k1.d[i] + 2 * k2.d[i] + 2 * k3.d[i] + k4.d[i]));
    if (s[2] > 1) s[2] = 1;
    t += DT;
  }
  return { mv: s[1], pMax, pBreechMax, tBarrel: t, burnt: s[2], curve };
}

/**
 * Fit the burn constant k and the force constant F so the muzzle velocity and peak pressure match the data sheet.
 * Two nested bisections (velocity rises with F; peak pressure rises with k). Returns a charge with k and F set.
 */
export function calibrate(m, ch, br, { mv, pMax }) {
  let c = { ...ch };
  for (let outer = 0; outer < 14; outer++) {
    let lo = 1e-11, hi = 1e-4;                                   // k: bisect (log scale) until the peak pressure matches
    for (let i = 0; i < 40; i++) { const k = Math.sqrt(lo * hi); (fireInterior(m, { ...c, k }, br).pMax < pMax ? (lo = k) : (hi = k)); }
    c.k = Math.sqrt(lo * hi);
    let fl = 3e5, fh = 3e6;                                      // F: bisect until the muzzle velocity matches
    for (let i = 0; i < 40; i++) { const F = (fl + fh) / 2; (fireInterior(m, { ...c, F }, br).mv < mv ? (fl = F) : (fh = F)); }
    c.F = (fl + fh) / 2;
    const r = fireInterior(m, c, br);
    if (Math.abs(r.mv / mv - 1) < 1e-4 && Math.abs(r.pMax / pMax - 1) < 1e-3) break;
  }
  return c;
}
