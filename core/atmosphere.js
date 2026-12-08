// ICAO standard atmosphere with non-standard ground conditions, humidity and wind.
// docs/physics.md §1. Task 1.B4.
import { pow, exp, sin, cos } from './dmath.js';

// ICAO Doc 7488 constants; the lapse rate is for the troposphere (h < 11 km).
const G0 = 9.80665;     // m/s2
const R = 287.053;      // J/(kg K), dry air
const GAMMA = 1.4;
const LAPSE = -0.0065;  // K/m
const EPS = 0.622;      // ratio of molar masses, water vapour to dry air

/**
 * @typedef {Object} Conditions
 * @property {number} groundTemp   K at ground level
 * @property {number} groundPressure  Pa at ground level
 * @property {number} humidity     relative humidity 0..1
 * @property {number} altitude     m, height of the ground above sea level (informational:
 *                                 the ground temperature and pressure already fix the profile)
 * @property {{speed:number, direction:number}} wind  m/s and radians, at refHeight; direction is
 *                                 the way the wind blows toward, measured from +x (downrange) toward +z (right)
 * @property {number} refHeight    m, height the wind is quoted at (default 2)
 * @property {number} windExponent power-law exponent (default 0.14, an estimate)
 */

// Saturation vapour pressure over water, Buck (1981), Pa; tC in degrees Celsius.
function saturationPressure(tC) {
  return 611.21 * exp((18.678 - tC / 234.5) * (tC / (257.14 + tC)));
}

/**
 * Air state at a height above the ground.
 * @param {number} h height above ground, m
 * @param {Conditions} c
 * @returns {{T:number, p:number, rho:number, a:number}} K, Pa, kg/m3, m/s
 */
export function airAt(h, c) {
  const T = c.groundTemp + LAPSE * h;
  // Hydrostatic + ideal gas with a constant lapse rate: p = p0 (T/T0)^(-g0/(L R)).
  const p = c.groundPressure * pow(T / c.groundTemp, -G0 / (LAPSE * R));
  let Tv = T;
  if (c.humidity > 0) {
    const e = c.humidity * saturationPressure(T - 273.15);
    Tv = T / (1 - (e / p) * (1 - EPS)); // virtual temperature
  }
  const rho = p / (R * Tv);
  const a = Math.sqrt(GAMMA * R * T); // humidity correction to a is optional; omitted
  return { T, p, rho, a };
}

/**
 * Mean wind at a height, ballistic frame (x downrange, y up, z right).
 * Power law w = w_ref (h / h_ref)^alpha; zero at or below the ground.
 * @returns {[number, number, number]} m/s
 */
export function windAt(h, c) {
  const href = c.refHeight === undefined ? 2 : c.refHeight;
  const alpha = c.windExponent === undefined ? 0.14 : c.windExponent;
  if (h <= 0 || c.wind.speed === 0) return [0, 0, 0];
  const speed = c.wind.speed * pow(h / href, alpha);
  return [speed * cos(c.wind.direction), 0, speed * sin(c.wind.direction)];
}
