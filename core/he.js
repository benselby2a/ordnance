// High-explosive burst physics (task 6.L1): blast overpressure by scaled distance, Gurney velocity, a Mott spread of
// fragment sizes, fragment flight through air and a lethal radius. Pure and deterministic (core/dmath.js only).
// Constants come from data/he.js (estimates until the research is checked in).
import { exp, log, pow } from './dmath.js';

const sqrt = Math.sqrt, P0 = 101325, RHO_AIR = 1.2, RHO_STEEL = 7800;

/** Gurney velocity of a cylindrical casing, m/s: sqrt(2E) / sqrt(M/C + 1/2). */
export const gurneyVelocity = (metal, charge, sqrt2E) => sqrt2E / sqrt(metal / charge + 0.5);

/** Free-air side-on blast overpressure in Pa at r metres from w kg of TNT (Kinney-Graham, scaled distance Z = r / w^(1/3)). */
export function blastOverpressure(w, r) {
  const Z = r / pow(w, 1 / 3), a = Z / 4.5, b = Z / 0.048, c = Z / 0.32, d = Z / 1.35;
  return P0 * 808 * (1 + a * a) / (sqrt(1 + b * b) * sqrt(1 + c * c) * sqrt(1 + d * d));
}

/** The distance at which the overpressure falls to `pa` (bisection, so it is exact to the step). */
export function blastRadius(w, pa) {
  let lo = 0.05, hi = 2000;
  if (blastOverpressure(w, lo) < pa) return 0;
  for (let i = 0; i < 60; i++) { const mid = 0.5 * (lo + hi); if (blastOverpressure(w, mid) > pa) lo = mid; else hi = mid; }
  return lo;
}

/**
 * n representative fragments of a shell casing. Mott: the share of fragments heavier than m is exp(-sqrt(m / mu)), so the
 * stratified quantile u gives m = mu (ln(1/u))^2. Each sample stands for `count` real fragments; together they carry
 * share x metal of mass. Returns {v0, frags: [{m, count}], total}.
 */
export function fragmentSet({ metal, charge, mu, share, sqrt2E }, n = 200) {
  const v0 = gurneyVelocity(metal, charge, sqrt2E), frags = [];
  let mass = 0;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, l = log(1 / u), m = mu * l * l; frags.push({ m, count: 1 }); mass += m; }
  const k = (share * metal) / mass;   // real fragments per sample, so the masses add up to the share
  for (const f of frags) f.count = k;
  return { v0, frags, total: k * n };
}

/** A fragment's speed after r metres of air: v0 exp(-rho Cd A r / 2m), with the presented area A = dragArea (m/rho_s)^(2/3). */
export function fragmentSpeed(f, v0, r, dragArea) {
  const A = dragArea * pow(f.m / RHO_STEEL, 2 / 3);
  return v0 * exp(-(RHO_AIR * A * r) / (2 * f.m));
}
export const fragmentEnergy = (f, v0, r, dragArea) => { const v = fragmentSpeed(f, v0, r, dragArea); return 0.5 * f.m * v * v; };

/**
 * How far a man in the open is likely to be put down by fragments: the largest r (m, 1 m steps) where the expected number of
 * lethal fragments on his body area is at least `hits`. The spray is taken as even over a hemisphere (an estimate).
 */
export function lethalRadius(set, { lethalEnergy, casualtyArea, dragArea }, hits = 0.7) {
  let best = 0;
  for (let r = 1; r <= 300; r++) {
    let n = 0;
    for (const f of set.frags) if (fragmentEnergy(f, set.v0, r, dragArea) >= lethalEnergy) n += f.count;
    if (n * casualtyArea / (2 * Math.PI * r * r) >= hits) best = r;
  }
  return best;
}

/** Apparent crater radius (m) of a buried burst. */
export const craterRadius = (w, kPerCbrt) => kPerCbrt * pow(w, 1 / 3);

/** Steel (mild) a fragment of mass m (kg) at speed v (m/s) can pass, in metres: a THOR-style rule of thumb, an estimate (E). */
export const fragmentPenetration = (m, v) => 0.007 * pow(m / 0.0024, 1 / 3) * pow(v / 1000, 1.4);

/**
 * Expected number of fragments that get through a skin of thickness `skinE` (m) and still carry `minEnergy` J, onto a target of
 * presented area `area` (m2) at distance r (m); the spray is taken as even over a hemisphere.
 */
export function fragmentHits(set, { dragArea }, r, area, skinE, minEnergy) {
  let n = 0;
  for (const f of set.frags) {
    const v = fragmentSpeed(f, set.v0, r, dragArea);
    if (0.5 * f.m * v * v >= minEnergy && fragmentPenetration(f.m, v) > skinE) n += f.count;
  }
  return n * area / (2 * Math.PI * r * r);
}
