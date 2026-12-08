// ICAO standard atmosphere (ICAO Doc 7488), dry, troposphere. Tolerance 0.05%.
export const ISA = [
  { h: 0,    T: 288.15, p: 101325, rho: 1.2250, a: 340.29 },
  { h: 1000, T: 281.65, p: 89875,  rho: 1.1117, a: 336.43 },
  { h: 2000, T: 275.15, p: 79495,  rho: 1.0066, a: 332.53 },
];
export const ISA_TOLERANCE = 5e-4;
