// Things that hang in the air: fire, smoke, dust, sparks, glows, tracers. The haze pass works from the depth of the solid world, so anything it
// can see through would be hazed as far off as whatever lies BEHIND it (a flame dull against a hill and bright against the sky above it). So the
// solid world is drawn and hazed first, and these are drawn after it, each hazed by its own distance with the same formula (HAZE_GLSL), and
// hidden behind solid things by comparing with the world's depth. Sprites also fade out softly where they meet a surface.
//
// Every Sprite and Points in the scene is taken in by itself (scan); a mesh joins with `material.userData.air = true`. Decals and rings that lie on
// a surface stay in the world: they are as far off as the surface, so the haze pass already has them right.
// `material.userData.airDeep = metres`: a glow that also shows on solid things up to that far in front of it, fading over the last half.
import * as THREE from 'three';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { OVERLAY_LAYER } from './overlay.js';

export const AIR_LAYER = 2;

/** Haze between the eye and a point: how much of the point still shows (hazeT), and the colour of the air in between (hazeAir). */
export const HAZE_GLSL = /* glsl */`
  uniform vec3 uCamPos, uSunDir, uSunCol, uDust, uFar;
  uniform float uDens, uHaze, uHazeH, uScatter;
  float hazeT(vec3 wp, float d){
    float de = min(d, 1200.0) + max(0.0, d - 1200.0) * 0.45;   // beyond 1200 m the haze counts for less than half, so the far hills and targets stay clearer
    float yc = max(uCamPos.y, -2.0), yp = max(wp.y, -2.0), dy = yp - yc;
    float ec = exp(-yc / uHazeH), ep = exp(-yp / uHazeH);
    return exp(-uDens * de) * exp(-uHaze * de * (abs(dy) > 0.01 ? uHazeH * (ec - ep) / dy : ec));   // overall haze, times dust that thins with height
  }
  vec3 hazeAir(vec3 rd, float d, float lit){
    float mu = max(dot(rd, uSunDir), 0.0);
    return mix(uDust, uFar, smoothstep(150.0, 1500.0, d)) * mix(0.75, 1.0, lit) + uSunCol * uScatter * (0.35 + 1.4 * pow(mu, 6.0)) * lit;
  }`;
/** Whether a colour holds a value that is not a number or has overflowed. The bits are looked at, because phone compilers may assume such values
 *  never happen and drop isnan(). One such pixel would spread through the smoothing and the bloom into a white square or a black screen. */
export const BROKEN_GLSL = /* glsl */`
  bool broken(vec3 c){ uvec3 b = floatBitsToUint(c) & uvec3(0x7f800000u); return b.x == 0x7f800000u || b.y == 0x7f800000u || b.z == 0x7f800000u; }`;
const SHARED = ['uCamPos', 'uSunDir', 'uSunCol', 'uDust', 'uFar', 'uDens', 'uHaze', 'uHazeH', 'uScatter', 'uCamWorld'];

export class AirPass extends Pass {
  constructor(scene, camera, atmos) {
    super(); this.scene = scene; this.camera = camera; this.atmos = atmos; this.needsSwap = false; this.items = new Map(); this.done = new WeakSet();
    this.own = { uAirDepth: { value: null }, uAirSize: { value: new THREE.Vector2(1, 1) }, uAirNF: { value: new THREE.Vector2(0.3, 30000) } };
  }

  /** Take in whatever has been added to the scene since the last frame. Call before the world is drawn. */
  scan() {
    this.any = false;
    this.scene.traverse((o) => {
      if (o.isLight) { o.layers.enable(AIR_LAYER); return; }   // the same lights in both drawings, or every lit material is set up afresh twice a frame
      const m = o.material; if (!m || o.layers.mask === 1 << OVERLAY_LAYER) return;
      if (!(o.isSprite || o.isPoints || m.userData?.air)) return;
      if (!this.done.has(m)) this.#patch(m, o.isSprite); if (o.layers.mask !== 1 << AIR_LAYER) o.layers.set(AIR_LAYER);
      if (o.visible) this.any = true;
    });
  }

  #patch(m, soft) {
    this.done.add(m); const before = m.onBeforeCompile, key = m.customProgramCacheKey(), test = m.depthTest, add = m.blending === THREE.AdditiveBlending, deep = m.userData?.airDeep ?? 0, pass = this;
    m.depthTest = false; m.depthWrite = false; m.transparent = true;   // the world's depth is compared in the shader
    m.onBeforeCompile = function (s, r) {
      before.call(this, s, r); for (const k of SHARED) s.uniforms[k] = pass.atmos.material.uniforms[k]; Object.assign(s.uniforms, pass.own);
      s.vertexShader = 'varying vec3 vAir;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n  vAir = mvPosition.xyz;');
      s.fragmentShader = 'varying vec3 vAir; uniform sampler2D uAirDepth; uniform vec2 uAirSize, uAirNF; uniform mat4 uCamWorld;\n' + HAZE_GLSL + '\n' + s.fragmentShader.replace('#include <fog_fragment>', /* glsl */`{
        ${test ? `float zb = texture2D(uAirDepth, gl_FragCoord.xy / uAirSize).x;
        float solid = zb >= 1.0 ? 1e6 : uAirNF.x * uAirNF.y / (uAirNF.y - zb * (uAirNF.y - uAirNF.x)), gap = solid + vAir.z;   // how far in front of the solid world this is
        gl_FragColor.a *= ${deep ? `smoothstep(${(-deep).toFixed(1)}, ${(-deep * 0.5).toFixed(1)}, gap)` : soft ? 'smoothstep(-0.05, clamp(-vAir.z * 0.004, 0.12, 0.8), gap)' : 'step(-0.02 + vAir.z * 0.0004, gap)'};` : ''}
        vec3 wp = (uCamWorld * vec4(vAir, 1.0)).xyz, rd = wp - uCamPos; float d = max(length(rd), 0.001), T = hazeT(wp, d);
        gl_FragColor.rgb = ${add ? 'gl_FragColor.rgb * T' : 'mix(hazeAir(rd / d, d, 1.0), gl_FragColor.rgb, T)'};   // a glow is dimmed by the air; smoke fades into its colour
      }`);
    };
    const id = `air|${key}|${soft ? 1 : 0}${test ? 1 : 0}${add ? 1 : 0}${deep}`; m.customProgramCacheKey = () => id; m.needsUpdate = true;
  }

  render(renderer, writeBuffer, readBuffer) {
    if (!this.any) return;
    const { scene, camera, own } = this, mask = camera.layers.mask, bg = scene.background, clear = renderer.autoClear, auto = scene.matrixWorldAutoUpdate;
    own.uAirDepth.value = this.atmos.depth; own.uAirSize.value.set(readBuffer.width, readBuffer.height); own.uAirNF.value.set(camera.near, camera.far);
    camera.layers.set(AIR_LAYER); scene.background = null; renderer.autoClear = false; scene.matrixWorldAutoUpdate = false;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer); renderer.render(scene, camera);
    camera.layers.mask = mask; scene.background = bg; renderer.autoClear = clear; scene.matrixWorldAutoUpdate = auto;
  }
}
