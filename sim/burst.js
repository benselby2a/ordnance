// What a high-explosive burst does, as numbers for the report and the effects (task 6.A). Pure: uses core/he.js and data/he.js.
import { load } from '../data/load.js';
import heData from '../data/he.js';
import { blastRadius, fragmentSet, lethalRadius, craterRadius, fragmentHits } from '../core/he.js';

const D = load(heData, 'he');
const cache = new Map();
const sets = new Map();
const setFor = ({ metal, charge }) => {
  const k = metal + ':' + charge;
  if (!sets.has(k)) sets.set(k, fragmentSet({ metal, charge, mu: D.mottMu, share: D.fragmentShare, sqrt2E: D.gurneySqrt2E }));
  return sets.get(k);
};

/**
 * What a burst at `pos` (ballistic frame) does to the people and parts inside a vehicle (soft or armoured), through its skin of
 * thickness `skinE` m. Returns {hits:[{part, kind, by:'fragments', n}], depth:0} in the shape tank.js applyDamage takes.
 */
export function burstOnVehicle(round, tank, pos, skinE) {
  const set = setFor(round.he), hits = [];
  for (const p of tank.parts) {
    const b = p.box, c = tank.worldPos([(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2]);
    const r = Math.max(0.3, Math.hypot(c[0] - pos[0], c[1] - pos[1], c[2] - pos[2]));
    const a = b[1] - b[0], h = b[3] - b[2], w = b[5] - b[4], area = 2 * (a * h + h * w + w * a) / 4;
    const n = fragmentHits(set, D, r, area, skinE, D.lethalEnergy);
    if (n > 0.02) hits.push({ part: p.id, kind: p.kind, by: 'fragments', n });
  }
  return { hits, depth: 0 };
}

/**
 * Does a high-explosive shell break in before it goes off? The fuze takes a moment to work, and skin no thicker than a third of the shell's
 * diameter gives way at once (a rule of thumb, E): the sheet metal of a truck and the 6 to 14.5 mm of a halftrack do, tank armour does not.
 */
export const breaksIn = (round, plate) => (plate.tankId === 'truck' || plate.tankId === 'halftrack') && plate.e <= round.diameter / 3;
const IN = 0.6;   // how far inside it bursts (m, E)

/** A direct hit at `pos` going along `vel`: {report, inside} for tank.js applyDamage, bursting inside the vehicle if the skin gives way, else on it. */
export function directBurst(round, tank, plate, pos, vel) {
  if (!breaksIn(round, plate)) return { inside: false, report: burstOnVehicle(round, tank, pos, plate.e) };
  const v = Math.sqrt(vel[0] * vel[0] + vel[1] * vel[1] + vel[2] * vel[2]) || 1;
  return { inside: true, report: burstOnVehicle(round, tank, pos.map((q, k) => q + vel[k] / v * IN), 0) };
}

export function burstReport(round, pos, vel, plateId) {
  const { metal, charge } = round.he, key = metal + ':' + charge;
  let c = cache.get(key);
  if (!c) {
    const set = setFor(round.he);
    c = { v0: set.v0, lethal: lethalRadius(set, D), blast: blastRadius(charge, 7000), glass: blastRadius(charge, 1000) };
    cache.set(key, c);
  }
  return { pos: { x: pos[0], y: pos[1], z: pos[2] }, onPlate: plateId, fragmentSpeed: c.v0, lethalRadius: c.lethal, blastRadius: c.blast, glassRadius: c.glass, craterRadius: plateId ? 0 : craterRadius(charge, D.craterRadiusPerCbrtKg), tnt: charge };
}
