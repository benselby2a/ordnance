// Getting the graphics ready before they are needed. The first time anything is drawn the browser must build its shader and send its pictures and
// shapes to the graphics chip, and each of those can hold a frame up. staged() does all of it behind the loading bar, in short pieces so
// the bar keeps moving; now() does it in one go for a target placed later, when nearly everything is built already.
// Shaders depend on what they are drawn into, so all of it is done into a small buffer of the same kind as the engine's own, never the screen.
import * as THREE from 'three';
import { AIR_LAYER } from '../render/air.js';

const SLICE_MS = 24, PATIENCE_MS = 20000;
/** Let the page paint. The timer is for a page in the background, which is given no frames. */
export const breathe = () => new Promise((r) => { let d = false; const go = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 60); });

export function createWarmup({ scene, renderer, camera, engine }) {
  let rt = null; const pinned = new WeakSet();
  const drawable = (o) => o.isMesh || o.isSprite || o.isPoints || o.isLine;
  const matsOf = (o) => (Array.isArray(o.material) ? o.material : [o.material]).filter(Boolean);
  function target() {
    if (!rt) { const like = engine.composer.renderTarget1; rt = new THREE.WebGLRenderTarget(4, 4, { type: like.texture.type, samples: like.samples }); }
    return rt;
  }
  function into(fn) { const was = renderer.getRenderTarget(); renderer.setRenderTarget(target()); try { fn(); } finally { renderer.setRenderTarget(was); } }
  /** Show everything that is hidden (explosions, fire, marks, effects) and return a function that puts it all back. */
  function reveal() {
    const hid = [], cull = [], mask = camera.layers.mask;
    scene.traverse((o) => { if (!o.visible && !o.isLight) hid.push(o); if (drawable(o)) { cull.push([o, o.frustumCulled]); o.frustumCulled = false; } });
    for (const o of hid) o.visible = true; engine.air.scan(); camera.layers.enable(AIR_LAYER);   // the fire and smoke too
    return () => { camera.layers.mask = mask; for (const o of hid) o.visible = false; for (const [o, f] of cull) o.frustumCulled = f; };
  }
  /** Keep every shader built so far: three.js throws one away with the last material that uses it, and the next target would have to build it again. */
  function pin() { for (const p of renderer.info.programs) if (!pinned.has(p)) { pinned.add(p); p.usedTimes++; } }

  /** All at once. `standIns`: functions that put an explosion's parts in the scene and return their own clean-up. */
  function now(standIns = []) {
    const undo = standIns.map((f) => f()), back = reveal();
    try { into(() => { renderer.compile(scene, camera); renderer.render(scene, camera); }); pin(); } catch { /* the warm-up is only an optimisation */ }
    back(); for (const f of undo) f(); engine.invalidate();
  }

  /** The same in short pieces, before the first frame. report(share, what, detail) is told how far it has got. */
  async function staged(report, standIns = []) {
    const undo = standIns.map((f) => f()), back = reveal(); let last = performance.now();
    const rest = async (share, what, i, n) => { if (performance.now() - last < SLICE_MS) return; report(share, what, n ? `${i} of ${n}` : ''); await breathe(); last = performance.now(); };
    try {
      // 1: hand every kind of thing to the shader compiler; one of each kind is enough
      const kinds = new Map(), mats = new Set(), pics = new Set(), pic = (v) => { if (v?.isTexture && v.image && !v.isRenderTargetTexture) pics.add(v); };
      scene.traverse((o) => {
        if (!drawable(o)) return;
        for (const m of matsOf(o)) { mats.add(m); kinds.set([m.uuid, o.type, !!o.isInstancedMesh, !!o.instanceColor, o.receiveShadow, Object.keys(o.geometry.attributes)].join(), o); }
      });
      const list = [...new Set(kinds.values())];
      for (let i = 0; i < list.length; i++) { into(() => renderer.compile(list[i], camera, scene)); await rest(0.1 * i / list.length, 'Checking everything on the range', i, list.length); }
      // 2: wait for the compiler, which works beside the page where the browser allows it, and take each shader as it is finished
      const progs = [...renderer.info.programs], t0 = performance.now(); let left = progs;
      while (left.length) {
        const late = performance.now() - t0 > PATIENCE_MS, p = left.find((q) => late || q.isReady());
        if (p) { p.getUniforms(); p.getAttributes(); left = left.filter((q) => q !== p); } else last = 0;
        const n = progs.length - left.length; await rest(0.1 + 0.2 * n / progs.length, 'Building the shaders', n, progs.length);
      }
      // 3: the pictures
      for (const m of mats) { for (const v of Object.values(m)) pic(v); for (const u of Object.values(m.uniforms ?? {})) pic(u?.value); }
      let k = 0;
      for (const t of pics) {
        try { renderer.initTexture(t); } catch { /* sent when it is drawn instead */ }
        await rest(0.3 + 0.1 * ++k / pics.size, 'Sending the pictures to the graphics chip', k, pics.size);
      }
      // 4: draw one thing for each shader, a few at a time, then all of it
      const first = new Map(); for (const m of mats) { const p = renderer.properties.get(m).currentProgram; if (p && !first.has(p)) first.set(p, m); }
      const ones = [...first.values()], shown = new Map([...mats].map((m) => [m, m.visible]));
      try {
        for (const m of mats) m.visible = false;
        // the chip works behind the page: wait for it, or the bar would run ahead and then stand still
        for (let i = 0; i < ones.length; i++) {
          ones[i].visible = shown.get(ones[i]);
          into(() => renderer.render(scene, camera));
          ones[i].visible = false;
          if (i % 3 === 2) { await done(); last = 0; await rest(0.4 + 0.45 * i / ones.length, 'Test drawing', i + 1, ones.length); }
        }
      } finally { for (const [m, v] of shown) m.visible = v; }
      last = 0; await rest(0.86, 'Drawing the shadows');
      engine.markShadows(true, true); into(() => renderer.render(scene, camera)); await done();
      last = 0; await rest(0.92, 'Drawing the whole range'); engine.renderWorld(); await done();   // through haze, smoothing and lens, with everything there is
    } catch (e) { console.warn('warm-up not finished', e); } finally { back(); for (const f of undo) f(); }
    report(0.97, 'Drawing the first picture', ''); await breathe();
    engine.markShadows(true, true); engine.prime(); await done(); pin();
  }
  /** Wait until the graphics chip has caught up, without blocking the page. */
  async function done() {
    const gl = renderer.getContext(), s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; gl.flush(); const t0 = performance.now();
    while (gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost() && performance.now() - t0 < PATIENCE_MS) await breathe();
    gl.deleteSync(s);
  }
  return { now, staged };
}
