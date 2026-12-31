// Post-processing passes: the atmosphere pass (haze, dust, light shafts) and TAA.
// Extracted from canyon/scene.js (task 1.L1c / 1.L1d). The TAA mover box is now
// configurable (setMover) instead of hard-coded to the canyon's ship.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Q, num, smooth } from './params.js';
import { getNoise } from './noise.js';
import { HAZE_GLSL, BROKEN_GLSL } from './air.js';
import { CLOUD, CLOUD_GLSL } from './materials.js';

// ---------------------------------------------------------------- atmosphere (post-processing)
// Works from each pixel's depth: haze thickens with distance and turns from warm dust to a pale
// blue-grey far away; extra dust pools low down (thinning with height); and light shafts: the
// first SHAFT_LEN metres of every view ray are checked against the sun's shadow map, so the dust
// glows where sunlight crosses it and stays dark in shadow.
export const SHAFT_STEPS = 8, SHAFT_LEN = 700;
export const NEAR_R = Math.max(0, num('nearshadow', 40));   // half-size of the sharp shadow map around the camera, metres
const FLARE = num('flare', 0.15);
const AO_STRENGTH = num('ao', 0.3), AO_RADIUS = num('aor', 0.6);   // ambient occlusion in the still refinement frames (0 = off)
export const PEAK = 12;   // the brightest a pixel may be when it reaches the smoothing and the bloom
const GLINT = Math.max(1, num('glint', 4));   // the most light a lone pixel may hold
export class AtmospherePass extends Pass {
  constructor(camera, sun, sunDir) {
    super();
    this.camera = camera; this.sun = sun;
    const lin = (hex) => new THREE.Color().setStyle(hex, THREE.SRGBColorSpace);
    this.material = new THREE.ShaderMaterial({
      defines: { STEPS: SHAFT_STEPS },
      uniforms: {
        tDiffuse: { value: null }, tDepth: { value: null }, tShadow: { value: null },
        uProjInv: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uShadowMat: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() }, uSunDir: { value: sunDir.clone() },
        uSunCol: { value: sun.color.clone().multiplyScalar(sun.intensity) },
        uDust: { value: lin(Q.get('fog') ?? '#c9a98d') }, uFar: { value: lin('#b4bfca') },
        uDens: { value: num('fogd', 0.00015) }, uHaze: { value: num('haze', 0.0005) }, uHazeH: { value: 30 },
        uScatter: { value: num('shafts', 0.09) }, uFrame: { value: 0 }, uHasShadow: { value: 0 },
        uProj: { value: new THREE.Matrix4() }, uAO: { value: 0 }, uAOStr: { value: AO_STRENGTH }, uAORad: { value: AO_RADIUS },
        uSunUV: { value: new THREE.Vector2() }, uFlare: { value: 0 }, uAspect: { value: 1 },
        uNoise: { value: getNoise() }, uCloudCover: CLOUD.cover, uCloudOff: CLOUD.off, uSunW: CLOUD.sun,
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */`
        #include <packing>
        uniform sampler2D tDiffuse, tDepth, tShadow;
        uniform mat4 uProjInv, uCamWorld, uShadowMat, uProj;
        uniform float uAO, uAOStr, uAORad;
        uniform float uFrame, uHasShadow, uFlare, uAspect;
        ${HAZE_GLSL}
        ${BROKEN_GLSL}
        uniform vec2 uSunUV;
        varying vec2 vUv;
        ${CLOUD_GLSL}
        float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        float litAt(vec3 p){
          vec4 sc = uShadowMat * vec4(p, 1.0);
          vec3 c = sc.xyz / sc.w;
          if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
          return step(c.z - 0.0015, unpackRGBAToDepth(texture2D(tShadow, c.xy)));
        }
        // lens flare: faint coloured reflections of the sun inside the lens, strung along the line
        // from the sun through the middle of the frame. Only while the camera itself is in sunlight
        // (checked in the shadow map at the lens) and the sun isn't behind cloud.
        vec3 flare(){
          float vis = 0.0;
          for (int i = 0; i < 5; i++) {
            vec2 o = 0.6 * vec2(float(i % 3) - 1.0, float(i / 3) - 0.5);
            vis += litAt(uCamPos + uSunDir * 2.0 + vec3(o.x, 0.0, o.y));
          }
          vis = vis / 5.0 * (1.0 - 0.9 * cloudAt(uCamPos.xz + uSunDir.xz * ((CLOUD_H - uCamPos.y) / max(uSunDir.y, 0.05))));
          if (vis <= 0.0) return vec3(0.0);
          vec2 asp = vec2(uAspect, 1.0), v = (vec2(0.5) - uSunUV);
          vec3 acc = vec3(0.0);
          // (position along the line, radius, colour)
          const vec3 G0 = vec3(0.55, 0.035, 0.0), G1 = vec3(1.25, 0.06, 0.0), G2 = vec3(1.55, 0.022, 0.0), G3 = vec3(2.1, 0.11, 0.0), G4 = vec3(-0.35, 0.05, 0.0);
          vec3 g[5]; g[0] = G0; g[1] = G1; g[2] = G2; g[3] = G3; g[4] = G4;
          vec3 c[5]; c[0] = vec3(1.0, 0.7, 0.35); c[1] = vec3(0.45, 1.0, 0.6); c[2] = vec3(1.0, 0.5, 0.8); c[3] = vec3(0.4, 0.6, 1.0); c[4] = vec3(1.0, 0.85, 0.6);
          for (int i = 0; i < 5; i++) {
            vec2 p = uSunUV + v * g[i].x;
            float d = length((vUv - p) * asp) / g[i].y;
            float disc = smoothstep(1.0, 0.75, d) * (0.35 + 0.65 * smoothstep(0.55, 1.0, d));   // brighter rim
            acc += c[i] * disc;
          }
          // a wide soft halo ring around the middle of the frame
          float rr = length((vUv - uSunUV - v * 2.0) * asp);
          acc += vec3(0.9, 0.75, 1.0) * 0.25 * smoothstep(0.06, 0.0, abs(rr - 0.42));
          return acc * vis * uFlare;
        }
        vec3 viewPosAt(vec2 uv, float z){ vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
        // screen-space ambient occlusion: a handful of points in the hemisphere above the surface, a fresh set each
        // refinement frame (the frames are averaged, so the few samples add up to a smooth result)
        float aoAt(vec3 vp, float frame){
          vec3 n = normalize(cross(dFdx(vp), dFdy(vp)));
          if (dot(n, vp) > 0.0) n = -n;
          float rad = uAORad, occ = 0.0, j = ign(gl_FragCoord.xy + frame * 17.0);
          for (int i = 0; i < 10; i++) {
            float fi = float(i), a = 6.2831853 * fract(j + fi * 0.618034), b = fract(j * 7.0 + fi * 0.381966);
            vec3 d = vec3(cos(a) * sqrt(1.0 - b * b), sin(a) * sqrt(1.0 - b * b), b);   // up the hemisphere (z), random round it
            vec3 t = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0)));
            vec3 sp = vp + (t * d.x + cross(n, t) * d.y + n * d.z) * rad * (0.25 + 0.75 * fract(fi * 0.7548 + j));
            vec4 pc = uProj * vec4(sp, 1.0); vec2 uv = pc.xy / pc.w * 0.5 + 0.5;
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
            float zs = texture2D(tDepth, uv).x; if (zs >= 1.0) continue;
            vec3 vs = viewPosAt(uv, zs);
            float near = step(sp.z + 0.02, vs.z);                                   // the scene is in front of the sample point
            occ += near * smoothstep(0.0, 1.0, rad / max(abs(vp.z - vs.z), 0.001));  // ignore things far in front (a different surface)
          }
          return 1.0 - occ / 10.0;
        }
        // A glint far off can fill one pixel with thousands of times the light round it, on one frame and not the next, and the bloom would
        // spread that into a flickering white square. A lone bright pixel is held to what its neighbours show; a broken value takes a neighbour's colour.
        float peak(vec3 c){ return max(c.r, max(c.g, c.b)); }
        vec4 calm(vec4 c){
          bool bad = broken(c.rgb); float m = peak(c.rgb); if (!bad && m < ${GLINT.toFixed(1)}) return c;
          vec2 t = 2.0 / vec2(textureSize(tDiffuse, 0)); float n = ${GLINT.toFixed(1)}; vec3 other = vec3(0.0);
          for (int i = 0; i < 4; i++) {
            vec2 o = i < 2 ? vec2(float(i * 2 - 1), 0.0) : vec2(0.0, float(i * 2 - 5)); vec3 q = texture2D(tDiffuse, vUv + o * t).rgb;
            if (broken(q)) continue;
            n = max(n, peak(q)); other = q;
          }
          if (bad) return vec4(other, 1.0);
          return vec4(c.rgb * min(1.0, n / m), c.a);
        }
        void main(){
          vec4 col = calm(texture2D(tDiffuse, vUv));
          float z = texture2D(tDepth, vUv).x;
          vec3 fl = uFlare > 0.0 ? flare() : vec3(0.0);
          if (z >= 1.0) { gl_FragColor = vec4(col.rgb + fl, col.a); return; }   // sky and clouds
          vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); v /= v.w;
          if (uAO > 0.5 && uAOStr > 0.0 && -v.z < 90.0) col.rgb *= mix(1.0, aoAt(v.xyz, uFrame), uAOStr * (1.0 - smoothstep(40.0, 90.0, -v.z)));
          vec3 wp = (uCamWorld * v).xyz, rd = wp - uCamPos;
          float d = length(rd); rd /= d;
          float T = hazeT(wp, d);
          // light shafts: share of the ray (first part) that is in sunlight
          float lit = 1.0;
          if (uHasShadow > 0.5) {
            float L = min(d, ${SHAFT_LEN}.0), j = fract(ign(gl_FragCoord.xy) + uFrame * 0.618034);
            lit = 0.0;
            for (int i = 0; i < STEPS; i++) lit += litAt(uCamPos + rd * (L * (float(i) + j) / float(STEPS)));
            lit /= float(STEPS);
          }
          vec3 air = hazeAir(rd, d, lit);
          vec3 res = mix(air, col.rgb, T) + fl; gl_FragColor = vec4(broken(res) ? col.rgb : res, col.a);
        }`,
      depthTest: false, depthWrite: false,
    });
    this.fsQuad = new FullScreenQuad(this.material);
    this._sp = new THREE.Vector3(); this._d = new THREE.Vector3();
  }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.material.uniforms, cam = this.camera, sh = this.sun.shadow;
    u.tDiffuse.value = readBuffer.texture; u.tDepth.value = readBuffer.depthTexture;
    this.depth = readBuffer.depthTexture;   // the scene's depth, for the smoothing pass after this one
    u.uProjInv.value.copy(cam.projectionMatrixInverse); u.uCamWorld.value.copy(cam.matrixWorld); u.uProj.value.copy(cam.projectionMatrix);
    u.uCamPos.value.setFromMatrixPosition(cam.matrixWorld);
    u.tShadow.value = sh.map ? sh.map.texture : null; u.uHasShadow.value = sh.map ? 1 : 0;
    u.uShadowMat.value.copy(sh.matrix);
    // flare strength: the sun's place on screen, fading out as it leaves the frame
    const sp = this._sp.copy(u.uSunDir.value).multiplyScalar(1000).add(u.uCamPos.value).project(cam);
    const facing = cam.getWorldDirection(this._d).dot(u.uSunDir.value);
    const edge = Math.max(Math.abs(sp.x), Math.abs(sp.y));
    u.uFlare.value = facing > 0 ? FLARE * smooth(1.25, 0.8, edge) : 0;
    u.uSunUV.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
    u.uAspect.value = readBuffer.width / readBuffer.height;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }
  dispose() { this.material.dispose(); this.fsQuad.dispose(); }
}

