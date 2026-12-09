// Penetration of a striker into a thick soft target (brick, sand, earth) by the Poncelet law (task 6.C): the resisting
// force on the nose is F = A (Rt + k rho v^2), so the depth for impact speed v0 is
//   x = m / (2 k rho A) * ln(1 + k rho v0^2 / Rt),
// and the speed left after a wall of thickness x follows from inverting that. Pure and deterministic.
import { exp, log } from './dmath.js';

const sqrt = Math.sqrt;

/** Depth in metres reached by mass m (kg), frontal area A (m2), at speed v0 (m/s) in a target {rho kg/m3, rt Pa, k}. */
export function ponceletDepth(m, A, v0, { rho, rt, k }) {
  return m / (2 * k * rho * A) * log(1 + k * rho * v0 * v0 / rt);
}

/** Speed after passing thickness x (m); 0 if the striker stops inside. */
export function ponceletResidual(m, A, v0, x, { rho, rt, k }) {
  const s = (1 + k * rho * v0 * v0 / rt) * exp(-2 * k * rho * A * x / m) - 1;
  return s <= 0 ? 0 : sqrt(s * rt / (k * rho));
}

/** The lowest speed that just gets through thickness x. */
export function ponceletLimit(m, A, x, { rho, rt, k }) {
  return sqrt((exp(2 * k * rho * A * x / m) - 1) * rt / (k * rho));
}
