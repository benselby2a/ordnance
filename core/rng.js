// Seeded random numbers: mulberry32 with independent named streams.
// Task 1.B2. Never use Math.random in core/.
//
// Stream derivation: state0 = (seed XOR fnv1a32(name)) >>> 0, then mulberry32
// (Tommy Ettinger's public-domain reference). The name hash is FNV-1a over the
// UTF-8 bytes of the name (offset 0x811c9dc5, prime 0x01000193). Each stream
// depends only on (seed, name), so adding a stream never moves another one.

function fnv1a(name) {
  const bytes = new TextEncoder().encode(name);
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * A generator for one purpose. The same (seed, name) always gives the same
 * sequence, and different names give independent sequences.
 * @param {number} seed  shot seed (32-bit integer)
 * @param {string} name  purpose, e.g. 'muzzleVelocity', 'misfire'
 * @returns {() => number} draws uniformly from [0, 1)
 */
export function stream(seed, name) {
  let a = (seed ^ fnv1a(name)) >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
