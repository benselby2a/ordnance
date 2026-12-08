// The conditions panel's maths (task 2.L7): form values in the units a gunner uses (degrees C,
// millibars, per cent, miles per hour) to the SI Conditions object the flight reads. Pure.
import { toSI } from '../core/units.js';

/** The form's starting values: an ISA day at sea level, no wind. */
export const DEFAULT_FORM = Object.freeze({ tempC: 15, pressureMb: 1013.25, humidityPct: 0, windMph: 0, windDeg: 90 });

/** Limits for the inputs, so a typo cannot make a nonsense atmosphere. */
export const FORM_LIMITS = Object.freeze({ tempC: [-30, 50], pressureMb: [850, 1085], humidityPct: [0, 100], windMph: [0, 40], windDeg: [0, 359] });

const clamp = (x, [a, b]) => Math.max(a, Math.min(b, Number.isFinite(x) ? x : a));

/**
 * @param {{tempC:number, pressureMb:number, humidityPct:number, windMph:number, windDeg:number}} f
 *   windDeg is the way the wind blows toward: 0 = a tail wind (blowing downrange), 90 = from the left to the
 *   right, 180 = a head wind, 270 = from the right to the left.
 * @returns {import('../core/atmosphere.js').Conditions}
 */
export function conditionsFromForm(f) {
  const v = Object.fromEntries(Object.keys(FORM_LIMITS).map((k) => [k, clamp(Number(f[k]), FORM_LIMITS[k])]));
  return {
    groundTemp: v.tempC + 273.15, groundPressure: v.pressureMb * 100, humidity: v.humidityPct / 100, altitude: 0,
    wind: { speed: toSI(v.windMph, 'mph'), direction: (v.windDeg * Math.PI) / 180 },
    refHeight: 2, windExponent: 0.14,
  };
}
