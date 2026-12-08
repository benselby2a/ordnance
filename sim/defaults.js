// PLACEHOLDER shot data for Phase 1 (confidence E). Real values come from data/required.js at the
// data gate (task 1.L7); nothing here is evidence. The drag table is a generic ogive shape and the
// form factor 1.252 is fitted to S10 flight times by tools/fit.mjs (confidence E, see data/research.md).
// These live here, not in data/, only because they are placeholders; the data gate moves them.
export const PLACEHOLDER_ROUND = Object.freeze({
  id: 'placeholder-ap', mass: 2.85, diameter: 0.057, muzzleVelocity: 853.4, formFactor: 1.252,
  cd: [[0, 0.25], [0.8, 0.26], [0.95, 0.33], [1.05, 0.42], [1.2, 0.40], [2, 0.31], [3, 0.27], [5, 0.22]],
});

/** ISA sea-level day, no wind. */
export function standardConditions() {
  return { groundTemp: 288.15, groundPressure: 101325, humidity: 0, altitude: 0, wind: { speed: 0, direction: 0 }, refHeight: 2, windExponent: 0.14 };
}
