// ICAO standard atmosphere with non-standard ground conditions, humidity and wind.
// docs/physics.md §1. Task 1.B4.

/**
 * @typedef {Object} Conditions
 * @property {number} groundTemp   K at ground level
 * @property {number} groundPressure  Pa at ground level
 * @property {number} humidity     relative humidity 0..1
 * @property {number} altitude     m, height of the ground above sea level
 * @property {{speed:number, direction:number}} wind  m/s and radians, at refHeight
 * @property {number} refHeight    m, height the wind is quoted at (default 2)
 * @property {number} windExponent power-law exponent (default 0.14, an estimate)
 */

/**
 * Air state at a height above the ground.
 * @param {number} h height above ground, m
 * @param {Conditions} c
 * @returns {{T:number, p:number, rho:number, a:number}} K, Pa, kg/m3, m/s
 */
export function airAt(h, c) { throw new Error('not implemented: airAt (task 1.B4)'); }

/**
 * Mean wind at a height, ballistic frame (x downrange, y up, z right).
 * @returns {[number, number, number]} m/s
 */
export function windAt(h, c) { throw new Error('not implemented: windAt (task 1.B4)'); }
