import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeHeight, makeGrid, meshHeight, EXTENT } from './heightfield.js';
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
