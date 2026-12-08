// Flight through the air. Point mass with fixed-step RK4 (docs/physics.md §2).
// Spin drift (a modified point-mass term, §3) is added in Phase 2, task 2.L3.
//
//   d r/dt = v
//   d v/dt = -(rho S Cd(M) / (2 m)) |u| u + g,   u = v - wind(h),  M = |u| / a(h)
//
// Frame: ballistic (x downrange, y up, z right), SI. Time step is fixed (default 1 ms);
// the final step is shortened to land exactly on the ground (linear estimate of the
// crossing, then one fractional RK4 step), as docs/conventions.md requires.
import { airAt, windAt } from './atmosphere.js';

const G0 = 9.80665;

/**
 * Gyroscopic stability factor s_g = (Ix p)^2 / (2 rho Iy S d u^2 CMa) (docs/physics.md §3), p the spin rate.
 * @returns {number} dimensionless; above 1 the shot is stable
 */
export function stability(projectile, speed, rho, p) {
  const sp = projectile.spin, S = Math.PI * projectile.diameter * projectile.diameter / 4;
  const ip = sp.Ix * p;
  return (ip * ip) / (2 * rho * sp.Iy * S * projectile.diameter * speed * speed * sp.CMa);
}

/** Spin rate at the muzzle, rad/s: p0 = 2 pi v / (n d). Sign follows the twist. */
export function muzzleSpin(projectile, speed) {
  return (2 * Math.PI * speed) / (projectile.spin.twist * projectile.diameter);
}

/**
 * @typedef {Object} Projectile
 * @property {number} mass       kg
 * @property {number} diameter   m, reference diameter
 * @property {Array<[number, number]>} cd  drag coefficient against Mach, ascending Mach
 * @property {number} formFactor scales cd (fitted to the range table)
 * @property {SpinData} [spin]   spin and aerodynamic data; without it (or with opts.spin = false) there is no drift
 *
 * @typedef {Object} SpinData
 * @property {number} twist  rifling twist, calibres per turn; positive for right-hand, negative for left-hand
 * @property {number} Ix     kg m2, axial moment of inertia
 * @property {number} Iy     kg m2, transverse moment of inertia
 * @property {number} CMa    overturning-moment coefficient slope (per rad)
 * @property {number} CLa    lift coefficient slope (per rad)
 * @property {number} Clp    spin-damping moment coefficient (negative)
 */

/**
 * @typedef {Object} FlyOptions
 * @property {boolean} [spin=true]        false turns spin and drift off
 * @property {number}  [cd]               a constant Cd overrides the table
 * @property {'standard'|'constant'} [atmosphere='standard']  'constant' fixes density and speed of sound at the
 *                                         ground values and removes wind
 * @property {number}  [rho]              overrides air density (kg/m3); 0 is a vacuum
 * @property {number}  [gravity=9.80665]  m/s2; 0 for the no-gravity drag test
 * @property {number}  [baseHeight=0]     m, height of the trunnion (y = 0) above the ground reference for air and wind
 * @property {(x:number, z:number)=>number} [groundAt]  ground height (m, same frame as y) under x, z;
 *                                         default flat at y = -baseHeight
 * @property {number}  [dt=0.001]         s, step
 * @property {number}  [maxTime=120]      s
 */

function cdAt(table, mach) {
  const n = table.length;
  if (mach <= table[0][0]) return table[0][1];
  if (mach >= table[n - 1][0]) return table[n - 1][1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (table[mid][0] <= mach) lo = mid; else hi = mid; }
  const t = (mach - table[lo][0]) / (table[hi][0] - table[lo][0]);
  return table[lo][1] + t * (table[hi][1] - table[lo][1]);
}

/**
 * Fly one shot until it reaches the ground.
 * @param {Projectile} projectile
 * @param {{pos:[number,number,number], vel:[number,number,number]}} muzzle ballistic frame, SI
 * @param {import('./atmosphere.js').Conditions} conditions
 * @param {FlyOptions} [opts]
 * @returns {{t:Float64Array, r:Float64Array, v:Float64Array, impact:{t:number, pos:number[], vel:number[]}|null}}
 *   r and v hold x, y, z per sample (length 3 * n)
 */
