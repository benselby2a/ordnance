// Seeded random numbers: mulberry32 with independent named streams.
// Task 1.B2. Never use Math.random in core/.

/**
 * A generator for one purpose. The same (seed, name) always gives the same
 * sequence, and different names give independent sequences.
 * @param {number} seed  shot seed (32-bit integer)
 * @param {string} name  purpose, e.g. 'muzzleVelocity', 'misfire'
 * @returns {() => number} draws uniformly from [0, 1)
 */
export function stream(seed, name) { throw new Error('not implemented: stream (task 1.B2)'); }
