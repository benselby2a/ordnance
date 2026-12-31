// A Panzer III as armour plates and inside parts (task 5.A). Pure and deterministic: no DOM, no clock, no random.
// The tank is built in its own frame (lx forward, ly up, lz to its right) and placed in the ballistic frame at range D
// with yaw 0 = nose to the gun, 90 = its left side to the gun. Plate sizes, slopes and the places of crew, ammunition,
// engine and fuel are estimates (E); thicknesses come from data/panzer3.js.
import { sin, cos } from '../core/dmath.js';

const DEG = Math.PI / 180, sqrt = Math.sqrt;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Inside parts: local boxes [x0,x1, y0,y1, z0,z1] in metres (estimates). */
export const PARTS = [
  { id: 'driver', kind: 'crew', box: [1.3, 2.0, 0.6, 1.4, -0.9, -0.2] },
  { id: 'radio operator', kind: 'crew', box: [1.3, 2.0, 0.6, 1.4, 0.2, 0.9] },
  { id: 'gunner', turret: true, kind: 'crew', box: [0.2, 0.7, 1.5, 2.0, -0.7, -0.2] },
  { id: 'loader', turret: true, kind: 'crew', box: [0.2, 0.7, 1.5, 2.0, 0.2, 0.7] },
  { id: 'commander', turret: true, kind: 'crew', box: [-0.6, -0.1, 1.5, 2.15, -0.6, -0.1] },
  { id: 'gun and mount', turret: true, kind: 'gun', box: [0.2, 1.0, 1.55, 2.0, -0.15, 0.15] },
  { id: 'hull ammunition (left)', kind: 'ammo', box: [0.0, 1.0, 0.5, 0.9, -1.1, -0.6] },
  { id: 'hull ammunition (right)', kind: 'ammo', box: [0.0, 1.0, 0.5, 0.9, 0.6, 1.1] },
  { id: 'turret ammunition', turret: true, kind: 'ammo', box: [-0.8, -0.3, 1.5, 1.9, 0.3, 0.9] },
  { id: 'transmission', kind: 'drive', box: [1.9, 2.5, 0.55, 1.1, -0.5, 0.5] },
  { id: 'engine', kind: 'engine', box: [-2.6, -1.2, 0.6, 1.4, -0.8, 0.8] },
  { id: 'fuel tank (left)', kind: 'fuel', box: [-1.2, -0.4, 0.55, 1.0, -1.1, -0.6] },
  { id: 'fuel tank (right)', kind: 'fuel', box: [-1.2, -0.4, 0.55, 1.0, 0.6, 1.1] },
];

/** The tank a version name means. The game once told marks apart; saved targets and replay links may still name them. */
export const tankVersion = (v) => (/^[EGHJL]$/.test(v) ? 'III' : /^4[FGH]$/.test(v) ? 'IV' : v);

/**
 * @param {object} data  loaded data/panzer3.js (SI: thicknesses in metres)
 * @param {{version:string, range:number, z?:number, yaw?:number, groundY?:number}} o  range in metres, yaw in degrees
 */
