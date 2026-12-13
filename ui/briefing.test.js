import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rangeText, briefing } from './briefing.js';

test('range text: rounded to 50, a span for several targets, metres on request', () => {
  assert.equal(rangeText([512]), 'approximately 500 yd');
  assert.equal(rangeText([600, 900, 800]), 'approximately 600 to 900 yd');
  assert.equal(rangeText([1000]), 'approximately 1,000 yd');
  assert.equal(rangeText([500], true), 'approximately 450 m');
  assert.equal(rangeText([]), '');
});
test('the dialog: tutorial welcomes, missions say their purpose, shots and range', () => {
  const t = briefing({ title: 'Tutorial: your first shot', tutorial: true, target: { rangeYd: 100 } });
  assert.match(t.title, /Welcome/); assert.match(t.lines.join(' '), /approximately 100 yd/);
  const m = briefing({ title: 'First Contact ★☆☆', note: 'Two tanks halted.', challenge: { shots: 4, par: 2 }, targets: [{ rangeYd: 400 }, { rangeYd: 700 }] });
  assert.equal(m.title, 'First Contact'); assert.match(m.lines.join(' '), /4 shots/); assert.match(m.lines.join(' '), /targets are approximately 400 to 700 yd/);
  assert.equal(briefing({ title: 'x', note: 'Free.', target: { kind: 'none' } }).lines.length, 1);
});
