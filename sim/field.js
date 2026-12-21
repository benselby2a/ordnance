// Indirect fire, pure and testable in Node: the 25-pounder's shell flight, firing data, the observer's corrections,
// fragments and line of sight. Map frame: e (east), n (north), h (height), metres. Bearings are clockwise from north.
import { fly } from '../core/exterior.js';
import { stream } from '../core/rng.js';
import { toSI } from '../core/units.js';
import gun from '../data/guns/qf25pdr.js';
import { standardConditions, PLACEHOLDER_ROUND } from './defaults.js';

export const YD = 0.9144;
const DEG = Math.PI / 180, MINUTE = DEG / 60;
const MASS = toSI(gun.shell.mass.v, gun.shell.mass.u), DIAM = toSI(gun.calibre.v, gun.calibre.u), TRUNNION = gun.trunnionHeight.v;
export const CHARGES = ['1', '2', '3', 'S'];
export const chargeName = (c) => (c === 'S' ? 'Super' : 'Charge ' + c);
const FLIGHT = { spin: false, dt: 0.02 };
const round = (charge, k) => ({ mass: MASS, diameter: DIAM, muzzleVelocity: gun.charges[charge].velocity.v, formFactor: k, cd: PLACEHOLDER_ROUND.cd });

function flyFlat(p, elev) {
  const v = p.muzzleVelocity, f = fly(p, { pos: [0, 0, 0], vel: [v * Math.cos(elev), v * Math.sin(elev), 0] }, standardConditions(), { ...FLIGHT, baseHeight: TRUNNION });
  return f.impact ? Math.hypot(f.impact.pos[0], f.impact.pos[2]) : NaN;
}

let fitted = 0;
/** The drag form factor, fitted so that charge super reaches the published maximum range. */
export function formFactor() {
  if (fitted) return fitted;
  let lo = 0.4, hi = 3;
  for (let i = 0; i < 22; i++) {
    const k = (lo + hi) / 2, p = round('S', k);
    const best = Math.max(flyFlat(p, 41 * DEG), flyFlat(p, 43 * DEG), flyFlat(p, 45 * DEG));
    if (best > gun.maxRange.v) lo = k; else hi = k;
  }
  fitted = (lo + hi) / 2;
  return fitted;
}

const tables = new Map();
/** [elevation rad, range m] pairs for one charge in still standard air, rising to the longest range. */
export function rangeTable(charge) {
  if (tables.has(charge)) return tables.get(charge);
  const p = round(charge, formFactor()), t = [];
  for (let d = 0; d <= 45; d += 1.5) { const r = flyFlat(p, d * DEG); if (t.length && r <= t[t.length - 1][1]) break; t.push([d * DEG, r]); }
  tables.set(charge, t);
  return t;
}
export const maxRange = (charge) => { const t = rangeTable(charge); return t[t.length - 1][1]; };
export const minRange = (charge) => rangeTable(charge)[1][1];

/** Elevation (rad) for a range on flat ground with this charge, or NaN out of reach. */
export function elevationFor(charge, rangeM) {
  const t = rangeTable(charge);
  if (rangeM < t[0][1] || rangeM > t[t.length - 1][1]) return NaN;
  let i = 1; while (i < t.length - 1 && t[i][1] < rangeM) i++;
  const [e0, r0] = t[i - 1], [e1, r1] = t[i];
  let e = e0 + (e1 - e0) * (rangeM - r0) / (r1 - r0);
  const p = round(charge, formFactor()), r = flyFlat(p, e);   // one correction step against the real flight
  e += (rangeM - r) * (e1 - e0) / (r1 - r0);
  return e;
}

/** The lowest charge that reaches the range with something in hand. */
export const chooseCharge = (rangeM) => CHARGES.find((c) => maxRange(c) >= rangeM * 1.12) || (maxRange('S') >= rangeM ? 'S' : null);

export const bearingDistance = (from, to) => { const de = to.e - from.e, dn = to.n - from.n; return { bearing: (Math.atan2(de, dn) / DEG + 360) % 360, range: Math.hypot(de, dn) }; };

