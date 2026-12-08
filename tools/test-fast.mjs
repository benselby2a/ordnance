// Tier 1: the fast checks. Run before every push (`npm test`); the push guard
// (tools/hooks/guard-push.mjs) runs it automatically and blocks a failing push.
//
// Physics and logic only, no browser, no GPU, so it runs the same on any
// machine. The whole run must finish inside BUDGET_S: a slow test belongs in
// the phase-end browser tier, not here (docs/strategy.md, "Test tiers").
//
// Steps:
//  1. Syntax-check every .js/.mjs/.cjs file (node --check), in parallel.
//  2. Rule checks (tools/lint.mjs): no asset files, core/ purity, data/ imports.
//  3. Unit tests: every *.test.js / *.test.mjs, with three.js importable in
//     Node through tools/node-three.mjs.
//  4. Accuracy validation: tools/validate.mjs, once it exists.

import { spawn } from 'node:child_process';
import { readdirSync, existsSync } from 'node:fs';
import { join, relative, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cpus } from 'node:os';
import { lint } from './lint.mjs';

const BUDGET_S = 30;
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const EXCLUDE = new Set(['.git', '.claude', 'node_modules', 'shots', 'vendor', 'canyon']);
const t0 = Date.now();
const rel = (f) => relative(root, f).split(sep).join('/');

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (EXCLUDE.has(e.name) && dir === root) continue;
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

function run(args, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { cwd: root, ...opts });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) => resolve({ code, out }));
  });
}

async function pool(items, limit, fn) {
  const results = [];
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

const failures = [];
const lines = [];
const step = (name, ok, detail) => {
  lines.push(`${ok ? 'pass' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
};

const files = walk(root);
const scripts = files.filter((f) => /\.(m?js|cjs)$/.test(f));

// 1. Syntax.
const syntax = await pool(scripts, Math.max(2, cpus().length), (f) => run(['--check', f]));
const bad = syntax.map((r, i) => ({ ...r, f: scripts[i] })).filter((r) => r.code !== 0);
step('syntax', bad.length === 0, `${scripts.length} files`);
for (const b of bad) failures.push(`syntax: ${rel(b.f)}\n${b.out.trim()}`);

// 2. Rules.
const problems = lint(root, files);
step('rules', problems.length === 0, problems.length ? `${problems.length} problems` : '');
for (const p of problems) failures.push(`rules: ${p}`);

// 3. Unit tests.
const tests = files.filter((f) => /\.test\.m?js$/.test(f)).map(rel).sort();
if (tests.length) {
  const r = await run([
    '--import', './tools/node-three.mjs',
    '--test', '--test-reporter=tap', '--test-timeout=20000',
    ...tests,
  ]);
  const count = (k) => (r.out.match(new RegExp(`^# ${k} (\\d+)`, 'm')) || [])[1] || '?';
  step('unit tests', r.code === 0, `${count('pass')} passed, ${count('fail')} failed, ${count('todo')} todo, ${tests.length} files`);
  if (r.code !== 0) {
    // Keep the failing tests' output only; the full TAP stream is long.
    const failing = r.out.split(/\n(?=\s*(?:not )?ok \d+ - )/).filter((b) => /^\s*not ok/.test(b));
    failures.push(`unit tests:\n${(failing.length ? failing.join('\n') : r.out).trim()}`);
  }
} else {
  step('unit tests', true, 'none yet');
}

// 4. Accuracy validation against the historical tables.
if (existsSync(join(root, 'tools', 'validate.mjs'))) {
  const r = await run(['tools/validate.mjs']);
  step('validate', r.code === 0);
  if (r.code !== 0) failures.push(`validate:\n${r.out.trim()}`);
} else {
  step('validate', true, 'not built yet');
}

const secs = (Date.now() - t0) / 1000;
const inBudget = secs <= BUDGET_S;
step('time', inBudget, `${secs.toFixed(1)} s of ${BUDGET_S} s`);
if (!inBudget) {
  failures.push(`time: the fast tier took ${secs.toFixed(1)} s, over its ${BUDGET_S} s budget. Move slow tests to the phase-end tier (docs/strategy.md) or make them faster; do not raise the budget.`);
}

console.log(lines.join('\n'));
if (failures.length) {
  console.log('\n' + failures.join('\n\n'));
  console.log(`\nnpm test: FAILED (${failures.length})`);
  process.exit(1);
}
console.log('\nnpm test: all passed');
