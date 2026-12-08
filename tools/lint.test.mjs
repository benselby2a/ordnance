// Tests for tools/lint.mjs: each rule must catch its case, and clean code must pass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { lint, codeOnly } from './lint.mjs';

function repo(files) {
  const root = mkdtempSync(join(tmpdir(), 'ord-lint-'));
  const paths = [];
  for (const [rel, src] of Object.entries(files)) {
    const p = join(root, rel);
    mkdirSync(join(p, '..'), { recursive: true });
    writeFileSync(p, src);
    paths.push(p);
  }
  return { root, paths, done: () => rmSync(root, { recursive: true, force: true }) };
}

function check(files) {
  const r = repo(files);
  try { return lint(r.root, r.paths); } finally { r.done(); }
}

test('clean core and data pass', () => {
  assert.deepEqual(check({
    'core/units.js': 'export const yd = 0.9144;\n',
    'core/exterior.js': "import { sin } from './dmath.js';\n/* Math.sin is fine in a comment */\nexport const f = (x) => sin(x) * Math.sqrt(x) + 'Math.exp in a string'.length;\n",
    'core/dmath.js': 'export const sin = (x) => Math.sin(x);\n',
    'data/guns/qf6pdr.js': "import { yd } from '../../core/units.js';\nexport default { r: yd };\n",
    'core/exterior.test.js': "import * as THREE from 'three';\nMath.random();\n",
  }), []);
});

test('asset files are rejected outside the allowed folders', () => {
  const p = check({ 'gun/wood.png': 'x', 'icons/icon-192.png': 'x', 'tools/baselines/sight.png': 'x', 'audio/bang.wav': 'x' });
  assert.equal(p.length, 2);
  assert.match(p.join('\n'), /gun\/wood\.png/);
  assert.match(p.join('\n'), /audio\/bang\.wav/);
});

test('core may not use engine-dependent maths, the clock or the DOM', () => {
  const p = check({
    'core/a.js': 'export const a = Math.exp(1);\n',
    'core/b.js': 'export const b = 2 ** 3;\n',
    'core/c.js': 'export const c = Math.random();\n',
    'core/d.js': 'export const d = Date.now();\n',
    'core/e.js': 'export const e = performance.now();\n',
    'core/f.js': 'export const f = () => document.body;\n',
  });
  assert.equal(p.length, 6, p.join('\n'));
});

test('core may only import core; data may only import data and units', () => {
  const p = check({
    'core/a.js': "import * as THREE from 'three';\n",
    'core/b.js': "import x from '../data/guns/qf6pdr.js';\n",
    'data/c.js': "import { fly } from '../core/exterior.js';\n",
  });
  assert.equal(p.length, 3, p.join('\n'));
});

test('codeOnly strips comments and strings but keeps lines', () => {
  const c = codeOnly("a // Math.sin\n/* x\n y */ b 'Math.pow' c");
  assert.ok(!c.includes('Math'));
  assert.equal(c.split('\n').length, 3);
});
