import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeZ, routeVz, leadAngle, ROUTE_HALF } from './route.js';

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