/** The met message's wind as the flight's frame sees it for a line of fire: `from` is the bearing it blows from. */
function windFor(met, bearingRad) {
  if (!met || !met.speed) return { speed: 0, direction: 0 };
  const we = -met.speed * Math.sin(met.from * DEG), wn = -met.speed * Math.cos(met.from * DEG);
  const x = we * Math.sin(bearingRad) + wn * Math.cos(bearingRad), z = we * Math.cos(bearingRad) - wn * Math.sin(bearingRad);
  return { speed: Math.hypot(x, z), direction: Math.atan2(z, x) };
}

/**
 * One round. `data` is what is on the dials: {charge, bearingMin (minutes from north), rangeYd}.
 * opts: gunPos, heightAt(e, n), met, disperse {seed, n}, drift {bearingMin, rangeYd}.
 * Returns {impact: {e, n, h}, time, apex, dir (unit [e, h, n] at the burst), path: [[e, h, n, t], ...]} or null if the range is off the scale.
 */
export function fireRound(data, { gunPos = { e: 0, n: 0 }, heightAt = () => 0, met = null, disperse = null, drift = null } = {}) {
  let elev = elevationFor(data.charge, (data.rangeYd + (drift?.rangeYd || 0)) * YD);
  if (!Number.isFinite(elev)) return null;
  let bearing = (data.bearingMin + (drift?.bearingMin || 0)) * MINUTE;
  let p = round(data.charge, formFactor());
  if (disperse) {
    const u = stream(disperse.seed, 'round ' + disperse.n), norm = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
    p = { ...p, muzzleVelocity: p.muzzleVelocity * (1 + 0.003 * norm()) };
    elev += 0.6e-3 * norm(); bearing += 0.8e-3 * norm();
  }
  const h0 = heightAt(gunPos.e, gunPos.n), sin = Math.sin(bearing), cos = Math.cos(bearing);
  const toMap = (x, z) => ({ e: gunPos.e + x * sin + z * cos, n: gunPos.n + x * cos - z * sin });
  const conditions = { ...standardConditions(), wind: windFor(met, bearing) };
  const v = p.muzzleVelocity;
  const f = fly(p, { pos: [0, 0, 0], vel: [v * Math.cos(elev), v * Math.sin(elev), 0] }, conditions, {
    ...FLIGHT, baseHeight: TRUNNION, groundAt: (x, z) => { const m = toMap(x, z); return heightAt(m.e, m.n) - h0 - TRUNNION; },
  });
  if (!f.impact) return null;
  const up = (y) => h0 + TRUNNION + y;
  const path = []; let apex = 0;
  for (let i = 0; i < f.t.length; i += 5) { const m = toMap(f.r[3 * i], f.r[3 * i + 2]); path.push([m.e, up(f.r[3 * i + 1]), m.n, f.t[i]]); apex = Math.max(apex, f.r[3 * i + 1]); }
  const hit = toMap(f.impact.pos[0], f.impact.pos[2]);
  const impact = { e: hit.e, n: hit.n, h: heightAt(hit.e, hit.n) };
  path.push([impact.e, impact.h, impact.n, f.impact.t]);
  const [vx, vy, vz] = f.impact.vel, s = Math.hypot(vx, vy, vz);
  return { impact, time: f.impact.t, apex, path, dir: [(vx * sin + vz * cos) / s, vy / s, (vx * cos - vz * sin) / s] };
}

/** The dial settings that would put a round on `aim`: charge, bearing to the minute, range to 25 yd. With `met`, corrected for the wind. */
export function firingData(gunPos, aim, { heightAt = () => 0, met = null, charge = null } = {}) {
  const c = charge || chooseCharge(bearingDistance(gunPos, aim).range);
  if (!c) return null;
  let p = { e: aim.e, n: aim.n }, data = null;
  for (let i = 0; i < 4; i++) {
    const { bearing, range } = bearingDistance(gunPos, p);
    data = { charge: c, bearingMin: Math.round(bearing * 60), rangeYd: Math.round(range / YD / 25) * 25 };
    const r = fireRound(data, { gunPos, heightAt, met });
    if (!r) break;
    p = { e: p.e + aim.e - r.impact.e, n: p.n + aim.n - r.impact.n };
  }
  return data;
}

