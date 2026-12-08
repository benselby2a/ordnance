// Cheap rule checks for the fast tests. They catch the mistakes that would
// otherwise only show up as a broken replay or a broken rule much later:
//
//  1. No asset files (models, textures, audio, fonts) outside the allowed
//     places: generated icons in icons/, and screenshot baselines in
//     tools/baselines/. canyon/ is the untouched reference demo.
//  2. core/ is pure and deterministic: no imports from outside core/, no
//     clock, no Math.random, no DOM, and no engine-dependent maths. Functions
//     such as Math.sin, Math.exp, Math.pow and the ** operator may differ in
//     the last bit between browsers (V8 and JavaScriptCore), which would break
//     bit-identical replays across devices. core/dmath.js provides
//     deterministic versions; it is the only core file allowed to use them.
//     Math.sqrt, abs, floor, ceil, round, trunc, min, max, sign, fround and
//     hypot-free arithmetic are exact under IEEE 754 and are allowed.
//  3. data/ imports only from data/ and core/units.js.
//
// Exported for tools/test-fast.mjs and for its own test (tools/lint.test.mjs).

import { readFileSync } from 'node:fs';
import { relative, sep, dirname, resolve } from 'node:path';

export const ASSET_EXT = /\.(png|jpe?g|gif|webp|avif|bmp|tga|ktx2?|dds|exr|hdr|glb|gltf|obj|fbx|stl|ply|usdz?|mp3|wav|ogg|oga|flac|m4a|aac|opus|ttf|otf|woff2?)$/i;
export const ASSET_ALLOWED = [/^icons\//, /^tools\/baselines\//, /^canyon\//];

// Math functions whose results are not guaranteed bit-identical across engines.
const UNSAFE_MATH = /\bMath\.(sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|asinh|acosh|atanh|exp|expm1|log|log1p|log2|log10|pow|cbrt|hypot|random)\b/;
const FORBIDDEN_CORE = [
  [/\bDate\b/, 'Date (the sim must not read the clock)'],
  [/\bperformance\s*\./, 'performance.now (the sim must not read the clock)'],
  [/\b(window|document|navigator|localStorage|requestAnimationFrame)\b/, 'browser globals (core/ must run in plain Node)'],
];

// Remove comments and string/template contents so the patterns only see code.
// Crude but enough for lint: it keeps line numbers by preserving newlines.
export function codeOnly(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    if (c === '/' && d === '/') {
      while (i < n && src[i] !== '\n') i++;
    } else if (c === '/' && d === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') out += '\n'; i++; }
      i += 2;
    } else if (c === '"' || c === "'" || c === '`') {
      const q = c;
      out += q;
      i++;
      while (i < n && src[i] !== q) {
        if (src[i] === '\\') i++;
        else if (src[i] === '\n') out += '\n';
        i++;
      }
      out += q;
      i++;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

function importSpecifiers(src) {
  const specs = [];
  const re = /\b(?:import|export)\s[^;]*?\bfrom\s*(['"])([^'"]+)\1|\bimport\s*\(\s*(['"])([^'"]+)\3\s*\)|\bimport\s*(['"])([^'"]+)\5/g;
  let m;
  while ((m = re.exec(src))) specs.push(m[2] || m[4] || m[6]);
  return specs;
}

function lineOf(code, index) {
  return code.slice(0, index).split('\n').length;
}

// root: repo root. files: absolute paths of every non-excluded file.
export function lint(root, files) {
  const problems = [];
  const rel = (f) => relative(root, f).split(sep).join('/');

  for (const f of files) {
    const r = rel(f);
    if (ASSET_EXT.test(r) && !ASSET_ALLOWED.some((a) => a.test(r))) {
      problems.push(`${r}: asset files are not allowed (generate it in code; generated icons go in icons/, screenshot baselines in tools/baselines/)`);
    }
  }

  for (const f of files) {
    const r = rel(f);
    if (!/\.(m?js)$/.test(r)) continue;
    const inCore = r.startsWith('core/');
    const inData = r.startsWith('data/');
    if (!inCore && !inData) continue;
    const isTest = /\.(test|golden)\.m?js$/.test(r);
    const src = readFileSync(f, 'utf8');
    const code = codeOnly(src);

    for (const spec of importSpecifiers(src)) {
      const target = spec.startsWith('.') ? rel(resolve(dirname(f), spec)) : spec;
      if (inCore && !isTest && !target.startsWith('core/')) {
        problems.push(`${r}: core/ may only import from core/ (found '${spec}')`);
      }
      if (inData && !isTest && !(target.startsWith('data/') || target === 'core/units.js')) {
        problems.push(`${r}: data/ may only import from data/ and core/units.js (found '${spec}')`);
      }
    }

    if (!inCore || isTest) continue;
    for (const [re, what] of FORBIDDEN_CORE) {
      const m = re.exec(code);
      if (m) problems.push(`${r}:${lineOf(code, m.index)}: ${what}`);
    }
    if (r !== 'core/dmath.js') {
      const m = UNSAFE_MATH.exec(code);
      if (m) {
        const why = m[1] === 'random' ? 'use a core/rng.js stream' : 'use core/dmath.js (deterministic across browsers)';
        problems.push(`${r}:${lineOf(code, m.index)}: Math.${m[1]} is not allowed in core/: ${why}`);
      }
      const p = /\*\*/.exec(code);
      if (p) problems.push(`${r}:${lineOf(code, p.index)}: the ** operator is not allowed in core/: use dmath.pow, or multiply for small integer powers`);
    }
  }
  return problems;
}
