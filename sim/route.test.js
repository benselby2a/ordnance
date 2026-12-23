import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeZ, routeVz, routeOffset, coastOffset, leadAngle, ROUTE_HALF, TURN_R, ADVANCE } from './route.js';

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
  { const o = routeOffset(2, { speed: 5, dir: 1, course: 'across', kind: 'fro' }); assert.equal(o.dx, 0); assert.equal(o.dz, 10); }
  { const o = routeOffset(2, { speed: 5, dir: 1, course: 'along', kind: 'fro' }); assert.equal(o.dx, 10); assert.equal(o.dz, 0); }
  assert.equal(routeOffset(0, { speed: 5, dir: 1, course: 'across', kind: 'weave' }).dx, 0);
  let lo = 0, hi = 0; for (let t = 0; t < 60; t += 0.2) { const o = routeOffset(t, { speed: 5, dir: 1, course: 'across', kind: 'weave' }); lo = Math.min(lo, o.dx); hi = Math.max(hi, o.dx); }
  assert.ok(lo < -5 && hi > 5 && lo >= -8 - 1e-9 && hi <= 8 + 1e-9, `sway ${lo}..${hi}`);
});
test('a hit vehicle coasts to a stop: slowing evenly, never going backwards, stopping after v T / 2', () => {
  const c = { t0: 10, p0: { dx: 0, dz: 5 }, ux: 0, uz: 1, v: 6, T: 3 };
  { const o = coastOffset(c, 10); assert.equal(o.dx, 0); assert.equal(o.dz, 5); assert.ok(Math.abs(o.yaw + 90) < 1e-9); }
  let last = 5; for (let t = 10; t <= 14; t += 0.25) { const z = coastOffset(c, t).dz; assert.ok(z >= last - 1e-9); last = z; }
  assert.ok(Math.abs(coastOffset(c, 20).dz - (5 + 6 * 3 / 2)) < 1e-9);
});

test('a vehicle steers round a racetrack: it never jumps, turns smoothly and comes back on the next lane', () => {
  const r = { speed: 5, dir: 1, course: 'across', kind: 'fro' };
  let prev = routeOffset(0, r), maxTurn = 0, maxOff = 0, sawBack = false;
  for (let t = 0.05; t < 80; t += 0.05) {
    const o = routeOffset(t, r), step = Math.hypot(o.dx - prev.dx, o.dz - prev.dz);
    assert.ok(Math.abs(step - 5 * 0.05) < 0.01, `step ${step} at ${t}`);   // constant speed along the path, no teleport
    let dy = o.yaw - prev.yaw; dy = ((dy + 540) % 360) - 180; maxTurn = Math.max(maxTurn, Math.abs(dy));
    maxOff = Math.max(maxOff, o.dx); if (o.dz < 0 && o.dx > 2 * TURN_R - 0.5) sawBack = true; prev = o;
  }
  assert.ok(maxTurn < 5, `a heading step of ${maxTurn} deg in 0.05 s is a spin, not a steer`);
  assert.ok(Math.abs(maxOff - 2 * TURN_R) < 0.2 && sawBack);
  const a = routeOffset(0, r).yaw, b = routeOffset(14, r).yaw; assert.ok(Math.abs(Math.abs(a - b) - 180) < 1 || Math.abs(a - b) < 1);   // pointing along the leg (back on the return leg: reversed)
  for (const dir of [1, -1]) { const y0 = routeOffset(0.5, { speed: 5, dir, course: 'across', kind: 'fro' }).yaw; assert.ok(Math.abs(Math.abs(y0) - 90) < 1e-6); }
});

test('an advance comes all the way in, weaving, and sets off nose to the gun without a jump', () => {
  const r = { speed: 6, dir: -1, course: 'along', kind: 'advance', sway: 1 }, o0 = routeOffset(0, r);
  assert.ok(Math.abs(o0.dx) < 1e-9 && Math.abs(o0.dz) < 1e-9 && Math.abs(o0.yaw) < 1, JSON.stringify(o0));
  let prev = o0, lo = 0, hi = 0, maxTurn = 0, maxYaw = 0;
  for (let t = 0.05; t < 150; t += 0.05) {
    const o = routeOffset(t, r); assert.ok(o.dx < prev.dx, 'always closing');
    maxTurn = Math.max(maxTurn, Math.abs(o.yaw - prev.yaw)); maxYaw = Math.max(maxYaw, Math.abs(o.yaw)); lo = Math.min(lo, o.dz); hi = Math.max(hi, o.dz); prev = o;
  }
  assert.ok(lo < -7 && hi > 7 && lo >= -ADVANCE.sway && hi <= ADVANCE.sway, `${lo}..${hi}`);
  assert.ok(maxTurn < 2 && maxYaw < 35, `turn ${maxTurn}, heading ${maxYaw}`);   // mostly towards the gun, and steering, not spinning
  assert.ok(Math.abs(routeOffset(20, { ...r, sway: -1 }).dz + routeOffset(20, r).dz) < 1e-9);
});
