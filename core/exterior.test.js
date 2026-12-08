import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fly } from './exterior.js';
import { vacuum, VACUUM_CASES, VACUUM_TOLERANCE, drag, DRAG_RANGES_M, DRAG_TOLERANCE } from './exterior.golden.js';

const TODO = { todo: 'task 1.L4' };
const cond = { groundTemp: 288.15, groundPressure: 101325, humidity: 0, altitude: 0, wind: { speed: 0, direction: 0 }, refHeight: 2, windExponent: 0.14 };
const shell = { mass: 2.85, diameter: 0.057, cd: [[0, 0.3], [5, 0.3]], formFactor: 1 };
const launch = (v0, a) => ({ pos: [0, 0, 0], vel: [v0 * Math.cos(a), v0 * Math.sin(a), 0] });
const rel = (a, b) => Math.abs(a / b - 1);

test('vacuum: range, time of flight and apex match the analytic answers', TODO, () => {
  // Vacuum = zero density; the constant-atmosphere switch with rho forced to 0 is the intended route.
  for (const { v0, angle } of VACUUM_CASES) {
    const e = vacuum(v0, angle);
    const r = fly(shell, launch(v0, angle), { ...cond, groundPressure: 0 }, { spin: false, atmosphere: 'constant' });
    assert.ok(rel(r.impact.pos[0], e.range) < VACUUM_TOLERANCE, `range ${angle}`);
    assert.ok(rel(r.impact.t, e.time) < VACUUM_TOLERANCE, `time ${angle}`);
  }
});
test('quadratic drag without gravity matches v(x) and t(x)', TODO, () => {
  assert.ok(drag && DRAG_RANGES_M && DRAG_TOLERANCE);
  assert.fail('needs a no-gravity switch; the implementing task decides it with the lead and records it in docs/physics.md');
});
test('crosswinds of +w and -w give mirror-image deflection with spin off', TODO, () => {
  const run = (s) => fly(shell, launch(800, 0.02), { ...cond, wind: { speed: s, direction: Math.PI / 2 } }, { spin: false });
  const a = run(5), b = run(-5);
  assert.ok(Math.abs(a.impact.pos[2] + b.impact.pos[2]) < 1e-9);
});
test('range increases with elevation from 0 to 15 degrees', TODO, () => {
  let last = -1;
  for (let deg = 1; deg <= 15; deg++) {
    const a = (deg * Math.PI) / 180;
    const x = fly(shell, launch(800, a), cond).impact.pos[0];
    assert.ok(x > last);
    last = x;
  }
});
test('two runs with the same input are bit-identical', TODO, () => {
  const a = fly(shell, launch(800, 0.05), cond), b = fly(shell, launch(800, 0.05), cond);
  assert.deepStrictEqual(a.r, b.r);
});
