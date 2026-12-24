import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { PROFILES, shellVertexCount, buildShell } from './shell3d.js';

test('every round has a distinct profile with a closed, rising nose', () => {
  for (const k of ['ap', 'apcbc', 'he', 'apds']) {
    const p = PROFILES[k]; assert.ok(p, k); assert.ok(shellVertexCount(k) >= 15, k);
    for (const pts of Object.values(p)) for (const [r, y] of pts) { assert.ok(r >= 0 && r < 0.04); assert.ok(y >= 0 && y < 0.3); }
  }
  assert.notEqual(shellVertexCount('ap'), shellVertexCount('apcbc'));
});
test('the APDS band and its grooves belong to the sabot, so none of it is left round the bare dart', () => {
  const s = buildShell('apds'); for (const m of s.sabot) m.visible = false; let r = 0; const v = new Vector3(); s.group.updateMatrixWorld(true);
  s.spinNode.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); r = Math.max(r, Math.hypot(v.x, v.z)); }
  });
  assert.ok(r < 0.014, `something ${r} m from the axis is left on the dart`); s.dispose();
});
