// What a high-explosive burst does, as numbers for the report and the effects (task 6.A). Pure: uses core/he.js and data/he.js.
import { load } from '../data/load.js';
import heData from '../data/he.js';
import { blastRadius, fragmentSet, lethalRadius, craterRadius } from '../core/he.js';

const D = load(heData, 'he');
const cache = new Map();

export function burstReport(round, pos, vel, plateId) {
  const { metal, charge } = round.he, key = metal + ':' + charge;
  let c = cache.get(key);
  if (!c) {
    const set = fragmentSet({ metal, charge, mu: D.mottMu, share: D.fragmentShare, sqrt2E: D.gurneySqrt2E });
    c = { v0: set.v0, lethal: lethalRadius(set, D), blast: blastRadius(charge, 7000), glass: blastRadius(charge, 1000) };
    cache.set(key, c);
  }
  return { pos: { x: pos[0], y: pos[1], z: pos[2] }, onPlate: plateId, fragmentSpeed: c.v0, lethalRadius: c.lethal, blastRadius: c.blast, glassRadius: c.glass, craterRadius: plateId ? 0 : craterRadius(charge, D.craterRadiusPerCbrtKg), tnt: charge };
}