export function buildPanzer(data, { version: named, range, z = 0, yaw = 0, groundY = 0, turretYaw = 0 }) {
  const version = tankVersion(named), V = data.versions[version]; if (!V) throw new Error('unknown tank ' + named);
  const ya = yaw * DEG;
  const fwd = [-cos(ya), 0, -sin(ya)], right = [sin(ya), 0, -cos(ya)], up = [0, 1, 0];
  const base = [range, groundY, z];
  const vec = (l) => [l[0] * fwd[0] + l[1] * up[0] + l[2] * right[0], l[0] * fwd[1] + l[1] * up[1] + l[2] * right[1], l[0] * fwd[2] + l[1] * up[2] + l[2] * right[2]];
  const pos = (l) => { const v = vec(l); return [base[0] + v[0], base[1] + v[1], base[2] + v[2]]; };
  const hardFront = V.boltOnFaceHardened === 1, K = V.scale ?? 1;   // K: a smaller tank is the Panzer III's shape drawn smaller
  const tau = turretYaw * DEG, TC = [0.1, 0];   // the turret turns about its ring (local x, z)
  const rotP = (l) => { const dx = l[0] - TC[0], dz = l[2] - TC[1]; return [TC[0] + dx * cos(tau) - dz * sin(tau), l[1], TC[1] + dx * sin(tau) + dz * cos(tau)]; };
  const rotV = (v) => [v[0] * cos(tau) - v[2] * sin(tau), v[1], v[0] * sin(tau) + v[2] * cos(tau)];
  const plates = [];
  const add = (id, areaName, c0, n0, up0, width, height, e, extra = {}) => {
    const tur = id.startsWith('turret-'), c = tur ? rotP(c0) : c0, n = tur ? rotV(n0) : n0, upL = tur ? rotV(up0) : up0;
    const nb = vec(n), ub = vec(upL), t1 = cross(ub, nb);
    plates.push({ id, area: areaName, tankId: 'pz3', c: pos(c.map((q) => q * K)), n: nb, up: ub, t1, width: width * K, height: height * K, e, faceHardened: false, slope: 0, yaw, groundY, turret: tur,
      hideSlab: true, ...extra });
  };
  const SL = V.slopes ?? data.slopes, sNU = SL.noseUpper, sNL = SL.noseLower, sTF = SL.turretFront;   // radians from the vertical (loaded from degrees)
  add('nose-lower', 'lower nose plate', [2.45, 0.78, 0], [cos(sNL), sin(sNL), 0], [-sin(sNL), cos(sNL), 0], 2.4, 0.5 / cos(sNL), V.noseLower, { faceHardened: hardFront });
  add('nose-upper', "driver's front plate", [2.5, 1.27, 0], [cos(sNU), sin(sNU), 0], [-sin(sNU), cos(sNU), 0], 2.4, 0.5 / cos(sNU), V.noseUpper, { faceHardened: hardFront });
  add('hull-left', 'hull side (left)', [-0.05, 1.0, -1.2], [0, 0, -1], up, 5.3, 1.0, V.hullSide);
  add('hull-right', 'hull side (right)', [-0.05, 1.0, 1.2], [0, 0, 1], up, 5.3, 1.0, V.hullSide);
  add('hull-rear', 'hull rear', [-2.7, 1.0, 0], [-1, 0, 0], up, 2.4, 1.0, V.hullRear, { faceHardened: hardFront });
  add('hull-roof', 'hull roof', [-0.1, 1.5, 0], [0, 1, 0], [1, 0, 0], 2.4, 5.3, V.hullRoof);
  add('hull-floor', 'hull floor', [-0.1, 0.5, 0], [0, -1, 0], [1, 0, 0], 2.4, 5.3, V.hullFloor);
  add('turret-front', 'turret front', [1.05, 1.83, 0], [cos(sTF), sin(sTF), 0], [-sin(sTF), cos(sTF), 0], 1.8, 0.65 / cos(sTF), V.turretFront);
  add('turret-left', 'turret side (left)', [0.1, 1.83, -0.9], [0, 0, -1], up, 2.0, 0.65, V.turretSide);
  add('turret-right', 'turret side (right)', [0.1, 1.83, 0.9], [0, 0, 1], up, 2.0, 0.65, V.turretSide);
  add('turret-rear', 'turret rear', [-0.9, 1.83, 0], [-1, 0, 0], up, 1.8, 0.65, V.turretRear);
  add('turret-roof', 'turret roof', [0.1, 2.15, 0], [0, 1, 0], [1, 0, 0], 1.8, 2.0, V.turretRoof);
  // running gear stands outside the hull side: low down (below the hull) it is the only thing there; higher up, the hull side is behind it,
  // so the two are taken as one spaced layer of the summed thickness
  for (const [sd, sz] of [['left', -1], ['right', 1]]) {
    add('track-' + sd, 'running gear (' + sd + ')', [-0.05, 0.325, sz * 1.35], [0, 0, sz], up, 4.9, 0.35, data.trackThickness, { running: true });
    add('track-' + sd + '-high', 'running gear (' + sd + ')', [-0.05, 0.6, sz * 1.35], [0, 0, sz], up, 4.9, 0.2, data.trackThickness + V.hullSide, { running: true, overHull: true });
  }
  return { id: 'pz3', version, label: V.label, base, fwd, right, yaw, turretYaw, turretCentre: [TC[0] * K, TC[1] * K], plates, scale: K,
    parts: K === 1 ? PARTS : PARTS.map((p) => ({ ...p, box: p.box.map((q) => q * K) })), localVec: (d) => [dot(d, fwd), dot(d, up), dot(d, right)], localPos: (p) => {
    const r = [p[0] - base[0], p[1] - base[1], p[2] - base[2]];
    return [dot(r, fwd), dot(r, up), dot(r, right)];
  }, worldPos: pos, worldVec: vec };
}