// ---------------------------------------------------------------- smoothing while moving (TAA)
// Each moving frame is shifted by a different fraction of a pixel, then blended with the frames
// before it: every pixel's position last frame is found from its depth and the previous camera,
// and the old colour there is kept (limited to the range of its neighbours now, so nothing
// smears). Edges and fine detail stop crawling and flickering while the camera moves.
export class TAAPass extends Pass {
  constructor(camera, atmos) {
    super();
    this.camera = camera; this.atmos = atmos; this.needsSwap = true;
    const opt = { type: THREE.HalfFloatType, depthBuffer: false };
    this.hist = [new THREE.WebGLRenderTarget(1, 1, opt), new THREE.WebGLRenderTarget(1, 1, opt)];
    this.cur = 0; this.valid = false;
    this.boxC = new THREE.Vector3(); this.boxH = new THREE.Vector3();   // half-size 0 = no moving object
    this.prevVP = new THREE.Matrix4(); this.projUnjit = new THREE.Matrix4();
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tCur: { value: null }, tHist: { value: null }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2() },
        uProjInv: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uPrevVP: { value: new THREE.Matrix4() }, uValid: { value: 0 },
        uShipInv: { value: new THREE.Matrix4() }, uShipPrev: { value: new THREE.Matrix4() }, uBoxC: { value: new THREE.Vector3() }, uBoxH: { value: new THREE.Vector3() },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tCur, tHist, tDepth; uniform vec2 uTexel; uniform mat4 uProjInv, uCamWorld, uPrevVP, uShipInv, uShipPrev; uniform vec3 uBoxC, uBoxH; uniform float uValid;
        varying vec2 vUv;
        ${BROKEN_GLSL}
        // read after the smoke and dust are drawn: a broken value counts as black, and nothing is brighter than ${PEAK}
        vec3 cur3(vec2 uv){ vec3 c = texture2D(tCur, uv).rgb; return broken(c) ? vec3(0.0) : clamp(c, 0.0, ${PEAK.toFixed(1)}); }
        vec3 tm(vec3 c){ return c / (1.0 + max(c.r, max(c.g, c.b))); }       // blend in a squashed range,
        vec3 itm(vec3 c){ return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-3); } // so bright pixels don't dominate
        // old frame read with a sharp (Catmull-Rom) filter: plain bilinear reads would soften the
        // picture a little more every frame
        vec3 histCR(vec2 uv){
          vec2 ts = 1.0 / uTexel, sp = uv * ts, t1 = floor(sp - 0.5) + 0.5, f = sp - t1;
          vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
          vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
          vec2 w12 = w1 + w2, t0 = (t1 - 1.0) * uTexel, t3 = (t1 + 2.0) * uTexel, t12 = (t1 + w2 / w12) * uTexel;
          vec3 r = texture2D(tHist, vec2(t12.x, t0.y)).rgb * w12.x * w0.y
                 + texture2D(tHist, vec2(t0.x, t12.y)).rgb * w0.x * w12.y
                 + texture2D(tHist, t12).rgb * w12.x * w12.y
                 + texture2D(tHist, vec2(t3.x, t12.y)).rgb * w3.x * w12.y
                 + texture2D(tHist, vec2(t12.x, t3.y)).rgb * w12.x * w3.y;
          return max(r / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.0);
        }
        // was the same surface there last frame? The old frame carries its distance in alpha: ground that has just come out from behind a shell or a tank
        // must not take that thing's colour, or it leaves a dark trail. One pixel round is allowed, so edges are still smoothed
        bool sameThere(vec2 uv, float d){
          ivec2 p = ivec2(uv / uTexel), top = textureSize(tHist, 0) - 1; float lo = 1e9, hi = 0.0;
          for (int i = 0; i < 5; i++) {
            ivec2 o = i == 4 ? ivec2(0) : ivec2((i & 1) * 2 - 1, (i >> 1) * 2 - 1);
            float q = texelFetch(tHist, clamp(p + o, ivec2(0), top), 0).a; lo = min(lo, q); hi = max(hi, q);
          }
          return d > lo * 0.8 - 0.05 && d < hi * 1.25 + 0.05;
        }
        const float FARTHEST = 60000.0;   // what the half-float buffer can hold
        void main(){
          vec3 cur = tm(cur3(vUv)), mn = cur, mx = cur;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            if (i == 0 && j == 0) continue;
            vec3 c = tm(cur3(vUv + vec2(float(i), float(j)) * uTexel)); mn = min(mn, c); mx = max(mx, c);
          }
          float z = texture2D(tDepth, vUv).x;
          vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); v /= v.w;
          vec4 w = uCamWorld * v;
          // a point on the moving object was carried along with it: find it where the object was (box test in its local space; no box = no test)
          vec3 sp = (uShipInv * w).xyz;
          if (all(lessThan(abs(sp - uBoxC), uBoxH))) w = uShipPrev * vec4(sp, 1.0);
          vec4 pc = uPrevVP * w;
          vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
          float a = 1.0;
          vec3 h = cur;
          if (uValid > 0.5 && pc.w > 0.0 && all(greaterThan(puv, vec2(0.0))) && all(lessThan(puv, vec2(1.0))) && sameThere(puv, min(pc.w, FARTHEST))) {
            vec3 old = histCR(puv);
            if (!broken(old)) { h = clamp(tm(old), mn, mx); a = 0.15; }
          }
          gl_FragColor = vec4(itm(mix(h, cur, a)), min(-v.z, FARTHEST));
        }`,
      depthTest: false, depthWrite: false,
    });
    this.copyMat = new THREE.ShaderMaterial({
      uniforms: { t: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, 1.0); }',
      depthTest: false, depthWrite: false,
    });
    this.fsQuad = new FullScreenQuad(this.material);
  }
  /** The one moving object smoothed by its own previous matrix (many-object TAA comes in Phase 3). */
  setMover(object, centre, half) { this.ship = object; this.shipPrev = null; if (object) { this.boxC.copy(centre); this.boxH.copy(half); } else this.boxH.set(0, 0, 0); }
  setSize(w, h) { for (const r of this.hist) r.setSize(w, h); this.valid = false; }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.material.uniforms, cam = this.camera;
    const src = this.hist[this.cur], dst = this.hist[1 - this.cur];
    u.tCur.value = readBuffer.texture; u.tHist.value = src.texture; u.tDepth.value = this.atmos.depth;
    u.uTexel.value.set(1 / readBuffer.width, 1 / readBuffer.height);
    u.uProjInv.value.copy(cam.projectionMatrixInverse); u.uCamWorld.value.copy(cam.matrixWorld);
    u.uPrevVP.value.copy(this.prevVP); u.uValid.value = this.valid ? 1 : 0;
    if (this.ship) {
      u.uShipInv.value.copy(this.ship.matrixWorld).invert();
      u.uShipPrev.value.copy(this.shipPrev || this.ship.matrixWorld);
      u.uBoxC.value.copy(this.boxC);
      u.uBoxH.value.copy(this.boxH);
    }
    this.fsQuad.material = this.material; renderer.setRenderTarget(dst); this.fsQuad.render(renderer);
    this.copyMat.uniforms.t.value = dst.texture;
    this.fsQuad.material = this.copyMat; renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.fsQuad.render(renderer);
    this.cur = 1 - this.cur; this.valid = true;
    this.prevVP.multiplyMatrices(this.projUnjit, cam.matrixWorldInverse);   // where things were, for next frame
    if (this.ship) (this.shipPrev ||= new THREE.Matrix4()).copy(this.ship.matrixWorld);
  }
  dispose() { for (const r of this.hist) r.dispose(); this.material.dispose(); this.copyMat.dispose(); this.fsQuad.dispose(); }
}
export const TAA = num('taa', 1) > 0;
