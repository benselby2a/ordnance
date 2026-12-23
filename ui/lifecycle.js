import * as THREE from 'three';
import { AIR_LAYER } from '../render/air.js';
// Page lifecycle and the camera photo: shader warm-up, the photo button, and recovery when the phone takes the graphics memory back
// or leaves the canvas black. Moved out of app.js; it only needs the engine and the scene objects.
export let warmNow = () => {};   // draw everything hidden once, so nothing is uploaded or compiled at the moment of impact
export function createLifecycle({ scene, renderer, camera, engine, cams, say }) {
  // Everything that is hidden now (the explosion, debris, fire, marks, effect sprites) is drawn once into a 1 x 1 target: that compiles the shaders AND uploads
  // the textures and geometry, which a compile alone does not. Otherwise the first draw of each, a moment before the shell lands, stalls the frame.
  let rt = null;
  function warmShaders() {
    const hid = [], cull = [];
    scene.traverse((o) => { if (!o.visible && !o.isLight) hid.push(o); if (o.isMesh || o.isSprite || o.isPoints || o.isLine) { cull.push([o, o.frustumCulled]); o.frustumCulled = false; } });
    for (const o of hid) o.visible = true;
    const mask = camera.layers.mask; engine.air.scan(); camera.layers.enable(AIR_LAYER);   // the fire and smoke too
    try {
      renderer.compile(scene, camera);
      rt ??= new THREE.WebGLRenderTarget(1, 1);
      const prev = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(prev);
    } catch { /* the warm-up is only an optimisation */ }
    camera.layers.mask = mask; for (const o of hid) o.visible = false;
    for (const [o, f] of cull) o.frustumCulled = f;
    engine.invalidate();
  }
  setTimeout(warmShaders, 0);   // once, as the page finishes loading and before the intro flight starts, so no frame is lost to it later
  warmNow = warmShaders;
  // the phone can take the graphics memory back while the app is in the background: reload at once (the dark loading page shows, not a white one)
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
  // coming back to the app: iOS can leave the canvas black without telling us. Redraw everything, and if the frame
  // is still blank (or the context is gone) reload, which shows the dark loading page and rebuilds the graphics.
  {
    const sleep = () => { if (document.visibilityState === 'hidden') engine.suspend(); };   // in the background: free the buffers and stop drawing
    document.addEventListener('visibilitychange', sleep); addEventListener('pagehide', () => engine.suspend());
    const wake = () => {
      if (document.visibilityState === 'hidden') return;
      const gl = renderer.getContext();
      if (gl.isContextLost()) { location.reload(); return; }
      engine.resume(); engine.resize(innerWidth, innerHeight); cams.redraw(); engine.invalidate();
      setTimeout(() => {
        try {
          engine.renderWorld();
          const px = new Uint8Array(4 * 9), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight; let lit = 0;
          for (let j = 0; j < 9; j++) { gl.readPixels((W * (1 + (j % 3) * 2) / 6) | 0, (H * (1 + ((j / 3) | 0) * 2) / 6) | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px.subarray(4 * j, 4 * j + 4)); lit += px[4 * j] + px[4 * j + 1] + px[4 * j + 2]; }
          if (lit === 0) location.reload();   // nine points all pure black: the sky alone is never that
        } catch { /* a read that fails proves nothing */ }
      }, 250);
    };
    document.addEventListener('visibilitychange', wake); addEventListener('pageshow', wake);
  }
  return { warmShaders };
}
