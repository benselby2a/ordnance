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
