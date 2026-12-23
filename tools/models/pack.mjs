// Packs a baked model for the game: joins repeated vertices, quantises and compresses the mesh (meshopt). The pictures are packed by pack.py.
//   npm i --prefix DIR @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
//   NODE_PATH is not read by modules, so run it from DIR:  node pack.mjs raw.glb out.glb
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const need = createRequire(process.cwd() + '/'), get = (n) => import(pathToFileURL(need.resolve(n)).href);
const { NodeIO } = await get('@gltf-transform/core'), { ALL_EXTENSIONS } = await get('@gltf-transform/extensions'), { weld, dedup, meshopt, prune } = await get('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder } = await get('meshoptimizer');
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(process.argv[2]);
await doc.transform(dedup(), weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeTexcoord: 13, quantizeNormal: 10 }));
await io.write(process.argv[3], doc);
let v = 0, t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { v += p.getAttribute('POSITION').getCount(); t += p.getIndices().getCount() / 3; }
console.log(`${v} vertices, ${t} triangles`);
