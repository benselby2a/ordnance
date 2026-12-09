import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRecord, append, toCsv, encodeLink, decodeLink, parseLog, verify, LOG_MAX } from './shotlog.js';

const sample = (o = {}) => makeRecord({ year: 1944, round: 'ap', muzzleVelocity: 884.3, elev: 12.5, trav: -3, weather: { tempC: 15, pressureMb: 1013, humidityPct: 50, windMph: 8, windDeg: 90 }, seed: 7, target: { kind: 'panzer', rangeYd: 500 }, tank: { fire: false }, result: { rangeFlat: 457.2, timeOfFlight: 0.61, remainingVelocity: 700, hash: 'abcd1234', armour: { outcome: 'perforation', plateId: 'p1' } }, ...o });

test('record keeps inputs and a result summary', () => {
  const r = sample();
  assert.equal(r.mv, 884.3); assert.equal(r.out.outcome, 'perforation'); assert.equal(r.out.hash, 'abcd1234');
  assert.equal(sample({ result: { rangeFlat: 1, hash: 'x' } }).out.outcome, 'ground');
});
test('append numbers shots and caps the log', () => {
  let log = []; for (let i = 0; i < LOG_MAX + 5; i++) log = append(log, sample());
  assert.equal(log.length, LOG_MAX); assert.equal(log[log.length - 1].n, LOG_MAX + 5);
});
test('share link round-trips and rejects junk', () => {
  const r = sample(); const back = decodeLink('#s=' + encodeLink(r));
  assert.deepEqual(back, { ...r, n: 0 });
  assert.equal(decodeLink('not a link'), null); assert.equal(decodeLink(''), null);
  assert.equal(decodeLink(encodeLink({ ...r, v: 99 })), null);
});
test('csv has a header and quotes awkward cells', () => {
  const lines = toCsv(append([], sample({ target: { kind: 'plate', rangeYd: 100 } }))).trim().split('\n');
  assert.equal(lines.length, 2); assert.ok(lines[0].startsWith('n,year,round')); assert.equal(lines[1].split(',').length, lines[0].split(',').length);
  assert.ok(toCsv([{ ...sample(), n: 1, round: 'a,"b' }]).includes('"a,""b"'));
});
test('parseLog survives junk; verify compares hashes', () => {
  assert.deepEqual(parseLog('{{'), []); assert.deepEqual(parseLog('[1,{"v":1}]'), []);
  assert.equal(parseLog(JSON.stringify([sample()])).length, 1);
  assert.ok(verify(sample(), { hash: 'abcd1234' })); assert.ok(!verify(sample(), { hash: 'abcd1235' }));
});
