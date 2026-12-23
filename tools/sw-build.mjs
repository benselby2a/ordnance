// Writes precache.json (every file the app needs offline) and stamps the build number into sw.js.
// Called by tools/stamp.mjs. The list is everything that is code or a small generated asset: no tests, tools, docs or data notes.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, sep } from 'node:path';

const KEEP = /\.(js|css|html|png|svg|webmanifest|glb|webp)$/;
const SKIP_DIRS = new Set(['.git', '.claude', 'node_modules', 'shots', 'docs', 'tools', 'validation']);

export function listFiles(root) {
  const out = [];
  (function walk(dir) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p); }
      else if (KEEP.test(e.name) && !/\.(test|golden)\.js$/.test(e.name) && e.name !== 'sw.js' && e.name !== 'kit.html') out.push(relative(root, p).split(sep).join('/'));
    }
  })(root);
  return out.sort();
}

export function writeSw(root, build) {
  const all = listFiles(root), files = ['./', ...all.filter((f) => !f.startsWith('models/'))];
  // models are big, so they are not fetched on install: sw.js keeps each one the first time a mission needs it, until its fingerprint here changes
  const models = Object.fromEntries(all.filter((f) => f.startsWith('models/')).map((f) => [f, createHash('sha256').update(readFileSync(join(root, f))).digest('hex').slice(0, 12)]));
  writeFileSync(join(root, 'precache.json'), JSON.stringify({ build, files, models }, null, 1) + '\n');
  const sw = readFileSync(join(root, 'sw.js'), 'utf8').replace(/^const BUILD = \d+;.*$/m, `const BUILD = ${build};   // stamped by tools/stamp.mjs`);
  writeFileSync(join(root, 'sw.js'), sw);
  return files.length;
}
