// Accuracy validation (task 1.B7): compares the physics with data/validation/*.json and prints
// pass/fail rows. Exits non-zero on any failure. Runs inside the fast test tier (under 5 s).
// Rows that have no real evidence yet say so; a value at confidence E is a provisional check.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { firetable } from './firetable.mjs';
import { createSim } from '../sim/sim.js';
import { PLACEHOLDER_ROUND, standardConditions } from '../sim/defaults.js';
import range from '../data/range.js';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'validation');
const rows = [];
const row = (name, ok, detail) => rows.push({ name, ok, detail });

for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
  const v = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const tag = v.confidence === 'E' ? ' (provisional, E)' : ` (${v.confidence})`;
  const t = firetable(PLACEHOLDER_ROUND, v.timeOfFlight.map((x) => x.rangeM));
  t.forEach((r, i) => {
    const want = v.timeOfFlight[i].time, pct = 100 * (r.time - want) / want;
    row(`${f} time of flight ${r.rangeM} m${tag}`, Math.abs(pct) <= v.tolerancePct, `${r.time.toFixed(3)} s against ${want} s, ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`);
  });
  const el = t.map((r) => r.elevMin);
  row(`${f} elevation rises with range`, el.every((e, i) => i === 0 || e > el[i - 1]), el.map((e) => e.toFixed(0) + '′').join(' '));
}

// Repeatability: the same seed and inputs give the same result hash.
const spec = () => ({ round: PLACEHOLDER_ROUND, elevation: 0.01, traverse: 0.001, conditions: standardConditions(), seed: 7 });
const h1 = createSim({ range }).fire(spec()).result.hash, h2 = createSim({ range }).fire(spec()).result.hash;
row('repeatability: same inputs, same hash', h1 === h2, h1);

for (const n of ['elevation at 1,000 yd', 'remaining velocity', 'charge-temperature correction', 'penetration']) row(`${n}: needs real table data`, true, 'skipped, no evidence yet');

let bad = 0;
for (const r of rows) { if (!r.ok) bad++; console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}  ${r.detail}`); }
console.log(bad ? `validate: ${bad} failed` : 'validate: all passed');
process.exit(bad ? 1 : 0);
