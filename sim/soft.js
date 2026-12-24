// Soft vehicles as thin plates and inside parts (task 6.B): a 3-ton truck and an armoured halftrack, built in the same local frame
// as the Panzer III (lx forward, ly up, lz right; yaw 0 = nose to the gun) so sim/tank.js traceInside and applyDamage work on them.
// Plate sizes and the places of crew, engine, fuel and passengers are estimates (E).
import { sin, cos } from '../core/dmath.js';

const DEG = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const passengers = (rows, y0, y1) => rows.flatMap((x, i) => [-0.6, 0.6].map((z, j) => ({ id: 'passenger ' + (2 * i + j + 1), kind: 'crew', box: [x - 0.22, x + 0.22, y0, y1, z - 0.25, z + 0.25] })));

const PARTS = {
  truck: [
    { id: 'driver', kind: 'crew', box: [0.6, 1.3, 1.0, 1.9, 0.1, 0.8] },
    { id: 'co-driver', kind: 'crew', box: [0.6, 1.3, 1.0, 1.9, -0.8, -0.1] },
    { id: 'engine', kind: 'engine', box: [1.9, 3.0, 0.5, 1.3, -0.6, 0.6] },
    { id: 'fuel tank', kind: 'fuel', box: [-0.4, 0.4, 0.5, 0.95, -1.0, -0.6] },
      ...passengers([-0.5, -1.5, -2.5], 1.0, 2.0),
  ],
  halftrack: [
    { id: 'driver', kind: 'crew', box: [0.4, 1.0, 0.8, 1.6, 0.1, 0.8] },
    { id: 'co-driver', kind: 'crew', box: [0.4, 1.0, 0.8, 1.6, -0.8, -0.1] },
    { id: 'engine', kind: 'engine', box: [1.4, 2.8, 0.6, 1.3, -0.6, 0.6] },
    { id: 'fuel tank', kind: 'fuel', box: [-2.6, -2.0, 0.6, 1.0, -0.9, 0.9] },
      ...passengers([-0.4, -1.1, -1.8], 0.7, 1.6),
  ],
};

/**
 * @param {string} kind  'truck' or 'halftrack'
 * @param {object} data  loaded data/soft.js (SI)
 * @param {{range:number, z?:number, yaw?:number, groundY?:number}} o  range in metres, yaw in degrees
 */
export function buildSoft(kind, data, { range, z = 0, yaw = 0, groundY = 0 }) {
  const V = data[kind]; if (!V) throw new Error('unknown soft vehicle ' + kind);
  const ya = yaw * DEG, fwd = [-cos(ya), 0, -sin(ya)], right = [sin(ya), 0, -cos(ya)], up = [0, 1, 0], base = [range, groundY, z];
  const vec = (l) => [0, 1, 2].map((k) => l[0] * fwd[k] + l[1] * up[k] + l[2] * right[k]);
  const pos = (l) => { const v = vec(l); return [base[0] + v[0], base[1] + v[1], base[2] + v[2]]; };
  const plates = [];
  const add = (id, area, c, n, upL, width, height, e) => {
    const nb = vec(n), ub = vec(upL);
    plates.push({ id, area, tankId: kind, c: pos(c), n: nb, up: ub, t1: cross(ub, nb), width, height, e, faceHardened: false, slope: 0, yaw, groundY, turret: false, hideSlab: true,
      color: kind === 'truck' ? 0x5a6247 : 0x6d6c5c });
  };
  if (kind === 'truck') {
    add('bonnet-front', 'radiator and bonnet front', [3.0, 0.95, 0], [1, 0, 0], up, 1.8, 0.9, V.bonnetFront);
    add('cab-front', 'cab front', [1.95, 1.85, 0], [1, 0, 0], up, 2.0, 0.9, V.cabFront);
    add('cab-left', 'cab side (left)', [1.15, 1.6, -1.05], [0, 0, -1], up, 1.7, 1.4, V.cabSide);
    add('cab-right', 'cab side (right)', [1.15, 1.6, 1.05], [0, 0, 1], up, 1.7, 1.4, V.cabSide);
    add('body-left', 'body side (left)', [-1.4, 1.6, -1.1], [0, 0, -1], up, 3.2, 1.2, V.bodySide);
    add('body-right', 'body side (right)', [-1.4, 1.6, 1.1], [0, 0, 1], up, 3.2, 1.2, V.bodySide);
    add('tailgate', 'tailgate', [-3.0, 1.6, 0], [-1, 0, 0], up, 2.2, 1.2, V.tailgate);
    add('roof', 'roof and canopy', [-0.55, 2.3, 0], [0, 1, 0], [1, 0, 0], 2.1, 4.9, V.roof);
    add('floor', 'floor', [-0.5, 0.9, 0], [0, -1, 0], [1, 0, 0], 2.1, 5.8, V.floor);
    // below the body: the chassis, axles and wheels. Without these a shell aimed low passed through the truck's wheels as if they were not there.
    add('chassis-left', 'chassis and wheels (left)', [-0.1, 0.5, -1.05], [0, 0, -1], up, 6.4, 1.0, V.chassis);
    add('chassis-right', 'chassis and wheels (right)', [-0.1, 0.5, 1.05], [0, 0, 1], up, 6.4, 1.0, V.chassis);
    add('grille-low', 'bumper and lower radiator', [3.0, 0.25, 0], [1, 0, 0], up, 1.8, 0.5, V.chassis);
    add('tail-low', 'tail chassis', [-3.0, 0.5, 0], [-1, 0, 0], up, 2.2, 1.0, V.chassis);
  } else {
    add('front', 'front plate', [2.9, 1.0, 0], [1, 0, 0], up, 1.8, 0.8, V.front);
    add('side-left', 'hull side (left)', [0, 1.15, -1.05], [0, 0, -1], up, 5.8, 1.1, V.hullSide);
    add('side-right', 'hull side (right)', [0, 1.15, 1.05], [0, 0, 1], up, 5.8, 1.1, V.hullSide);
    add('rear', 'rear door', [-2.9, 1.15, 0], [-1, 0, 0], up, 2.1, 1.1, V.hullRear);
    add('floor', 'floor', [0, 0.55, 0], [0, -1, 0], [1, 0, 0], 2.1, 5.8, V.floor);
    add('track-left', 'tracks and wheels (left)', [0, 0.3, -1.05], [0, 0, -1], up, 5.8, 0.6, V.runningGear);
    add('track-right', 'tracks and wheels (right)', [0, 0.3, 1.05], [0, 0, 1], up, 5.8, 0.6, V.runningGear);
    add('front-low', 'front wheels and bumper', [2.9, 0.3, 0], [1, 0, 0], up, 1.8, 0.6, V.runningGear);
    add('rear-low', 'rear running gear', [-2.9, 0.3, 0], [-1, 0, 0], up, 2.1, 0.6, V.runningGear);
  }
  return { id: kind, version: kind, label: V.label, base, fwd, right, yaw, turretYaw: 0, turretCentre: [0, 0], plates, parts: PARTS[kind], localVec: (d) => [dot(d, fwd), dot(d, up), dot(d, right)],
    localPos: (p) => {
    const r = [p[0] - base[0], p[1] - base[1], p[2] - base[2]];
    return [dot(r, fwd), dot(r, up), dot(r, right)];
  }, worldPos: pos, worldVec: vec };
}
