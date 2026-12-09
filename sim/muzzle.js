// Muzzle velocity from the powder (task 3.L1): the round's data-sheet velocity, corrected for the powder
// temperature and the chamber wear by the interior-ballistics model. At the reference temperature with no
// wear the correction is exactly 1, so the data sheet stays the authority.
import { fireInterior } from '../core/interior.js';

/** Charge and barrel for the interior model, from the (loaded, SI) gun data. */
export function interiorOf(gun) {
  const i = gun.interior;
  return {
    charge: { C: i.chargeMass, F: i.forceConstant, eta: i.covolume, delta: i.propellantDensity, gamma: i.gamma, k: i.burnConstant, startP: i.shotStartPressure },
    barrel: { Vc: i.chamberVolume, A: i.boreArea, travel: i.shotTravel, Eloss: i.energyLossFraction },
    kT: i.temperatureCoefficient, tRef: i.referenceTemperature,
  };
}

const nominal = new Map();   // data-sheet reference: mass -> interior muzzle velocity at the reference state
/**
 * @param {object} gun loaded gun data  @param {number} mass shot kg  @param {number} mv data-sheet muzzle velocity m/s
 * @param {{chargeTempC?:number, extraVc?:number}} [state]
 */
export function muzzleVelocity(gun, mass, mv, { chargeTempC, extraVc = 0 } = {}) {
  const g = interiorOf(gun), run = (o) => fireInterior(mass, g.charge, g.barrel, { kT: g.kT, tRefC: g.tRef, ...o }).mv;
  if (!nominal.has(mass)) nominal.set(mass, run({ chargeTempC: g.tRef }));
  return mv * run({ chargeTempC: chargeTempC ?? g.tRef, extraVc }) / nominal.get(mass);
}

/** The whole interior shot (pressure, barrel time, ...) in a given powder and chamber state. */
export function interiorShot(gun, mass, { chargeTempC, extraVc = 0 } = {}) {
  const g = interiorOf(gun);
  return fireInterior(mass, g.charge, g.barrel, { kT: g.kT, tRefC: g.tRef, chargeTempC: chargeTempC ?? g.tRef, extraVc });
}
