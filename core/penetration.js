// Armour penetration (task 4.L1): docs/physics.md section 7.
//   Limit velocity (de Marre form): v_L = K d^0.75 e_eff^a / m^0.5 (a fitted, about 0.46), with e_eff = e / cos(theta)^n for obliquity theta from the plate normal.
//   Residual velocity (Recht-Ipson form): v_r = f sqrt(v^2 - v_L^2), f = m / (m + m_plug).
//   Ricochet beyond a critical angle (smaller for an uncapped point). Shatter: an uncapped, hard-pointed shot breaks on a
//   face-hardened plate at high velocity, which raises the limit. Pure maths, SI, deterministic (no platform maths).
import { cos, pow } from './dmath.js';
const sqrt = Math.sqrt;   // exactly rounded in IEEE, so it is the same everywhere

/**
 * @typedef {object} ArmourModel
 * @property {number} K de Marre constant (SI: m/s with d, e in m and m in kg)  @property {number} a thickness exponent  @property {number} n obliquity exponent
 * @property {number} plugDensity kg/m3  @property {number} critAngleAp rad  @property {number} critAngleCapped rad
 * @property {number} shatterFactor limit multiplier when an uncapped shot shatters  @property {number} shatterSpeed m/s above which it can
 * @typedef {object} Penetrator
 * @property {number} d diameter that meets the plate, m  @property {number} m mass, kg  @property {boolean} capped  @property {boolean} [hardCore]
 * @typedef {object} Plate
 * @property {number} e thickness, m  @property {boolean} faceHardened
 */

/** Limit velocity (m/s) at obliquity `theta` (radians from the normal). */
export function limitVelocity(model, p, plate, theta, { shatter = false } = {}) {
  const eEff = plate.e / pow(cos(theta), model.n);
  let vl = model.K * (p.kScale ?? 1) * pow(p.d, 0.75) * pow(eEff, model.a) / sqrt(p.m);
  if (shatter) vl *= model.shatterFactor;
  return vl;
}

/**
 * The outcome of one hit.
 * @param {ArmourModel} model @param {Penetrator} p @param {Plate} plate
 * @param {number} v impact speed m/s @param {number} theta obliquity, radians from the plate normal (0 = square on)
 * @returns {{outcome:'ricochet'|'stopped'|'perforated', vLimit:number, vResidual:number, eEff:number, shattered:boolean, spall:boolean, energyFraction:number, plugMass:number}}
 */
export function hit(model, p, plate, v, theta) {
  const crit = p.capped ? model.critAngleCapped : model.critAngleAp;
  const eEff = plate.e / pow(cos(theta), model.n);
  const shattered = !p.capped && !p.hardCore && plate.faceHardened && v > model.shatterSpeed && plate.e > 0.4 * p.d;
  const vL = limitVelocity(model, p, plate, theta, { shatter: shattered });
  if (theta >= crit) return { outcome: 'ricochet', vLimit: vL, vResidual: v * 0.6, eEff, shattered: false, spall: false, energyFraction: 0, plugMass: 0 };
  const energyFraction = (v * v) / (vL * vL);
  if (v <= vL) return { outcome: 'stopped', vLimit: vL, vResidual: 0, eEff, shattered, spall: energyFraction > 0.64, energyFraction, plugMass: 0 };
  const plugMass = model.plugDensity * 0.785398 * p.d * p.d * eEff * 0.6;   // roughly the plug it punches out
  const vr = (p.m / (p.m + plugMass)) * sqrt(v * v - vL * vL);
  return { outcome: 'perforated', vLimit: vL, vResidual: vr, eEff, shattered, spall: true, energyFraction, plugMass };
}