function hash32(a, b) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

/** Distance along a ray (local frame) to a box, or null. */
function rayBox(o, d, b) {
  let t0 = 0, t1 = Infinity;
  for (let k = 0; k < 3; k++) {
    const lo = b[2 * k], hi = b[2 * k + 1];
    if (Math.abs(d[k]) < 1e-12) { if (o[k] < lo || o[k] > hi) return null; continue; }
    let a = (lo - o[k]) / d[k], c = (hi - o[k]) / d[k]; if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return null;
  }
  return t0;
}

/**
 * What a perforating shot does inside: the shot line to a depth set by its leftover speed, and a fan of
 * fragments from the hole. `h` is firstPlateHit's result, `armour` resolveHit's; `seed` an integer.
 * Returns {hits:[{part,kind,by,n}], depth} (deterministic).
 */
export function traceInside(tank, h, armour, seed) {
  const sp = sqrt(dot(armour.out, armour.out)), dir = [armour.out[0] / sp, armour.out[1] / sp, armour.out[2] / sp];
  const depth = Math.min(4, Math.max(0.3, sp / 300));   // metres the shot carries on inside (estimate)
  const o = tank.localPos(h.pos), dl = tank.localVec(dir);
  // turret parts are boxes in the turret's own frame: bring the ray there (turn it back by the turret angle about the ring)
  const ta = -tank.turretYaw * DEG, tc = tank.turretCentre, ct = cos(ta), st = sin(ta);
  const oT = [tc[0] + (o[0] - tc[0]) * ct - (o[2] - tc[1]) * st, o[1], tc[1] + (o[0] - tc[0]) * st + (o[2] - tc[1]) * ct], dT = (d) => [d[0] * ct - d[2] * st, d[1], d[0] * st + d[2] * ct];
  const ray = (p, d) => (p.turret ? rayBox(oT, dT(d), p.box) : rayBox(o, d, p.box));
  const tally = new Map(); const bump = (p, by) => { const k = p.id + '|' + by; tally.set(k, { part: p.id, kind: p.kind, by, n: (tally.get(k)?.n ?? 0) + 1 }); };
  let best = null;   // the shot line
  for (const p of tank.parts) { const t = ray(p, dl); if (t !== null && t <= depth && (!best || t < best.t)) best = { t, p }; }
  const first = [];
  for (const p of tank.parts) { const t = ray(p, dl); if (t !== null && t <= depth) first.push({ t, p }); }
  first.sort((a, b) => a.t - b.t);
  for (const f of first.slice(0, 2)) bump(f.p, 'shot');   // the round can strike up to two parts in line
  // fragments: a cone about the shot line, more of them for a thicker plate and a harder hit
  const nFrag = 10 + Math.round(40 * Math.min(1, (armour.eEff ?? 0.03) * 10) * Math.min(1, armour.speed / 900));
  for (let i = 0; i < nFrag; i++) {
    const a = hash32(seed, i * 2 + 1) * 6.2831853, r = sqrt(hash32(seed, i * 2 + 2)) * 0.45;   // half angle about 26 degrees
    // an orthonormal pair about dl
    const w = Math.abs(dl[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u = cross(dl, w), un = sqrt(dot(u, u)), uu = [u[0] / un, u[1] / un, u[2] / un], vv = cross(dl, uu);
    const d = [dl[0] + r * (cos(a) * uu[0] + sin(a) * vv[0]), dl[1] + r * (cos(a) * uu[1] + sin(a) * vv[1]), dl[2] + r * (cos(a) * uu[2] + sin(a) * vv[2])];
    const dn = sqrt(dot(d, d)); const dd = [d[0] / dn, d[1] / dn, d[2] / dn];
    let hit = null;
    for (const p of tank.parts) { const t = ray(p, dd); if (t !== null && t <= depth * 0.8 + 0.5 && (!hit || t < hit.t)) hit = { t, p }; }
    if (hit) bump(hit.p, 'fragments');
  }
  return { hits: [...tally.values()], depth };
}

/** A fresh state for a tank that has taken no damage. */
export const freshState = () => ({ dead: [], gunOut: false, engineOut: false, tracks: [], fire: false, ammoBlown: false, wrecked: false, hits: 0, perforations: 0 });

/**
 * Fold one shot into the tank's state. `report` is {hits, depth} from traceInside (or null when the shot did not get in);
 * `armour` the plate verdict; `plate` the plate struck. Chances use seeded hashes. Returns the new state and this shot's effects.
 */
export function applyDamage(state, plate, armour, report, seed) {
  const s = { ...state, dead: [...state.dead], tracks: [...state.tracks] };
  const effects = []; s.hits++;
  if (plate.running && armour.outcome === 'perforated' && !s.tracks.includes(plate.id.replace('-high', ''))) { s.tracks.push(plate.id.replace('-high', '')); effects.push('track broken'); }
  if (report) {
    s.perforations++;
    let k = 0;
    for (const h of report.hits) {
      k++;
      const roll = hash32(seed, 100 + k);
      if (h.kind === 'crew' && !s.dead.includes(h.part) && (h.by === 'shot' || (h.by === 'fragments' && roll < Math.min(0.9, 0.35 * h.n)))) { s.dead.push(h.part); effects.push(h.part + ' killed'); }
      else if (h.kind === 'gun' && !s.gunOut && (h.by === 'shot' || roll < 0.15 * h.n)) { s.gunOut = true; effects.push('gun disabled'); }
      else if ((h.kind === 'engine' || h.kind === 'drive') && !s.engineOut && (h.by === 'shot' || roll < 0.2 * h.n)) {
        s.engineOut = true;
        effects.push(h.kind === 'engine' ? 'engine disabled' : 'transmission disabled');
      }
      else if (h.kind === 'fuel' && !s.fire && (h.by === 'shot' ? roll < 0.8 : roll < 0.12 * h.n)) { s.fire = true; effects.push('fuel fire'); }
      else if (h.kind === 'ammo' && !s.ammoBlown && (h.by === 'shot' ? roll < 0.7 : roll < 0.1 * h.n)) { s.ammoBlown = true; effects.push('ammunition explodes'); }
    }
    if (!effects.length) effects.push(armour.outcome === 'burst' ? 'burst: nothing vital reached' : 'penetrated: nothing vital hit');
  } else if (!effects.length) effects.push(armour.outcome === 'burst' ? 'burst: nothing vital reached' : armour.outcome === 'ricochet' ? 'ricochet' : 'stopped by the armour');
  // A high-explosive burst that sets a lorry or half-track alight, kills most of those aboard or goes off inside it blows it apart: thin skin, fuel, ammunition and stores all go at once
  if (armour.outcome === 'burst' && (plate.tankId === 'truck' || plate.tankId === 'halftrack') && !s.wrecked && (armour.inside || s.fire || s.dead.length >= 2)) { s.wrecked = true; effects.push('blown apart'); }
  return { state: s, effects };
}

/** One line for the tank as a whole. */
export function statusOf(s, tank) {
  if (tank && tank.id !== 'pz3') return softStatus(s, tank);
  if (s.ammoBlown) return 'Destroyed (ammunition)';
  if (s.fire) return 'Burning';
  const turretCrew = ['gunner', 'loader', 'commander'].filter((n) => s.dead.includes(n)).length;
  if (s.dead.length >= 2 || turretCrew >= 2) return 'Knocked out';
  const bits = [];
  if (s.engineOut || s.tracks.length) bits.push('immobilised');
  if (s.gunOut || s.dead.includes('gunner') || s.dead.includes('loader')) bits.push('gun out');
  if (s.dead.length) bits.push(s.dead.length + ' crew killed');
  if (!bits.length) return s.hits ? 'Fighting fit' : 'Undamaged';
  const t = bits.join(', '); return t.charAt(0).toUpperCase() + t.slice(1);
}

/** One line for a soft vehicle: how many of its people are down, and whether it can still move. */
function softStatus(s, tank) {
  if (s.wrecked) return 'Destroyed, burning';
  if (s.fire) return 'Burning';
  const people = tank.parts.filter((p) => p.kind === 'crew').length, down = s.dead.length;
  const bits = [];
  if (s.engineOut || s.dead.includes('driver')) bits.push('immobilised');
  if (down) bits.push(down + ' of ' + people + ' killed');
  if (!bits.length) return s.hits ? 'Still running' : 'Undamaged';
  const t = bits.join(', '); return t.charAt(0).toUpperCase() + t.slice(1);
}