export function fly(projectile, muzzle, conditions, opts = {}) {
  const dt = opts.dt ?? 0.001;
  const maxTime = opts.maxTime ?? 120;
  const g = opts.gravity ?? G0;
  const base = opts.baseHeight ?? 0;
  const groundAt = opts.groundAt ?? (() => -base);
  const constant = opts.atmosphere === 'constant';
  const area = Math.PI * projectile.diameter * projectile.diameter / 4;
  const ff = projectile.formFactor ?? 1;
  const table = projectile.cd;
  const air0 = airAt(0, conditions);
  const rhoFixed = opts.rho;
  const sp = opts.spin === false ? null : projectile.spin ?? null;
  let pnow = sp ? muzzleSpin(projectile, Math.sqrt(muzzle.vel[0] * muzzle.vel[0] + muzzle.vel[1] * muzzle.vel[1] + muzzle.vel[2] * muzzle.vel[2])) : 0;
  const muzzleP = pnow;
  let rhoNow = 0, uNow = 0;   // for the spin decay after each step

  // Acceleration at a state; writes into out[0..2].
  const out = [0, 0, 0];
  function accel(x, y, z, vx, vy, vz) {
    const h = Math.max(0, y + base);
    let rho, a, wx = 0, wy = 0, wz = 0;
    if (constant) { rho = air0.rho; a = air0.a; } else {
      const s = airAt(h, conditions); rho = s.rho; a = s.a;
      const w = windAt(h, conditions); wx = w[0]; wy = w[1]; wz = w[2];
    }
    if (rhoFixed !== undefined) rho = rhoFixed;
    const ux = vx - wx, uy = vy - wy, uz = vz - wz;
    const u = Math.sqrt(ux * ux + uy * uy + uz * uz);
    const cd = (opts.cd !== undefined ? opts.cd : cdAt(table, u / a)) * ff;
    const k = rho === 0 ? 0 : (rho * area * cd * u) / (2 * projectile.mass);
    out[0] = -k * ux; out[1] = -k * uy - g; out[2] = -k * uz;
    rhoNow = rho; uNow = u;
    if (sp && u > 1) {
      // Yaw of repose: the steady tilt of the axis that makes the spinning shot follow its curving path.
      // Its lift is a = (CLa Ix p / (m d CMa u^2)) (a_pm x u); the air density cancels (docs/physics.md §3).
      const c = (sp.CLa * sp.Ix * pnow) / (projectile.mass * projectile.diameter * sp.CMa * u * u);
      const ax = out[0], ay = out[1], az = out[2];
      out[0] += c * (ay * uz - az * uy); out[1] += c * (az * ux - ax * uz); out[2] += c * (ax * uy - ay * ux);
    }
  }
  // Spin decays through the damping moment: dp/dt = rho S d^2 u Clp p / (2 Ix). Euler per step is enough, p changes slowly.
  const decay = (h) => { if (sp) pnow += h * (rhoNow * area * projectile.diameter * projectile.diameter * uNow * sp.Clp * pnow) / (2 * sp.Ix); };

  // One RK4 step of length h from state s (array of 6) into a new array.
  function step(s, h) {
    const [x, y, z, vx, vy, vz] = s;
    accel(x, y, z, vx, vy, vz); const a1x = out[0], a1y = out[1], a1z = out[2];
    const x2 = x + 0.5 * h * vx, y2 = y + 0.5 * h * vy, z2 = z + 0.5 * h * vz;
    const v2x = vx + 0.5 * h * a1x, v2y = vy + 0.5 * h * a1y, v2z = vz + 0.5 * h * a1z;
    accel(x2, y2, z2, v2x, v2y, v2z); const a2x = out[0], a2y = out[1], a2z = out[2];
    const x3 = x + 0.5 * h * v2x, y3 = y + 0.5 * h * v2y, z3 = z + 0.5 * h * v2z;
    const v3x = vx + 0.5 * h * a2x, v3y = vy + 0.5 * h * a2y, v3z = vz + 0.5 * h * a2z;
    accel(x3, y3, z3, v3x, v3y, v3z); const a3x = out[0], a3y = out[1], a3z = out[2];
    const x4 = x + h * v3x, y4 = y + h * v3y, z4 = z + h * v3z;
    const v4x = vx + h * a3x, v4y = vy + h * a3y, v4z = vz + h * a3z;
    accel(x4, y4, z4, v4x, v4y, v4z); const a4x = out[0], a4y = out[1], a4z = out[2];
    const h6 = h / 6;
    return [
      x + h6 * (vx + 2 * v2x + 2 * v3x + v4x), y + h6 * (vy + 2 * v2y + 2 * v3y + v4y), z + h6 * (vz + 2 * v2z + 2 * v3z + v4z),
      vx + h6 * (a1x + 2 * a2x + 2 * a3x + a4x), vy + h6 * (a1y + 2 * a2y + 2 * a3y + a4y), vz + h6 * (a1z + 2 * a2z + 2 * a3z + a4z),
    ];
  }

  let s = [...muzzle.pos, ...muzzle.vel];
  let t = 0;
  const ts = [0], rs = [s[0], s[1], s[2]], vs = [s[3], s[4], s[5]];
  let impact = null;
  const steps = Math.ceil(maxTime / dt);
  for (let i = 0; i < steps; i++) {
    const next = step(s, dt); decay(dt);
    const g0 = groundAt(s[0], s[2]), g1 = groundAt(next[0], next[2]);
    if (next[1] < g1 && s[1] >= g0) {
      // Crossed the ground: linear estimate of where, then one shortened RK4 step to that point.
      const d0 = s[1] - g0, d1 = g1 - next[1];
      const f = d0 / (d0 + d1);
      const hit = step(s, dt * f);
      t += dt * f;
      hit[1] = groundAt(hit[0], hit[2]);   // land exactly on the surface
      ts.push(t); rs.push(hit[0], hit[1], hit[2]); vs.push(hit[3], hit[4], hit[5]);
      impact = { t, pos: [hit[0], hit[1], hit[2]], vel: [hit[3], hit[4], hit[5]] };
      break;
    }
    s = next; t += dt;
    ts.push(t); rs.push(s[0], s[1], s[2]); vs.push(s[3], s[4], s[5]);
  }
  const sg = sp ? stability(projectile, Math.sqrt(muzzle.vel[0] * muzzle.vel[0] + muzzle.vel[1] * muzzle.vel[1] + muzzle.vel[2] * muzzle.vel[2]), air0.rho, muzzleP) : null;
  return { t: Float64Array.from(ts), r: Float64Array.from(rs), v: Float64Array.from(vs), impact, sg };
}
