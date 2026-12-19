import * as THREE from 'three';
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
    try {
      renderer.compile(scene, camera);
      rt ??= new THREE.WebGLRenderTarget(1, 1);
      const prev = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(prev);
    } catch { /* the warm-up is only an optimisation */ }
    for (const o of hid) o.visible = false;
    for (const [o, f] of cull) o.frustumCulled = f;
    engine.invalidate();
  }
  setTimeout(warmShaders, 600); setTimeout(warmShaders, 3000);   // once the page is up, and again once the first targets' parts are built
  warmNow = warmShaders;
  // a photo of what the camera sees (no controls), shared where the phone allows it, else saved as a file
  function takePhoto() {
    try {
      engine.renderWorld();
      renderer.domElement.toBlob(async (blob) => {   // taken in the same task as the draw, while the picture is still in the buffer
        if (!blob) { say('Could not take the photo.'); return; }
        const file = new File([blob], 'ordnance-' + Date.now() + '.png', { type: 'image/png' });
        try {
          if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Ordnance' }); return; }
        } catch (err) { if (err && err.name === 'AbortError') return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.style.display = 'none'; document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 2000); say('Photo saved.');
      }, 'image/png');
    } catch { say('Could not take the photo.'); }
  }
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
  return { takePhoto, warmShaders };
}
