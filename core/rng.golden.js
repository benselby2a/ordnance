// Golden values for core/rng.js: the first five draws of stream(42, 'misfire').
// Computed with an independent BigInt re-implementation of FNV-1a (hash of
// 'misfire' = 0x2d90e914) and Tommy Ettinger's mulberry32 reference, with
// initial state 42 ^ 0x2d90e914. Not copied from core/rng.js output.
export const FIRST_FIVE_42_MISFIRE = [
  0.1526614788454026,
  0.9024905981495976,
  0.7617292683571577,
  0.6415440619457513,
  0.23336310382001102,
];
