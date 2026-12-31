// The render engine: renderer, post-processing chain, still-frame refinement
// (accumulation), shadow-map management and the draw-only-when-needed loop.
// Extracted from canyon/scene.js (task 1.L1d); docs/engine.md explains every part
// and the traps. Nothing here knows about guns, canyons or ships.
//
//   const renderer = createRenderer(canvas);
//   const engine = createEngine({ renderer, scene, camera, lights, hooks });
//   engine.resize(innerWidth, innerHeight);   // draws, then refines when still
//
// hooks (all optional):
//   update(dtMs, k)  advance anything that moves; return true while it still moves.
//                    dtMs is capped to 1-100 ms; k = dtMs / (1000/60).
//   layoutCamera(W, H)  set the camera's aspect, fov and projection for a new size.
//   focusPoint       Vector3 the depth of field keeps sharp (default: 20 m ahead).
//
// Rules (docs/engine.md): anything that changes the picture must call engine.kick();
// anything that animates must stop returning true when it stops, or the page redraws
// forever and drains phone batteries.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Q, num, DPR, halton, quadVS } from './params.js';
import { AtmospherePass, TAAPass, TAA, PEAK } from './passes.js';
import { makeLensPass, TONE } from './lens.js';
import { OverlayPass } from './overlay.js';
import { AirPass, BROKEN_GLSL } from './air.js';
import { NEAR_R } from './lights.js';

const ACC_N = Math.max(0, Math.round(num('accum', 32)));            // frames averaged when still (0 = off)
const PENUMBRA = THREE.MathUtils.degToRad(num('penumbra', 0.5));    // sun disc radius for soft shadows
const APERTURE = Math.max(0, num('dof', 0.012));                     // lens size in metres for depth of field
const DAMP_MS = 1000 / 60;

/** WebGL renderer in the engine's look: AgX tone mapping, soft shadows drawn only on request. */
export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(DPR);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = TONE === 'aces' ? THREE.ACESFilmicToneMapping : TONE === 'neutral' ? THREE.NeutralToneMapping : THREE.AgXToneMapping;
  renderer.toneMappingExposure = num('exp', TONE === 'aces' ? 0.62 : 0.7);
  renderer.shadowMap.autoUpdate = false;   // static world: draw shadows on request (markShadows), not every frame
  return renderer;
}

