// PLACEHOLDER shot data for Phase 1 (confidence E). Real values come from data/required.js at the
// data gate (task 1.L7); nothing here is evidence. The drag table is a generic ogive shape and the
// form factor 1.252 is fitted to S10 flight times by tools/fit.mjs (confidence E, see data/research.md).
// These live here, not in data/, only because they are placeholders; the data gate moves them.
export const PLACEHOLDER_ROUND = Object.freeze({
  id: 'placeholder-ap', mass: 2.86, diameter: 0.057, muzzleVelocity: 853, formFactor: 1.252,
  // spin and aerodynamics: all estimates (E). Ix from a solid cylinder of the shot's mass and radius times 0.8,
  // Iy from a 3.5-calibre cylinder; twist is one turn in 30 calibres, right hand; coefficients typical of an ogive shot, with CLa scaled so the drift at 1,800 m matches the Litz rule (1.25 (sg + 1.2) t^1.4 in), E.
  spin: { twist: 30, Ix: 9.3e-4, Iy: 9.0e-3, CMa: 2.8, CLa: 1.3, Clp: -0.015 },
  cd: [[0, 0.25], [0.8, 0.26], [0.95, 0.33], [1.05, 0.42], [1.2, 0.40], [2, 0.31], [3, 0.27], [5, 0.22]],
});

/** ISA sea-level day, no wind. */
export function standardConditions() {
  return { groundTemp: 288.15, groundPressure: 101325, humidity: 0, altitude: 0, wind: { speed: 0, direction: 0 }, refHeight: 2, windExponent: 0.14 };
}

/** The rounds the drill offers for now: placeholders, until the data gate fixes real values (task 1.L7). */
export const ROUNDS = Object.freeze({
  ap: { ...PLACEHOLDER_ROUND, label: 'AP', capped: false, from: 1942 },
  apcbc: { ...PLACEHOLDER_ROUND, id: 'placeholder-apcbc', label: 'APCBC', capped: true, from: 1942, mass: 3.23, muzzleVelocity: 792, spin: { ...PLACEHOLDER_ROUND.spin, Ix: PLACEHOLDER_ROUND.spin.Ix * 3.23 / 2.86, Iy: PLACEHOLDER_ROUND.spin.Iy * 3.23 / 2.86 } },
  // HE (E): Mk 10T, about 3 kg, 0.45 kg TNT-equivalent filling (S7, S10), instant fuze; not before 1944 (S7); numbers in data/he.js (estimates).
  he: { ...PLACEHOLDER_ROUND, id: 'placeholder-he', label: 'HE', capped: false, from: 1944, mass: 3.0, muzzleVelocity: 820, he: { metal: 2.55, charge: 0.45 } },
  // APDS (E): 1.42 kg shot, 1,151 m/s from the Mk II. The tungsten core is modelled as a 30.5 mm, 0.45 kg penetrator with a
  // strength scale 0.80 fitted so the core limit speed through 177 mm at 1,200 m/s matches S7's L/50 table at 100 m.
  apds: { ...PLACEHOLDER_ROUND, id: 'placeholder-apds', label: 'APDS', capped: false, mass: 1.42, muzzleVelocity: 1151, from: 1944,
    penetrator: { d: 0.0305, m: 0.45, capped: false, hardCore: true, kScale: 0.802 },
    spin: { ...PLACEHOLDER_ROUND.spin, Ix: PLACEHOLDER_ROUND.spin.Ix * 1.42 / 2.86, Iy: PLACEHOLDER_ROUND.spin.Iy * 1.42 / 2.86 } },
});
