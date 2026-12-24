// Page lifecycle and the camera photo: the photo button, and recovery when the phone takes the graphics memory back
// or leaves the canvas black. Moved out of app.js; it only needs the engine and the scene objects.
export function createLifecycle({ renderer, engine, cams }) {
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
          for (let j = 0; j < 9; j++) {
            gl.readPixels((W * (1 + (j % 3) * 2) / 6) | 0, (H * (1 + ((j / 3) | 0) * 2) / 6) | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px.subarray(4 * j, 4 * j + 4));
            lit += px[4 * j] + px[4 * j + 1] + px[4 * j + 2];
          }
          if (lit === 0) location.reload();   // nine points all pure black: the sky alone is never that
        } catch { /* a read that fails proves nothing */ }
      }, 250);
    };
    document.addEventListener('visibilitychange', wake); addEventListener('pageshow', wake);
  }
}
