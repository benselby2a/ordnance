import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportData, parseBackup, applyBackup, KEYS } from './backup.js';

const fake = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), all: () => Object.fromEntries(m) }; };

test('export then import into an empty store gives the same data', () => {
  const a = fake({ 'ord-ui': JSON.stringify({ metric: true, scenario: 'proving' }), 'ord-best': JSON.stringify({ lead: 3 }), 'ord-log': '[]', other: 'x' });
  const text = exportData(a, new Date('2026-01-02T03:04:05Z'));
  assert.match(text, /2026-01-02/); assert.ok(!text.includes('other'));
  const r = parseBackup(text); assert.ok(r.ok);
  const b = fake(); applyBackup(b, r.data);
  assert.deepEqual(JSON.parse(b.getItem('ord-ui')), { metric: true, scenario: 'proving' });
  assert.deepEqual(JSON.parse(b.getItem('ord-best')), { lead: 3 });
});
test('bad files are refused with a reason and change nothing', () => {
  for (const bad of ['', 'not json', '[]', '{"app":"other","data":{}}', '{"app":"ordnance","data":{}}', '{"app":"ordnance","data":{"ord-ui":"[1]"}}', '{"app":"ordnance","data":{"ord-ui":5}}']) {
    const r = parseBackup(bad); assert.equal(r.ok, false, bad); assert.ok(r.error.length > 5);
  }
});
test('unknown keys are dropped and only the known keys are written', () => {
  const r = parseBackup(JSON.stringify({ app: 'ordnance', data: { 'ord-ui': '{}', evil: '1', 'ord-started': '1' } }));
  assert.ok(r.ok); assert.deepEqual(Object.keys(r.data), ['ord-ui']);
  const s = fake(); applyBackup(s, r.data); assert.deepEqual(Object.keys(s.all()), ['ord-ui']); assert.deepEqual(KEYS, ['ord-ui', 'ord-best', 'ord-log', 'ord-results', 'ord-fired']);
});
