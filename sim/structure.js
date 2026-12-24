// Brick walls and sandbag parapets with people behind them (task 6.C). Built in the same local frame as the soft vehicles
// (lx toward the gun at yaw 0, ly up, lz right) so traceInside and applyDamage work on them; a hit on the wall is
// resolved by the Poncelet law (core/poncelet.js) instead of the steel armour model. Sizes and places are estimates (E).
import { sin, cos } from '../core/dmath.js';
import { ponceletDepth, ponceletResidual, ponceletLimit } from '../core/poncelet.js';

const DEG = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sqrt = Math.sqrt;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const COLOUR = { brick: 0x9a4a35, sandbags: 0xa89868 };

/** @param {string} kind 'brick'|'sandbags' @param {object} data loaded data/structures.js (SI) @param {{range:number, layers?:number, yaw?:number, z?:number, groundY?:number}} o */
export function buildStructure(kind, data, { range, layers = 1, yaw = 0, z = 0, groundY = 0 }) {
  const S = data[kind]; if (!S) throw new Error('unknown structure ' + kind);
  const ya = yaw * DEG, fwd = [-cos(ya), 0, -sin(ya)], right = [sin(ya), 0, -cos(ya)], up = [0, 1, 0], base = [range, groundY, z];
  const vec = (l) => [0, 1, 2].map((k) => l[0] * fwd[k] + l[1] * up[k] + l[2] * right[k]);
  const pos = (l) => { const v = vec(l); return [base[0] + v[0], base[1] + v[1], base[2] + v[2]]; };
  const e = S.unit * layers, nb = vec([1, 0, 0]), ub = vec(up);
  // the wall's face toward the gun is at local x = e/2 from its centre line; it is one plate whose centre is the middle of the face toward the gun
  const plate = { id: kind, area: S.label, tankId: 'wall', material: kind, c: pos([e / 2, S.height / 2, 0]), n: nb, up: ub, t1: cross(ub, nb), width: 6, height: S.height, e, faceHardened: false,
    slope: 0, yaw, groundY, turret: false, color: COLOUR[kind] };
  const men = [-1.5, 0, 1.5].map((zz, i) => ({ id: 'man ' + (i + 1), kind: 'crew', box: [-1.4 - e / 2, -1.0 - e / 2, 0, 1.7, zz - 0.25, zz + 0.25] }));
  return { id: 'wall', version: kind, label: S.label + (layers > 1 ? ' (' + layers + ' deep)' : ''), base, fwd, right, yaw, turretYaw: 0, turretCentre: [0, 0], plates: [plate], parts: men,
    localVec: (d) => [dot(d, fwd), dot(d, up), dot(d, right)], localPos: (p) => {
    const r = [p[0] - base[0], p[1] - base[1], p[2] - base[2]];
    return [dot(r, fwd), dot(r, up), dot(r, right)];
  }, worldPos: pos, worldVec: vec, material: kind, data: S };
}

/** The wall's verdict for a hit (same shape as sim/plates.js resolveHit): perforated or stopped, with the speed left. */
export function resolveStructure(tank, pen, h) {
  const S = tank.data, T = { rho: S.density, rt: S.rt, k: S.k }, A = Math.PI * pen.d * pen.d / 4;
  const speed = sqrt(dot(h.vel, h.vel)), p = h.plate, cosT = Math.max(0.2, Math.cos(h.theta)), x = p.e / cosT;
  const depth = ponceletDepth(pen.m, A, speed, T), vRes = ponceletResidual(pen.m, A, speed, x, T), vLim = ponceletLimit(pen.m, A, x, T);
  const perforated = vRes > 0;
  return { outcome: perforated ? 'perforated' : 'stopped', vLimit: vLim, vResidual: vRes, theta: h.theta, u: h.u, w: h.w, eEff: x, shattered: false, spall: false,
    energyFraction: perforated ? (vRes * vRes) / (speed * speed) : 0, speed, depth, pos: h.pos, vel: h.vel, t: h.t, out: perforated ? h.vel.map((q) => q * vRes / speed) : null, plateId: p.id,
    material: p.material };
}
