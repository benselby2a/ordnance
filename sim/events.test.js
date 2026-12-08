import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus, EVENTS } from './events.js';

test('handlers run in order and unknown events are rejected', () => {
  const bus = createBus(), seen = [];
  bus.on(EVENTS.impact, (p) => seen.push(['a', p.x]));
  bus.on(EVENTS.impact, (p) => seen.push(['b', p.x]));
  bus.emit(EVENTS.impact, { x: 1 });
  assert.deepEqual(seen, [['a', 1], ['b', 1]]);
  assert.throws(() => bus.emit('nope', {}));
  assert.throws(() => bus.on('nope', () => {}));
});
