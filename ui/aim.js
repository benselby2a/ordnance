// Aim state and its limits, pure so Node can test it. Elevation and traverse are radians in the
// sim; the player works in minutes of arc (1 degree = 60 minutes).
export const ARC_MIN = Math.PI / (180 * 60);          // one minute of arc, rad
export const LIMITS = Object.freeze({ elevMin: -5 * 60, elevMax: 15 * 60, travMin: -45 * 60, travMax: 45 * 60 });   // minutes

/** @returns {{elev:number, trav:number}} aim in whole minutes of arc */
export const newAim = () => ({ elev: 0, trav: 0 });

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Step one axis by dMin minutes, clamped to the gun's limits. Returns a new aim. */
export function stepAim(aim, axis, dMin) {
  if (axis === 'elev') return { ...aim, elev: clamp(Math.round(aim.elev + dMin), LIMITS.elevMin, LIMITS.elevMax) };
  if (axis === 'trav') return { ...aim, trav: clamp(Math.round(aim.trav + dMin), LIMITS.travMin, LIMITS.travMax) };
  throw new Error('axis must be elev or trav');
}

export const toRad = (min) => min * ARC_MIN;
export const toMinutes = (rad) => rad / ARC_MIN;
