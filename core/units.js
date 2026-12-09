// Unit conversions. SI inside core/ and sim/; period units only at the edges.
// Exact factors are listed in docs/conventions.md (Units). Task 1.B1.

const LB = 0.45359237;          // international pound, kg (1959 agreement)
const LBF = 4.4482216152605;    // pound-force, N (lb x standard gravity 9.80665, exact)
const IN = 0.0254;              // m

// Factor to multiply a value in the named unit by, to get SI.
const FACTOR = {
  // length (m)
  m: 1, km: 1000, cm: 0.01, mm: 0.001, in: IN, ft: 0.3048, yd: 0.9144,
  // mass (kg)
  kg: 1, g: 0.001, lb: LB, grain: 64.79891e-6, cwt: 112 * LB, ton: 2240 * LB, // long ton
  // speed (m/s)
  'm/s': 1, 'ft/s': 0.3048, 'km/h': 1000 / 3600, mph: 1609.344 / 3600,
  // force (N) and spring rate (N/m)
  N: 1, kN: 1000, 'N/m': 1,
  // density (kg/m3)
  'kg/m3': 1,
  // area (m2) and volume (m3)
  in2: IN * IN, cm2: 1e-4, in3: IN * IN * IN, cm3: 1e-6,
  // pressure (Pa)
  Pa: 1, kPa: 1000, MPa: 1e6, psi: 6894.757,
  // long ton-force per square inch: 2240 lbf / in2
  'ton/in2': (2240 * LBF) / (IN * IN),
  // angle (rad); Math.PI is a constant, not a function
  rad: 1, deg: Math.PI / 180, arcmin: Math.PI / 10800,
  // time (s)
  s: 1, ms: 0.001, us: 1e-6,
};

function factor(unit) {
  if (!Object.prototype.hasOwnProperty.call(FACTOR, unit)) throw new Error(`unknown unit: ${unit}`);
  return FACTOR[unit];
}

/** Convert a value in a named unit (e.g. 'yd', 'ft/s', 'lb', 'grain', 'ton/in2') to SI. */
export function toSI(value, unit) { return value * factor(unit); }

/** Convert an SI value to a named unit. */
export function fromSI(value, unit) { return value / factor(unit); }

/** Degrees to radians. */
export function deg(x) { return x * (Math.PI / 180); }

/** Radians to degrees. */
export function toDeg(x) { return x * (180 / Math.PI); }

/** True if the unit name is known. */
export function isUnit(unit) { return Object.prototype.hasOwnProperty.call(FACTOR, unit); }