// ---- the observer. His frame is the line from the observation post to the target: "add" goes further along it, "right" to its right.
const opFrame = (op, target) => { const d = bearingDistance(op, target).bearing * DEG; return { along: [Math.sin(d), Math.cos(d)], right: [Math.cos(d), -Math.sin(d)] }; };

/** The correction that moves a burst seen at `seen` onto the target, to the nearest 25 m each way. */
export function correctionFor(op, target, seen) {
  const { along, right } = opFrame(op, target), de = target.e - seen.e, dn = target.n - seen.n;
  const q = (v) => Math.round(v / 25) * 25 || 0;
  return { add: q(de * along[0] + dn * along[1]), right: q(de * right[0] + dn * right[1]) };
}
/** A correction applied to the point being fired at. */
export function applyCorrection(aim, op, target, c) {
  const { along, right } = opFrame(op, target);
  return { e: aim.e + along[0] * c.add + right[0] * c.right, n: aim.n + along[1] * c.add + right[1] * c.right };
}
export function correctionText({ add, right }) {
  const a = add > 0 ? `Add ${add}` : add < 0 ? `Drop ${-add}` : '', b = right > 0 ? `Right ${right}` : right < 0 ? `Left ${-right}` : '';
  return [b, a].filter(Boolean).join(', ') || 'On target';
}

/** Can a viewer see a point, or is ground in the way? */
export function lineOfSight(from, to, heightAt, eye = 1.6, above = 2) {
  const a = heightAt(from.e, from.n) + eye, b = heightAt(to.e, to.n) + above;
  const steps = Math.max(8, Math.ceil(Math.hypot(to.e - from.e, to.n - from.n) / 15));
  for (let i = 1; i < steps; i++) { const k = i / steps; if (heightAt(from.e + (to.e - from.e) * k, from.n + (to.n - from.n) * k) > a + (b - a) * k) return false; }
  return true;
}

export const FRAGMENTS = 700;
/**
 * Fragments of one burst, each a ray with its own reach. `dir` is the shell's direction [e, h, n] as it bursts.
 * Targets are boxes {id, e, n, h, size: [east, up, north]}. Returns the number of fragments that reach each, by id;
 * a burst inside (or within a metre of) a box is a direct hit and counts as a hundred.
 */
export function fragmentHits(burst, dir, targets, seed, count = FRAGMENTS) {
  const u = stream(seed, 'frag'), hits = {};
  const near = targets.filter((t) => Math.hypot(t.e - burst.e, t.n - burst.n) < 90);
  for (const t of targets) hits[t.id] = 0;
  if (!near.length) return hits;
  const o = [burst.e, burst.h + 0.2, burst.n];
  const box = near.map((t) => ({ id: t.id, lo: [t.e - t.size[0] / 2, t.h, t.n - t.size[2] / 2], hi: [t.e + t.size[0] / 2, t.h + t.size[1], t.n + t.size[2] / 2] }));
  for (const b of box) if (o.every((v, i) => v > b.lo[i] - 1 && v < b.hi[i] + 1)) hits[b.id] += 100;
  for (let k = 0; k < count; k++) {
    // most fragments leave the shell's side; the rest go anywhere
    let x, y, z;
    for (let tries = 0; tries < 6; tries++) {
      const cz = 2 * u() - 1, a = 2 * Math.PI * u(), s = Math.sqrt(1 - cz * cz); x = s * Math.cos(a); y = cz; z = s * Math.sin(a);
      if (Math.abs(x * dir[0] + y * dir[1] + z * dir[2]) < 0.45 || u() < 0.2) break;
    }
    const reach = Math.min(80, 8 - Math.log(1 - u()) * 16), d = [x, y, z];
    if (y < -0.03) continue;   // into the ground at its feet
    let best = reach, who = null;
    for (const b of box) {
      let t0 = 0, t1 = best;
      for (let i = 0; i < 3 && t0 <= t1; i++) { const inv = 1 / (d[i] || 1e-9), p = (b.lo[i] - o[i]) * inv, q = (b.hi[i] - o[i]) * inv; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
      if (t0 <= t1) { best = t0; who = b.id; }
    }
    if (who !== null) hits[who]++;
  }
  return hits;
}
