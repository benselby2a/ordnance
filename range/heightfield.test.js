import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeHeight, makeGrid, meshHeight, EXTENT } from './heightfield.js';
import { allMissions } from '../data/campaigns.js';
import { environmentById } from '../data/environments/index.js';
import { mulberry32 } from '../render/params.js';

const grid = makeGrid(1);

test('the firing point sits on a flat, level pad at height 0', () => {
  const h = makeHeight(1);
  for (let a = 0; a < 8; a++) assert.ok(Math.abs(h(25 * Math.cos(a), 25 * Math.sin(a) + 3)) < 1e-12);
  assert.equal(h(0, 0), 0);
});

test('the height is 0 beyond the edge, and every vertex stays inside plausible bounds', () => {
  const h = makeHeight(1);
  assert.equal(h(5000, -5000), 0);
  assert.equal(h(0, -3500), 0);
  assert.equal(h(-900, -100), 0);
  assert.ok(grid.h.every((v) => v > -3 && v < 60));
  assert.ok(grid.h.reduce((m, v) => Math.max(m, v), 0) > 8, 'ridges rise at the far end');
});

test('the rendered mesh matches the height function within 5 cm at 100 random points', () => {
  const rnd = mulberry32(99);
  let worst = 0;
  for (let k = 0; k < 100; k++) {
    const x = EXTENT.xMin + rnd() * (EXTENT.xMax - EXTENT.xMin);
    const z = EXTENT.zMin + rnd() * (EXTENT.zMax - EXTENT.zMin);
    worst = Math.max(worst, Math.abs(meshHeight(grid, x, z) - grid.height(x, z)));
  }
  assert.ok(worst < 0.05, `worst error ${worst} m`);
});

test('also within 5 cm along the whole centre line, where shots fly and land', () => {
  let worst = 0;
  for (let z = 300; z > -3300; z -= 3.7) worst = Math.max(worst, Math.abs(meshHeight(grid, 11.3, z) - grid.height(11.3, z)));
  assert.ok(worst < 0.05, `worst error ${worst} m`);
});

test('the same seed gives the same ground; a different seed does not', () => {
  assert.equal(makeHeight(1)(200, -2700), makeHeight(1)(200, -2700));
  assert.notEqual(makeHeight(1)(200, -2700), makeHeight(2)(200, -2700));
});

test('the grid is fine near the gun and cheap far away', () => {
  const k = grid.zs.findIndex((z) => z < -2500), near = grid.zs[0] - grid.zs[1], far = grid.zs[k - 1] - grid.zs[k];
  assert.ok(near <= 2.5 && far >= 7, `near ${near} far ${far}`);
  assert.ok(grid.xs.length * grid.zs.length < 150000, `${grid.xs.length * grid.zs.length} vertices`);
});

test('on high ground the gun keeps its level pad, the road below is level, and the gun sees all of it', () => {
  const H = 0.9;
  for (const m of allMissions().filter((q) => q.perch)) {
    const env = environmentById(m.env), D = m.perch.dropM, R = (m.perch.roadYd ?? 0) * 0.9144, f = makeHeight(env.seed, env.terrain, { drop: D, roadM: R });
    for (let a = 0; a < 6.3; a += 0.3) assert.ok(Math.abs(f(6 * Math.cos(a), 6 * Math.sin(a))) < 1e-9, m.id + ' pad');
    assert.equal(f(-499.9, -900) < -D + 1, true); assert.ok(Math.abs(f(900, -900) + D) < 1e-9, m.id + ' beyond the edge');
    const see = (x, z, y) => { for (let k = 0.01; k < 0.98; k += 0.005) if (f(x * k, z * k) > H + (y - H) * k) return false; return true; };
    for (const t of m.targets ?? [m.target]) {
      const z = -t.rangeYd * 0.9144, ends = t.exitM ? [t.zM, t.exitM * t.dir] : [-10, 10];
      assert.ok(Math.atan2(D + H, -z) < 4.8 * Math.PI / 180, m.id + ': the gun can point down that far');
      for (let x = Math.min(...ends); x <= Math.max(...ends); x += 5) {
        if (t.exitM) assert.ok(Math.abs(f(x, z) + D) < 1e-9, `${m.id}: the road is not level at ${x}`);
        assert.ok(see(x, z, -D + 1), `${m.id}: ground hides the target at ${x}, ${z.toFixed(0)}`);
      }
    }
  }
});
