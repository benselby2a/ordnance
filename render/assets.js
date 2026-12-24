// Downloads of the 3D models (models/), with their progress counted so the loading screen can say what is arriving and how much is left.
// A download is given up only when nothing at all has come for STALL_MS (and one more try has gone the same way): a slow connection that is
// still delivering is waited for, because the loading bar shows it moving. Pictures are decoded off the main thread, so they cost no frame.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const DIR = new URL('../models/', import.meta.url).href, STALL_MS = 20000;
const jobs = new Map();   // model name -> { label, files: [{ got, size, done }], over }

/** File sizes from precache.json (index.html has already asked for it): a compressed response does not say how long it is once unpacked. */
let sizes = null;
const sizeOf = async (f) => { sizes ??= Promise.resolve(globalThis.__precache).then((j) => j?.sizes ?? {}).catch(() => ({})); return (await sizes)[f] ?? 0; };

async function download(file, part) {
  sizeOf(file).then((n) => { part.size ||= n; });
  for (let tries = 2; ; tries--) {
    const stop = new AbortController(); let timer = 0; const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), STALL_MS); };
    try {
      alive(); part.got = 0; const r = await fetch(DIR + file.slice(7), { signal: stop.signal }); if (!r.ok) throw new Error(file + ' ' + r.status);
      if (!r.body?.getReader) { const b = await r.arrayBuffer(); part.got = part.size = b.byteLength; return b; }
      const rd = r.body.getReader(), bits = [];
      for (;;) { const { done, value } = await rd.read(); if (done) break; alive(); bits.push(value); part.got += value.byteLength; }
      part.size = part.got; return await new Blob(bits).arrayBuffer();
    } catch (e) { if (tries <= 1) throw e; } finally { clearTimeout(timer); }
  }
}

async function picture(data, srgb) {
  const blob = new Blob([data], { type: 'image/webp' }); let t;
  try {
    t = new THREE.Texture(await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.needsUpdate = true;
    t.onUpdate = () => { t.image.close(); t.onUpdate = null; };   // the graphics chip has it now: an open bitmap would keep its 4 to 16 MB for as long as the game runs
  } catch {   // a browser without it decodes the ordinary way
    const u = URL.createObjectURL(blob); try { t = await new THREE.TextureLoader().loadAsync(u); } finally { URL.revokeObjectURL(u); }
  }
  t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * Fetch models/<name>.glb and its three pictures.
 * @param {string} label what the player is told is being downloaded, e.g. 'the Panther'
 * @returns {Promise<{scene: THREE.Group, base: THREE.Texture, normal: THREE.Texture, orm: THREE.Texture}>} rejects when a file cannot be had
 */
export async function loadModelFiles(name, label = name) {
  const job = { label, files: [], over: false }; jobs.set(name, job);
  const get = (f) => { const part = { got: 0, size: 0, done: false }; job.files.push(part); return download('models/' + f, part).then((d) => { part.done = true; return d; }); };
  try {
    const [scene, base, normal, orm] = await Promise.all([
      get(name + '.glb').then((d) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(d, '')).then((g) => g.scene),
      get(name + '-base.webp').then((d) => picture(d, true)), get(name + '-normal.webp').then((d) => picture(d)), get(name + '-orm.webp').then((d) => picture(d)),
    ]);
    return { scene, base, normal, orm };
  } finally { job.over = true; }
}

const mb = (n) => (n / 1e6).toFixed(1);
/** How the given jobs stand: the share that has arrived (0 to 1), what is still coming, and the count in megabytes. */
export function summarise(list) {
  let got = 0, size = 0; const waiting = [];
  for (const j of list) { for (const p of j.files) { const s = Math.max(p.size, p.got); size += s; got += j.over ? s : p.got; } if (!j.over) waiting.push(j.label); }
  return { share: !waiting.length ? 1 : size ? Math.min(0.99, got / size) : 0, busy: waiting.length > 0, what: waiting.join(', '), count: size ? `${mb(got)} of ${mb(size)} MB` : '' };
}
export const downloads = () => summarise([...jobs.values()]);
