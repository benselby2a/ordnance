// Realism (task 3.B1): the three levels, barrel heat and chamber wear.
//   Levels: Recruit (nothing fails, hints shown), Gunner (the data-sheet odds, hints shown), Expert (3x the odds, no hints).
//   Heat: each shot warms the barrel; it cools toward the air with a time constant; a round sitting in a hot chamber
//         warms the charge (which raises its muzzle velocity: core/interior.js).
//   Wear: effective full charges (EFC) enlarge the chamber a little.
import { exp } from '../core/dmath.js';

export const LEVELS = {
  recruit: { label: 'Recruit', failScale: 0, hints: true, note: 'Nothing goes wrong. Hints on.' },
  gunner: { label: 'Gunner', failScale: 1, hints: true, note: 'Misfires and hangfires at the data-sheet odds. Hints on.' },
  expert: { label: 'Expert', failScale: 3, hints: false, note: 'Three times the failures. No hints.' },
};

const HEAT_PER_SHOT = 9, COOL_TAU = 300, CHARGE_SHARE = 0.5, WEAR_M3_PER_EFC = 2e-8;   // estimates (E)

/** The data-sheet failure odds, scaled for a level. */
export const scaledOdds = (base, level) => ({ misfire: base.misfire * LEVELS[level].failScale, hangfire: base.hangfire * LEVELS[level].failScale });

/** Barrel and chamber state, advanced by events. `heat` is degrees C above the air. */
export function createBore() {
  const b = { heat: 0, efc: 0, t: 0 };
  return {
    get heat() { return b.heat; }, get efc() { return b.efc; },
    /** A cold, new barrel (tests, and a new session). */
    reset() { b.heat = 0; b.efc = 0; b.t = 0; },
    /** Time passes (seconds, game clock). */
    advance(t) { if (t > b.t) { b.heat *= exp(-(t - b.t) / COOL_TAU); b.t = t; } },
    /** A shot at game time t. `efc`: effective full charges (1 for a full charge). */
    shot(t, efc = 1) { this.advance(t); b.heat += HEAT_PER_SHOT; b.efc += efc; },
    /** Degrees C the charge is above the air because it sat in a warm chamber. */
    chargeExcess() { return Math.min(15, CHARGE_SHARE * b.heat); },   // capped: a hot chamber raises the pressure, but not past what the gun is proofed for
    /** Extra chamber volume from wear, m3. */
    extraVc() { return b.efc * WEAR_M3_PER_EFC; },
  };
}
