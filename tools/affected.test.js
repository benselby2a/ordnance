import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url), { RULES, WIDE, checksFor, checksAt } = require('./affected.cjs');
const suites = ['engine-shots', 'ui-dialogs', 'missions', 'envs-app', 'audio'], all = suites.flatMap((f) => require(`./checks/${f}.cjs`).map(([n]) => n));

test('every check a rule names exists, and every check is reached by some rule', () => {
  const named = new Set([...WIDE, ...RULES.flatMap(([, list]) => (list === 'all' ? [] : list))]);
  assert.deepEqual([...named].filter((n) => !all.includes(n)), []); assert.deepEqual(all.filter((n) => !named.has(n)), []);
});

test('every file the game ships has a rule of its own', () => {
  const files = execFileSync('git', ['ls-files', 'app.js', 'index.html', 'audio', 'core', 'data', 'drill', 'gun', 'range', 'render', 'sim', 'ui', 'views'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }).split('\n').filter(Boolean);
  assert.deepEqual(files.filter((f) => !RULES.some(([re]) => re.test(f))), []);
  assert.deepEqual(files.filter((f) => /\.(js|html|css)$/.test(f) && !/\.test\.js$/.test(f) && !checksFor(f).length), [], 'code with no check');
});

test('a change takes the checks that cover it', () => {
  assert.ok(checksFor('range/plates3d.js').includes('panzer-shot')); assert.deepEqual(checksFor('docs/map.md'), []); assert.deepEqual(checksFor('sim/tank.test.js'), []);
  assert.equal(checksFor('tools/browser.cjs'), 'all'); assert.deepEqual(checksFor('something/new.js'), WIDE);
  const src = "// top\n  ['one', async (c) => {\n    a\n  }],\n  ['two', async (c) => {\n    b\n  }],\n";
  assert.deepEqual(checksAt(src, [3]), ['one']); assert.deepEqual(checksAt(src, [6]), ['two']); assert.deepEqual(checksAt(src, [1]), ['one', 'two']);
});
