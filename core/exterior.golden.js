// Analytic results for flight in a vacuum (flat ground, constant g).
// Any mechanics text: R = v0^2 sin(2a)/g, T = 2 v0 sin(a)/g, H = (v0 sin a)^2/(2g).
export const G = 9.80665;
export const vacuum = (v0, angle) => ({
  range: (v0 * v0 * Math.sin(2 * angle)) / G,
  time: (2 * v0 * Math.sin(angle)) / G,
  apex: (v0 * Math.sin(angle)) ** 2 / (2 * G),
});
export const VACUUM_CASES = [0.5, 5, 45].map((deg) => ({ v0: 800, angle: (deg * Math.PI) / 180 }));
export const VACUUM_TOLERANCE = 1e-6;

// Quadratic drag, no gravity, constant Cd, rho and a: v(x) = v0 exp(-k x), t(x) = (exp(k x) - 1)/(k v0), k = rho S Cd / (2 m).
export const drag = (v0, k, x) => ({ v: v0 * Math.exp(-k * x), t: (Math.exp(k * x) - 1) / (k * v0) });
export const DRAG_RANGES_M = [500, 1000, 2000];
export const DRAG_TOLERANCE = 1e-6;
