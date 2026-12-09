// Writes version.js: the app version (package.json), a build number (commits so far + 1) and the build time.
// Run before committing a release: node tools/stamp.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writeSw } from './sw-build.mjs';
const root = new URL('..', import.meta.url);
const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
let build = 1;
try { build = Number(execFileSync('git', ['rev-list', '--count', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()) + 1; } catch { /* no git */ }
const time = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
writeFileSync(new URL('version.js', root), `// Written by tools/stamp.mjs. Do not edit.\nexport default { version: ${JSON.stringify(pkg.version || '0.0.0')}, build: ${build}, time: ${JSON.stringify(time)} };\n`);
const n = writeSw(fileURLToPath(root), build);
console.log(`precached ${n} files`);
console.log(`stamped v${pkg.version} build ${build} ${time}`);
