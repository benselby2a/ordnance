// Recorded results of core/dmath.js as IEEE 754 bit patterns (hex), for fixed inputs.
// These pin the implementation so it cannot drift, and the same test runs unchanged
// in Chrome and Safari to prove they agree. They were recorded from this implementation
// (which uses only + - * / and sqrt); accuracy against an independent reference is
// checked separately in dmath.test.js (within 2 ulp of the engine).
export const BITS = {
  sin: [
    [0.1, '3fb98eaecb8bcb2c'],
    [0.5, '3fdeaee8744b05f0'],
    [1, '3feaed548f090cee'],
    [2, '3fed18f6ead1b446'],
    [3.5, 'bfd6733b7eba621f'],
    [-2.2, 'bfe9df33d9aad708'],
    [10, 'bfe1689ef5f34f52'],
    [100.123, 'bfd96438e9e3e67c'],
    [-1234.5, 'bfc29c531dfd031b'],
  ],
  cos: [
    [0.1, '3fefd712f9a817c0'],
    [0.5, '3fec1528065b7d50'],
    [1, '3fe14a280fb5068c'],
    [2, 'bfdaa22657537205'],
    [3.5, 'bfedf77403c11a5f'],
    [-2.2, 'bfe2d5004b88ad70'],
    [10, 'bfead9ac890c6b1f'],
    [100.123, '3fed5faf0070dad8'],
    [-1234.5, 'bfefa8f2ceb78372'],
  ],
  atan: [
    [0.01, '3f847ab48b1efb5d'],
    [0.3, '3fd2a73a661eaf06'],
    [0.7, '3fe38b112d7bd4ad'],
    [1, '3fe921fb54442d18'],
    [1.5, '3fef730bd281f69b'],
    [3, '3ff3fc176b7a8560'],
    [-10, 'bff789bd2c160054'],
    [1000000, '3ff921fa47d4b30d'],
  ],
  exp: [
    [-20, '3e21b48655f37267'],
    [-1.5, '3fcc8f87724b5c1d'],
    [-0.001, '3feff7cfe56f1a9e'],
    [0, '3ff0000000000000'],
    [0.5, '3ffa61298e1e069c'],
    [1, '4005bf0a8b14576a'],
    [10, '40d5829dcf950560'],
    [100, '48f3494a9b171bf5'],
  ],
  log: [
    [1e-10, 'c037069e2aa2aa5b'],
    [0.25, 'bff62e42fefa39ef'],
    [0.9, 'bfbaf8e8210a415c'],
    [1, '0000000000000000'],
    [1.0001, '3f1a368d0657fcd4'],
    [2, '3fe62e42fefa39ef'],
    [10, '40026bb1bbb55516'],
    [500000, '402a3ea669a05c01'],
  ],
  pow: [
    [2, 0.5, '3ff6a09e667f3bcc'],
    [10, 0.75, '40167e600b234626'],
    [0.3, 5.25593, '3f5d4161140f3dc6'],
    [7.5, -1.5, '3fa8ed6e2933ef94'],
    [1.0005, 3.7, '3ff007952ce5b95e'],
  ],
  atan2: [
    [1, 1, '3fe921fb54442d18'],
    [1, -1, '4002d97c7f3321d2'],
    [-1, -1, 'c002d97c7f3321d2'],
    [-1, 1, 'bfe921fb54442d18'],
    [0.5, 3, '3fc52397843c9add'],
  ],
};
