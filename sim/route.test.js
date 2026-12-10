import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeZ, routeVz, routeOffset, coastOffset, leadAngle, ROUTE_HALF } from './route.js';

test('starts in the middle and moves the chosen way', () => {
  assert.equal(routeZ(0, 5, 1), 0); assert.equal(routeZ(2, 5, 1), 10); assert.equal(routeZ(2, 5, -1), -10);
  assert.equal(routeZ(100, 0, 1), 0);
});
test('turns round at the ends and stays within the route', () => {
  assert.equal(routeZ(6, 5, 1), 30); assert.equal(routeZ(8, 5, 1), 20); assert.equal(routeZ(18, 5, 1), -30);
  for (let t = 0; t < 200; t += 0.37) assert.ok(Math.abs(routeZ(t, 7, -1)) <= ROUTE_HALF + 1e-9);
});
test('speed has the right sign', () => {
  assert.equal(routeVz(1, 5, 1), 5); assert.equal(routeVz(7, 5, 1), -5); assert.equal(routeVz(1, 5, -1), -5);
});
test('lead angle', () => { assert.ok(Math.abs(leadAngle(3, 457.2) - 0.00656) < 1e-4); });
test('one pass stops at the end', () => {
  assert.equal(routeZ(2, 5, 1, ROUTE_HALF, true), 10); assert.equal(routeZ(100, 5, 1, ROUTE_HALF, true), 30); assert.equal(routeZ(100, 5, -1, ROUTE_HALF, true), -30);
});
test('routeOffset: across, along, and a weave that sways about the line', () => {
  assert.deepEqual(routeOffset(2, { speed: 5, dir: 1, course: 'across', kind: 'fro' }), { dx: 0, dz: 10 });
  assert.deepEqual(routeOffset(2, { speed: 5, dir: 1, course: 'along', kind: 'fro' }), { dx: 10, dz: 0 });
  assert.equal(routeOffset(0, { speed: 5, dir: 1, course: 'across', kind: 'weave' }).dx, 0);
  let lo = 0, hi = 0; for (let t = 0; t < 60; t += 0.2) { const o = routeOffset(t, { speed: 5, dir: 1, course: 'across', kind: 'weave' }); lo = Math.min(lo, o.dx); hi = Math.max(hi, o.dx); }
  assert.ok(lo < -5 && hi > 5 && lo >= -8 - 1e-9 && hi <= 8 + 1e-9, `sway ${lo}..${hi}`);
});
test('a hit vehicle coasts to a stop: slowing evenly, never going backwards, stopping after v T / 2', () => {
  const c = { t0: 10, p0: { dx: 0, dz: 5 }, ux: 0, uz: 1, v: 6, T: 3 };
  assert.deepEqual(coastOffset(c, 10), { dx: 0, dz: 5 });
  let last = 5; for (let t = 10; t <= 14; t += 0.25) { const z = coastOffset(c, t).dz; assert.ok(z >= last - 1e-9); last = z; }
  assert.ok(Math.abs(coastOffset(c, 20).dz - (5 + 6 * 3 / 2)) < 1e-9);
});
