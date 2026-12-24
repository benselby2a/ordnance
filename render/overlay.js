// Marks drawn over the finished picture (the skull over a knocked-out vehicle): after the haze, the bloom and the tone mapping, so distance and
// weather never wash them out, and with no depth test, so nothing hides them. The picture is already in display colours here, so a mark's texture
// is used as it is (NoColorSpace). The sprites sit on OVERLAY_LAYER, which the world's own camera does not draw.
import * as THREE from 'three';
import { Pass } from 'three/addons/postprocessing/Pass.js';

export const OVERLAY_LAYER = 1;

export class OverlayPass extends Pass {
  /** @param {THREE.Camera} camera  @param {{list:()=>THREE.Object3D[], projection:()=>THREE.Matrix4}} o  projection: the camera's without the smoothing pass's sub-pixel shift, so marks do not shiver */
  constructor(camera, { list, projection }) {
    super();
    this.camera = camera;
    this.list = list;
    this.projection = projection;
    this.needsSwap = false;
    this.eye = new THREE.Camera();
    this.eye.matrixAutoUpdate = false;
    this.eye.matrixWorldAutoUpdate = false;
    this.eye.layers.set(OVERLAY_LAYER);
  }

  render(renderer, writeBuffer, readBuffer) {
    const marks = this.list().filter((o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }); if (!marks.length) return;
    const e = this.eye; e.isPerspectiveCamera = true; e.near = this.camera.near; e.far = this.camera.far;
    e.matrixWorld.copy(this.camera.matrixWorld);
    e.matrixWorldInverse.copy(e.matrixWorld).invert();
    e.projectionMatrix.copy(this.projection());
    e.projectionMatrixInverse.copy(e.projectionMatrix).invert();
    const was = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    for (const o of marks) renderer.render(o, e);
    renderer.autoClear = was;
  }
}
