import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { flyCase, CASE, duration } from './casephys.js';

const ground = () => 0;
const throwIt = (v) => ({ pos: new THREE.Vector3(-0.2, 1.0, 5.2), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0.2, 0)), vel: v, spin: new THREE.Vector3(8, 3, 2) });

test('a thrown case falls under gravity, bounces little on sand and comes to rest lying on its side', () => {
  const f = flyCase(throwIt(new THREE.Vector3(-1.1, 0.4, 1.8)), ground);
  assert.ok(duration(f) > 0.5 && duration(f) < 7, 'time ' + duration(f));
  const { pos, axis } = f.rest;
  assert.ok(Math.abs(axis.y) < 0.15, 'lying: axis tilt ' + axis.y);
  assert.ok(Math.abs(pos.y - CASE.radius) < 0.02, 'resting on its side at ' + pos.y);
  assert.ok(pos.z > 5.2 && pos.x < -0.2, 'it went back and to the left');
  // free fall: the first 0.3 s of a drop with no speed fall g t^2 / 2 (about 44 mm)
  const d = flyCase({ pos: new THREE.Vector3(0, 2, 0), quat: new THREE.Quaternion(), vel: new THREE.Vector3(), spin: new THREE.Vector3() }, ground);
  const k = d.t.findIndex((t) => t >= 0.3); assert.ok(Math.abs((2 - d.p[3 * k + 1]) - 0.5 * 9.81 * d.t[k] ** 2) < 2e-3);
});

test('the same throw always flies the same way', () => {
  const a = flyCase(throwIt(new THREE.Vector3(-1, 0.3, 1.5)), ground), b = flyCase(throwIt(new THREE.Vector3(-1, 0.3, 1.5)), ground);
  assert.deepEqual([...a.p], [...b.p]);
});

test('cases thrown to the same place pile up and never pass through each other', () => {
  const rest = [];
  for (let i = 0; i < 6; i++) {
    const f = flyCase(throwIt(new THREE.Vector3(-1.1 + 0.01 * i, 0.4, 1.8)), ground, rest); rest.push(f.rest);
  }
  assert.ok(Math.max(...rest.map((r) => r.pos.y)) > 2 * CASE.radius, 'something came to rest on top of another');
  for (let i = 0; i < rest.length; i++) for (let j = i + 1; j < rest.length; j++) {
    const d = rest[i].pos.distanceTo(rest[j].pos);
    assert.ok(d > CASE.radius, `cases ${i} and ${j} overlap (${d.toFixed(3)} m apart)`);
  }
});
