// Lets plain Node import three.js the way the browser does, through the same
// specifiers as the page's import map: 'three' and 'three/addons/...'.
// Used by the fast tests (tools/test-fast.mjs) so geometry builders, terrain
// height queries and other logic can be tested without a browser or a GPU.
//
//   node --import ./tools/node-three.mjs --test some.test.js
//
// It resolves to the vendored copy at vendor/three/, or to canyon/vendor/three/
// until Phase 1 copies three.js to the top level. Nothing here renders: WebGL
// is not available in Node, so only maths, geometry and scene-graph code can run.

import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const candidates = [join(root, 'vendor', 'three'), join(root, 'canyon', 'vendor', 'three')];
const threeDir = candidates.find((d) => existsSync(join(d, 'three.module.min.js')));

if (!registerHooks) {
  throw new Error('tools/node-three.mjs needs Node 22.15 or later (module.registerHooks).');
}
if (!threeDir) {
  throw new Error('tools/node-three.mjs: no vendored three.js found in ' + candidates.join(' or '));
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'three') {
      return { url: pathToFileURL(join(threeDir, 'three.module.min.js')).href, shortCircuit: true };
    }
    if (specifier.startsWith('three/addons/')) {
      const rel = specifier.slice('three/addons/'.length);
      return { url: pathToFileURL(join(threeDir, 'addons', rel)).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