/** wait: draw nothing until start() is called (the app gets everything ready behind the loading bar first). */
export function createEngine({ renderer, scene, camera, lights, hooks = {}, wait = false }) {
  const { sun, nearSun, sunBase, nearBase, sunU, sunV, sunDir } = lights;
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();

  // ---------------------------------------------- post-processing chain
  const composer = new EffectComposer(renderer);
  // the atmosphere pass needs the scene's depth: both of the composer's buffers carry one
  for (const rt of [composer.renderTarget1, composer.renderTarget2]) rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height);
  // anti-aliasing of the scene's edges: the canvas's own multisampling does not reach the composer's buffers, so they carry it (the resolved depth still feeds the atmosphere pass)
  const MSAA = Math.max(0, Math.round(num('msaa', 4)));
  if (MSAA) for (const rt of [composer.renderTarget1, composer.renderTarget2]) rt.samples = MSAA;
  composer.addPass(new RenderPass(scene, camera));
  const atmos = new AtmospherePass(camera, sun, sunDir);
  composer.addPass(atmos);
  const air = new AirPass(scene, camera, atmos);   // fire, smoke and dust, hazed by their own distance (render/air.js)
  composer.addPass(air);
  const taa = TAA ? new TAAPass(camera, atmos) : null;
  if (taa) composer.addPass(taa);
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), num('bloom', 0.5), 0.55, num('thresh', 2.4));
  {   // the bloom spreads every bright pixel over its neighbours, so it must never be handed a broken or runaway one (still frames do not pass through the smoothing)
    const m = bloom.materialHighPassFilter, was = m.fragmentShader;
    m.fragmentShader = was.replace('void main() {', `${BROKEN_GLSL}\n void main() {`).replace('vec4 texel = texture2D( tDiffuse, vUv );',
      `vec4 texel = texture2D( tDiffuse, vUv ); texel = broken(texel.rgb) ? vec4(0.0, 0.0, 0.0, 1.0) : clamp(texel, 0.0, ${PEAK.toFixed(1)});`);
  }
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(new OverlayPass(camera, { list: () => engine.overlays, projection: () => (taa?.enabled ? taa.projUnjit : camera.projectionMatrix) }));   // marks over the finished picture
  const lens = makeLensPass();
  composer.addPass(lens);

  // ---------------------------------------------- state
  const engine = {
    renderer, scene, camera, composer, atmos, air, taa, bloom, lens, lights,
    overlays: [],           // sprites drawn over the finished picture, clear of haze and tone mapping (render/overlay.js)
    movers: [],             // objects that move: smoothed by TAA, kept out of the wide shadow map redraw
    single: false,          // set while one picture is taken from another place (ui/hitpicture.js): it must not be smoothed into the frames before and after it
    moving: false,          // set by the app while a gesture is held
    renders: 0, taaFrame: 0, nearKey: '',
    focusPoint: new THREE.Vector3(0, 1.5, -20),
    frameMs: 0,             // while something moves, draw no more often than this (0 = every screen refresh)
    frameTime: 0,           // the screen's own time for the frame being made (ms, the performance.now() clock): motion placed by it is even, where the time the code happened to run is not
    ambient: false,         // only slow ambient motion (dust) is going on: drawn at AMBIENT_MS intervals
  };
  let rafId = 0, still = 0, coastUntil = 0, lastT = 0, animating = false, ambTimer = 0;
  const AMBIENT_MS = 1000 / Math.max(2, num('ambientfps', 12));   // slow ambient motion (drifting dust) is drawn this often: the biggest battery saving when nothing else moves

  // ---------------------------------------------- refine the picture when still (accumulation)
  // Once the camera stops, ACC_N more frames are drawn and averaged, one per screen refresh. Each is
  // shifted by a fraction of a pixel (smooth edges), lit from a slightly different point on the sun's
  // disc (soft shadow edges) and seen through a different point of a small lens (depth of field).
  const acc = {
    a: new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }),
    b: new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }),
    blend: new THREE.ShaderMaterial({
      uniforms: { tNew: { value: null }, tAcc: { value: null }, w: { value: 1 } }, vertexShader: quadVS,
      fragmentShader: 'uniform sampler2D tNew, tAcc; uniform float w; varying vec2 vUv; void main(){ gl_FragColor = mix(texture2D(tAcc, vUv), texture2D(tNew, vUv), w); }',
      depthTest: false, depthWrite: false,
    }),
    show: new THREE.ShaderMaterial({
      uniforms: { t: { value: null } }, vertexShader: quadVS,
      fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }',
      depthTest: false, depthWrite: false,
    }),
    k: -1, jittered: false, sunMoved: false, lensFrom: new THREE.Vector3(),
  };
  acc.quad = new FullScreenQuad(acc.blend);

  function focusDistance() {
    const p = tmpA.copy(hooks.focusPoint || engine.focusPoint).applyMatrix4(camera.matrixWorldInverse);
    return Math.max(2, -p.z);
  }

  /** Redraw these shadow maps on the next frame (docs/engine.md, Shadows). */
  function markShadows(far, near) {
    if (far) sun.shadow.needsUpdate = true;
    if (near && nearSun) nearSun.shadow.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  }

  // Centre the sharp shadow map a little ahead of the camera, snapped to its own texel grid (so
  // shadow edges don't crawl as the camera moves), and redraw it once the camera has moved a few metres.
  function placeNearShadow(force) {
    if (!nearSun) return;
    const c = camera.getWorldDirection(tmpA).multiplyScalar(NEAR_R * 0.6).add(camera.position);
    const texel = (2 * NEAR_R) / nearSun.shadow.mapSize.x, step = texel * 64;
    const u = Math.round(c.dot(sunU) / step) * step, v = Math.round(c.dot(sunV) / step) * step, w = c.dot(sunDir);
    const key = u + ',' + v;
    if (!force && key === engine.nearKey) return;
    engine.nearKey = key;
    tmpB.copy(sunU).multiplyScalar(u).addScaledVector(sunV, v).addScaledVector(sunDir, w);   // snapped centre
    nearSun.target.position.copy(tmpB); nearSun.target.updateMatrixWorld();
    nearBase.copy(tmpB).addScaledVector(sunDir, 600);
    nearSun.position.copy(nearBase);
    markShadows(false, true);
  }

  function accRestore() {   // undo the sub-pixel shift and the moved sun; run before anything reads the camera or sun
    if (acc.jittered) { camera.updateProjectionMatrix(); acc.jittered = false; }
    if (acc.sunMoved) {
      sun.position.copy(sunBase);
      if (nearSun) nearSun.position.copy(nearBase);
      markShadows(true, true); acc.sunMoved = false;
    }
    composer.renderToScreen = true;
  }

  // Moving objects must not cast into the wide map while it is redrawn (three.js tests shadow
  // layers against the main camera, so layers can't keep them out), or their old shadow would
  // stay behind: turn castShadow off around the redraw; they appear in the near map, redrawn every frame.
  function withMoversUncast(fn) {
    const saved = [];
    for (const o of engine.movers) o.traverse((c) => { if (c.isMesh && c.castShadow) { saved.push(c); c.castShadow = false; } });
    fn();
    for (const c of saved) c.castShadow = true;
  }

  /** Draw one frame now (the plain frame while things move). Restarts refinement. */
  const PERF = Q.has('perf') && typeof document !== 'undefined';   // ?perf=1: a small readout of what the game costs the phone
  const perfBox = PERF ? Object.assign(document.body.appendChild(document.createElement('pre')), { id: 'perf' }) : null;
  if (perfBox) Object.assign(perfBox.style, { position: 'fixed', left: '4px', bottom: '4px', zIndex: 99, margin: 0, padding: '3px 5px', font: '10px/1.3 monospace', color: '#cfe',
    background: 'rgba(0,0,0,.6)', pointerEvents: 'none', whiteSpace: 'pre' });
  if (PERF) renderer.info.autoReset = false;   // count the whole frame's passes, not only the last
  let perfN = 0, perfMs = 0, perfWorst = 0, perfLong = 0, perfT = performance.now();
  try { if (PERF && typeof PerformanceObserver !== 'undefined') new PerformanceObserver((l) => { perfLong += l.getEntries().length; }).observe(
    { entryTypes: ['longtask'] }); } catch { /* not every browser has it */ }
  function renderWorld() {
    if (!PERF) return renderWorldInner();
    renderer.info.reset(); const t0 = performance.now(); renderWorldInner(); const d = performance.now() - t0; perfN++; perfMs += d; perfWorst = Math.max(perfWorst, d);
    const now = performance.now();
    if (now - perfT >= 1000) {
      const i = renderer.info, mem = performance.memory ? ` · heap ${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)} MB` : '';
      perfBox.textContent = `draws ${(perfN * 1000 / (now - perfT)).toFixed(1)}/s · JS ${(perfMs / perfN).toFixed(1)} ms avg, ${perfWorst.toFixed(
        0)} worst\ncalls ${i.render.calls} · tris ${(i.render.triangles / 1000).toFixed(0)}k · tex ${i.memory.textures} · geo ${i.memory.geometries}${mem} · long tasks ${perfLong}`;
      perfN = 0; perfMs = 0; perfWorst = 0; perfT = now;
    }
  }
  function renderWorldInner() {
    accRestore();
    camera.updateMatrixWorld();
    if (!engine.single) placeNearShadow(false);   // the sharp shadows stay round the player
    hooks.beforeRender?.(); air.scan();
    atmos.material.uniforms.uFrame.value = 0; atmos.material.uniforms.uAO.value = 0;   // moving frames skip the ambient occlusion
    if (taa && engine.single) taa.enabled = false;
    else if (taa) {   // moving: shift this frame by a fraction of a pixel, for the smoothing pass
      taa.enabled = true;
      taa.projUnjit.copy(camera.projectionMatrix);
      const k = (engine.taaFrame++ % 8) + 1, e = camera.projectionMatrix.elements;
      e[8] += (2 * (halton(k, 2) - 0.5)) / acc.a.width;
      e[9] += (2 * (halton(k, 3) - 0.5)) / acc.a.height;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      acc.jittered = true;
    }
    if (animating && engine.movers.length && sun.shadow.needsUpdate) withMoversUncast(() => composer.render());
    else composer.render();
    engine.renders++;
    acc.k = ACC_N > 0 ? 0 : -1;               // this view can now be refined
    window.__settled = ACC_N === 0;
  }

  function accFrame() {
    const k = acc.k, last = k === ACC_N - 1;
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    if (k > 0) {   // frame 0 is the plain frame already on screen, so refining starts without a jump
      const e = camera.projectionMatrix.elements;
      e[8] += (2 * (halton(k, 2) - 0.5)) / acc.a.width;
      e[9] += (2 * (halton(k, 3) - 0.5)) / acc.a.height;
    }
    let lensMoved = false;
    if (APERTURE > 0 && k > 0) {
      // a point on the lens (golden-angle spiral fills the disc evenly), and a shear that keeps the
      // focus plane where it was: everything nearer or farther blurs, more the further from it
      const f = focusDistance(), a = k * 2.399963, r = 0.5 * APERTURE * Math.sqrt((k + 0.5) / ACC_N);
      const dx = Math.cos(a) * r, dy = Math.sin(a) * r, me = camera.matrixWorld.elements, e = camera.projectionMatrix.elements;
      acc.lensFrom.copy(camera.position);
      camera.position.x += me[0] * dx + me[4] * dy; camera.position.y += me[1] * dx + me[5] * dy; camera.position.z += me[2] * dx + me[6] * dy;
      camera.updateMatrixWorld();
      e[8] -= e[0] * dx / f; e[9] -= e[5] * dy / f;
      lensMoved = true;
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    acc.jittered = true;
    // the last frame goes back to the sun's centre, so the shadow map is right for the next move
    if (PENUMBRA > 0 && k > 0 && !last) {
      const a = halton(k, 5) * Math.PI * 2, r = Math.sqrt(halton(k, 7)) * Math.tan(PENUMBRA);
      const D = sunBase.distanceTo(sun.target.position), ox = Math.cos(a) * r, oy = Math.sin(a) * r;
      sun.position.copy(sunBase).addScaledVector(sunU, ox * D).addScaledVector(sunV, oy * D);
      if (nearSun) nearSun.position.copy(nearBase).addScaledVector(sunU, ox * 600).addScaledVector(sunV, oy * 600);
      markShadows(true, true); acc.sunMoved = true;
    } else if (acc.sunMoved) {
      sun.position.copy(sunBase);
      if (nearSun) nearSun.position.copy(nearBase);
      markShadows(true, true); acc.sunMoved = false;
    }
    hooks.beforeRender?.(); air.scan();
    if (taa) taa.enabled = false;   // refining averages frames itself
    atmos.material.uniforms.uAO.value = k > 0 ? 1 : 0;
    atmos.material.uniforms.uFrame.value = k;   // light-shaft samples move each frame, so averaging smooths them
    composer.renderToScreen = false;
    composer.render();
    if (lensMoved) { camera.position.copy(acc.lensFrom); camera.updateMatrixWorld(); }
    const dst = k % 2 ? acc.b : acc.a, prev = k % 2 ? acc.a : acc.b;
    const u = acc.blend.uniforms;
    u.tNew.value = composer.readBuffer.texture; u.tAcc.value = prev.texture; u.w.value = 1 / (k + 1);
    acc.quad.material = acc.blend; renderer.setRenderTarget(dst); acc.quad.render(renderer);
    acc.show.uniforms.t.value = dst.texture;
    acc.quad.material = acc.show; renderer.setRenderTarget(null); acc.quad.render(renderer);
    engine.renders++;
    if (++acc.k >= ACC_N) { acc.k = -1; accRestore(); window.__settled = true; }
  }

  // ---------------------------------------------- ?stats: how long moving frames take, to compare devices
  const stats = Q.has('stats') && typeof document !== 'undefined' ? Object.assign(document.body.appendChild(document.createElement('div')), { id: 'stats' }) : null;
  const frameMs = [];
  let statsShownAt = 0;
  function noteFrame(dt, now) {
    if (!stats) return;
    frameMs.push(dt); if (frameMs.length > 60) frameMs.shift();
    if (now - statsShownAt < 400) return;
    statsShownAt = now;
    const sorted = [...frameMs].sort((x, y) => x - y), med = sorted[sorted.length >> 1];
    const W = renderer.domElement.width, H = renderer.domElement.height;
    stats.textContent = `${med.toFixed(0)} ms/frame (${(1000 / med).toFixed(0)} fps) · worst ${sorted[sorted.length - 1].toFixed(0)} ms · ${W}×${H} px`;
  }

  // ---------------------------------------------- quality governor: a phone that cannot hold the pace draws fewer pixels (less heat, less battery)
  const GOV = !Q.has('dpr') && !Q.has('nogov');
  let lastDue = 0, govN = 0, govSum = 0, govScale = 1, lastW = 0, lastH = 0;
  function govern(ms) {
    if (!GOV || ms > 120) { govN = govSum = 0; return; }   /* a stall (tab switch, shader build) says nothing about steady cost */
    govSum += ms; govN++;
    if (govN < 48) return;
    const avg = govSum / govN; govN = govSum = 0;
    if (avg > Math.max(22, engine.frameMs * 1.3) && govScale > 0.55 && lastW) {
      govScale = Math.max(0.55, govScale - 0.15);
      renderer.setPixelRatio(DPR * govScale);
      engine.resize(lastW, lastH);
    }
  }

  // ---------------------------------------------- the loop: draw only when needed
  // Nothing draws on a timer. kick() queues one requestAnimationFrame(tick) and does nothing if one
  // is already queued. Never queue a second requestAnimationFrame directly: every frame would draw twice.
  // main-thread load: the share of each second spent in our own frame work (the GPU runs apart from it and cannot be read from a page)
  let ldStart = 0, ldBusy = 0, ldFrames = 0;
  function noteLoad(t0) {
    if (!engine.onLoad) return;
    const now = performance.now();
    if (!ldStart) ldStart = t0;
    ldBusy += now - t0; ldFrames++;
    if (!rafId && !ambTimer) { engine.onLoad(null); ldStart = ldBusy = ldFrames = 0; return; }   // asleep: nothing is running
    if (now - ldStart >= 1000) { engine.onLoad({ pct: Math.min(100, 100 * ldBusy / (now - ldStart)), fps: 1000 * ldFrames / (now - ldStart) }); ldStart = now; ldBusy = ldFrames = 0; }
  }
  function tick(ts) {
    rafId = 0;
    if (engine.frameMs && animating && ts - lastDue < engine.frameMs - 4) { kick(); return; }   // too soon for the pace asked for (4 ms of slack: refresh times are not exact)
    lastDue = engine.frameTime = ts;
    const t0 = performance.now(); tickBody(); noteLoad(t0);
  }
  function tickBody() {
    const now = performance.now();
    // ease by elapsed time, not per frame, so motion keeps an even pace when frames take longer
    const rawMs = lastT ? now - lastT : 0;
    const dtMs = rawMs ? Math.min(100, Math.max(1, rawMs)) : DAMP_MS;
    lastT = now;
    animating = hooks.update ? !!hooks.update(dtMs, dtMs / DAMP_MS) : false;
    if (animating || engine.pending) { engine.pending = false; still = 0; renderWorld(); if (rawMs) { noteFrame(rawMs, now); if (animating) govern(rawMs); } }
    else if (engine.ambient) { still = 0; renderWorld(); }   /* only ambient motion: one slow frame, then sleep until the next */
    else still++;
    // keep going while something moves or a gesture is active; the 4 s cap on hold() is a backstop so
    // nothing can leave the page redrawing after the gesture has ended
    if (engine.moving || animating || (still < 4 && performance.now() < coastUntil)) { kick(); return; }
    if (engine.ambient && !suspended) {
      if (!ambTimer) ambTimer = setTimeout(() => { ambTimer = 0; kick(); }, AMBIENT_MS);
      return;
    }   /* a timer, not a frame callback: nothing wakes the CPU in between */
    lastT = 0;
    if (acc.k >= 0) { accFrame(); if (acc.k >= 0) kick(); }   // settled: refine, one frame per refresh
  }
  let suspended = false, waiting = wait;
  const kick = () => { if (!rafId && !suspended && !waiting) rafId = requestAnimationFrame(tick); };

  Object.assign(engine, {
    kick, markShadows, placeNearShadow, accRestore, renderWorld,
    /** Ask for a fresh frame on the next tick (the camera or a scene object changed). */
    invalidate() { engine.pending = true; kick(); },
    /** Keep drawing for up to ms after a gesture ends, so easing can finish (capped at 4 s). */
    hold(ms) { coastUntil = performance.now() + Math.min(4000, ms); kick(); },
    /** Draw one plain frame and one refining frame now, so the shaders of both are built. */
    prime() { renderWorld(); if (acc.k >= 0) { accFrame(); if (acc.k >= 0) accFrame(); } },
    /** Begin drawing (after createEngine({ wait: true })). */
    start() { waiting = false; engine.invalidate(); },
    /** Set the size and draw; refinement then starts. */
    resize(W, H) {
      lastW = W; lastH = H;
      renderer.setSize(W, H);
      hooks.layoutCamera?.(W, H);
      camera.updateProjectionMatrix();
      composer.setSize(W, H);
      lens.uniforms.uAspect.value = W / H;
      const db = renderer.getDrawingBufferSize(new THREE.Vector2());
      acc.a.setSize(db.x, db.y); acc.b.setSize(db.x, db.y);
      placeNearShadow(true); if (waiting) return;
      renderWorld();
      kick();   // start refining
    },
    /** The page is in the background: stop drawing and give the phone its graphics memory back (the screen-sized buffers and the shadow maps), so it is less likely to take the whole context away. */
    suspend() {
      if (suspended) return; suspended = true;
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } if (ambTimer) { clearTimeout(ambTimer); ambTimer = 0; } lastT = 0;
      try {
        renderer.setSize(1, 1, false); composer.setSize(1, 1); acc.a.setSize(1, 1); acc.b.setSize(1, 1);
        for (const l of [sun, nearSun]) if (l?.shadow?.map) { l.shadow.map.dispose(); l.shadow.map = null; }
        renderer.renderLists.dispose(); renderer.info.reset();
      } catch { /* freeing memory is only a courtesy */ }
    },
    /** Back in the foreground: rebuild the buffers at the real size and draw at once. */
    resume() {
      if (!suspended) return; suspended = false;
      engine.resize(innerWidth, innerHeight); markShadows(true, true); engine.pending = true; kick();
    },
    get suspended() { return suspended; },
    /** Fixed-step advance for tests: n steps of dtMs each, drawing after each. No wall-clock waits. */
    step(n = 1, dtMs = DAMP_MS) {
      for (let i = 0; i < n; i++) {
        animating = hooks.update ? !!hooks.update(dtMs, dtMs / DAMP_MS) : false;
        renderWorld();
      }
      if (animating) kick();
      else if (acc.k >= 0) kick();
    },
    setMovers(list, tuple) {
      engine.movers = list;
      if (taa) taa.setMover(list[0] || null, tuple?.centre || new THREE.Vector3(), tuple?.half || new THREE.Vector3());
      markShadows(true, true);
    },
    isLooping: () => !!rafId,
    isRefining: () => acc.k >= 0,
    debug: () => ({ renders: engine.renders, looping: !!rafId, refining: acc.k >= 0, settled: window.__settled === true, animating }),
    dispose() {
      for (const p of composer.passes) if (p.dispose) p.dispose();
      composer.dispose();
      acc.a.dispose(); acc.b.dispose(); acc.blend.dispose(); acc.show.dispose(); acc.quad.dispose();
    },
  });
  return engine;
}
