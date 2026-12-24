import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClock } from './clock.js';

/** A pretend browser: time moves only when told to. */
function host() {
  let t = 1000, n = 0; const timers = new Map();
  return { time: () => t, set: (fn, ms) => { timers.set(++n, { fn, at: t + ms }); return n; }, clear: (h) => timers.delete(h),
    run(ms) {
      const end = t + ms;
      for (;;) { const next = [...timers].filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!next) break; timers.delete(next[0]); t = Math.max(t, next[1].at); next[1].fn(); }
      t = end;
    } };
}
test('a timer waits out the time the page is hidden', () => {
  const h = host(), c = createClock(h), t0 = c.now(); let rang = null; c.later(() => { rang = c.now() - t0; }, 500);
  h.run(200); c.pause(); h.run(60000); assert.equal(rang, null); assert.equal(c.now() - t0, 200);
  c.resume(); h.run(299); assert.equal(rang, null); h.run(1); assert.equal(rang, 500);
});
test('timers can be set and cancelled while it stands still', () => {
  const h = host(), c = createClock(h), out = [];
  c.pause();
  const a = c.later(() => out.push('a'), 10);
  c.later(() => out.push('b'), 20);
  c.pause();
  h.run(100);
  c.cancel(a);
  c.cancel(undefined);
  c.cancel(0);
  c.resume(); c.resume(); h.run(19); assert.deepEqual(out, []); h.run(1); assert.deepEqual(out, ['b']);
});
