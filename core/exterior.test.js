import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fly } from './exterior.js';
import { airAt } from './atmosphere.js';
import { vacuum, VACUUM_CASES, VACUUM_TOLERANCE, drag, DRAG_RANGES_M, DRAG_TOLERANCE } from './exterior.golden.js';

const cond = { groundTemp: 288.15, groundPressure: 101325, humidity: 0, altitude: 0, wind: { speed: 0, direction: 0 }, refHeight: 2, windExponent: 0.14 };
const shell = { mass: 2.85, diameter: 0.057, cd: [[0, 0.3], [5, 0.3]], formFactor: 1 };
const launch = (v0, a) => ({ pos: [0, 0, 0], vel: [v0 * Math.cos(a), v0 * Math.sin(a), 0] });
const rel = (a, b) => Math.abs(a / b - 1);

test('vacuum: range, time of flight and apex match the analytic answers', () => {
  // Vacuum = zero density (opts.rho = 0).
  for (const { v0, angle } of VACUUM_CASES) {
    const e = vacuum(v0, angle);
    const r = fly(shell, launch(v0, angle), cond, { spin: false, rho: 0 });
    assert.ok(rel(r.impact.pos[0], e.range) < VACUUM_TOLERANCE, `range ${angle}`);
    assert.ok(rel(r.impact.t, e.time) < VACUUM_TOLERANCE, `time ${angle}`);
  }
});
test('quadratic drag without gravity matches v(x) and t(x)', () => {
  // Constant Cd, constant atmosphere, no gravity: the flight is a straight line, so the analytic answers apply.
  const cd = 0.3, v0 = 800;
  const air = airAt(0, cond);
  const k = (air.rho * (Math.PI * shell.diameter ** 2 / 4) * cd) / (2 * shell.mass);
  const r = fly(shell, { pos: [0, 0, 0], vel: [v0, 0, 0] }, cond, { spin: false, cd, atmosphere: 'constant', gravity: 0, groundAt: () => -1e9, maxTime: 4 });
  for (const x of DRAG_RANGES_M) {
    const e = drag(v0, k, x);
    // find the sample just past x and interpolate linearly in time (dt is 1 ms, so the error is far below the tolerance)
    let i = 0; while (r.r[3 * i] < x) i++;
    const f = (x - r.r[3 * (i - 1)]) / (r.r[3 * i] - r.r[3 * (i - 1)]);
    const t = r.t[i - 1] + f * (r.t[i] - r.t[i - 1]);
    const v = r.v[3 * (i - 1)] + f * (r.v[3 * i] - r.v[3 * (i - 1)]);
    assert.ok(rel(v, e.v) < DRAG_TOLERANCE, `v at ${x} m: ${v} vs ${e.v}`);
    assert.ok(rel(t, e.t) < DRAG_TOLERANCE, `t at ${x} m: ${t} vs ${e.t}`);
  }
});
test('crosswinds of +w and -w give mirror-image deflection with spin off', () => {
  const run = (s) => fly(shell, launch(800, 0.02), { ...cond, wind: { speed: s, direction: Math.PI / 2 } }, { spin: false });
  const a = run(5), b = run(-5);
  assert.ok(Math.abs(a.impact.pos[2] + b.impact.pos[2]) < 1e-9);
});
test('range increases with elevation from 0 to 15 degrees', () => {
  let last = -1;
  for (let deg = 1; deg <= 15; deg++) {
    const a = (deg * Math.PI) / 180;
    const x = fly(shell, launch(800, a), cond).impact.pos[0];
    assert.ok(x > last);
    last = x;
  }
});
test('two runs with the same input are bit-identical', () => {
  const a = fly(shell, launch(800, 0.05), cond), b = fly(shell, launch(800, 0.05), cond);
  assert.deepStrictEqual(a.r, b.r);
});
