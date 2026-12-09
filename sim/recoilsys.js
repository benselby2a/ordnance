// The recoil system of the loaded gun data, ready for core/recoil.js.
import { recoil } from '../core/recoil.js';

export function recoilSystemOf(gun) {
  const r = gun.recoilSystem;
  return { M: r.recoilingMass, kg: r.gasFactor, F0: r.springPreload, ks: r.springRate, K: r.bufferOut, Kr: r.bufferReturn };
}

/** The recoil of one shot: time and recoil distance arrays for animation, plus maxRecoil, tReturn, inBattery. */
export function shotRecoil(gun, { mass, muzzleVelocity, charge, elevation }) {
  return recoil(recoilSystemOf(gun), { m: mass, v0: muzzleVelocity, C: charge, elev: elevation });
}
