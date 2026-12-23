// The lens and film pass: gentle grade, vignette, grain and heat shimmer, applied to the
// finished display colours. Extracted from canyon/scene.js (task 1.L1c).
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import * as THREE from 'three';
import { Q, num } from './params.js';

export const TONE = Q.get('tone') || 'agx';

export function makeLensPass() {
  return new ShaderPass({
    uniforms: { uHeat0: { value: new THREE.Vector4() }, uHeat1: { value: new THREE.Vector4() }, uHeatR: { value: 0 }, uShim: { value: 0 }, uHorizon: { value: 0.5 }, uTime: { value: 0 },
      tDiffuse: { value: null }, uVig: { value: num('vignette', 0.32) }, uGrain: { value: num('grain', 0.014) }, uGrade: { value: num('grade', 1) }, uAspect: { value: 1 }, uExpo: { value: 1 }, uZoom: { value: 0 }, uFx: { value: num('lensfx', 1) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uShim, uHorizon, uTime; uniform float uVig, uGrain, uGrade, uAspect, uHeatR, uFx, uExpo, uZoom; uniform vec4 uHeat0, uHeat1; varying vec2 vUv;
      // heat shimmer: hot exhaust bends light, so the picture ripples in a band behind each engine
      vec2 heat(vec4 seg){
        vec2 a = seg.xy, b = seg.zw, ab = b - a, asp = vec2(uAspect, 1.0);
        float t = clamp(dot((vUv - a) * asp, ab * asp) / max(dot(ab * asp, ab * asp), 1e-8), 0.0, 1.0);
        float d = length((vUv - a - ab * t) * asp);
        float w = smoothstep(uHeatR * (1.0 + 1.5 * t), 0.0, d) * smoothstep(0.0, 0.15, t) * (1.0 - t * 0.6);
        vec2 p = vUv * vec2(uAspect, 1.0) / max(uHeatR, 1e-4);
        return w * uHeatR * 0.13 * vec2(sin(p.y * 9.0 + sin(p.x * 5.0) * 2.0), cos(p.x * 8.0 + sin(p.y * 6.0) * 2.0));
      }
      float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main(){
        vec2 uv = vUv;
        if (uHeatR > 0.0) uv += heat(uHeat0) + heat(uHeat1);
        if (uShim > 0.0) {   // hot ground: the air just above it wobbles, thickest at the horizon and fading up the sky and down the foreground
          float band = smoothstep(0.30, 0.0, vUv.y - uHorizon) * smoothstep(-0.34, 0.0, vUv.y - uHorizon);
          vec2 q = vUv * vec2(uAspect, 1.0);
          uv += uShim * band * vec2(sin(q.y * 190.0 + uTime * 2.3 + sin(q.x * 11.0 + uTime) * 2.0), 0.35 * sin(q.x * 150.0 - uTime * 1.7 + q.y * 30.0)) * 0.0011;
        }
        // lens: a touch of colour fringing toward the edges
        vec2 ca = (uv - 0.5) * (0.0014 * uFx);
        vec3 c = vec3(0.0);
        if (uZoom > 0.002) {   // the jolt of a shot: a radial smear that eases off in a few frames
          float j = h12(gl_FragCoord.xy + 17.0);   // each pixel starts at its own offset, so the steps blend into a smear and never show as separate copies
          for (int i = 0; i < 6; i++) { vec2 u2 = (uv - 0.5) * (1.0 - uZoom * 0.03 * (float(i) + j)) + 0.5; c += vec3(texture2D(tDiffuse, u2 + ca).r, texture2D(tDiffuse, u2).g, texture2D(tDiffuse, u2 - ca).b); }
          c /= 6.0;
        } else c = vec3(texture2D(tDiffuse, uv + ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - ca).b);
        c *= uExpo;   // the eye (or the sensor) closes down after a bright flash, then recovers
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        // grade
        vec3 g = c + uGrade * ((1.0 - l) * (1.0 - l) * vec3(-0.018, 0.0, 0.024) + l * l * vec3(0.022, 0.008, -0.02));
        g = mix(vec3(l), g, 1.0 + ${TONE === 'aces' ? 0.04 : 0.16} * uGrade);      // a touch more saturation (AgX is muted)
        g = mix(g, g * g * (3.0 - 2.0 * g), ${TONE === 'aces' ? 0.12 : 0.25} * uGrade);                      // soft S-curve
        // vignette (natural lens falloff toward the corners)
        vec2 d = (vUv - 0.5) * vec2(uAspect, 1.0);
        float r2 = dot(d, d) / dot(vec2(uAspect, 1.0) * 0.5, vec2(uAspect, 1.0) * 0.5);
        g *= 1.0 - uVig * smoothstep(0.15, 1.0, r2);
        // dust on the lens: soft pale blobs that only show against bright parts of the picture
        { vec2 cell = floor(vUv * vec2(uAspect, 1.0) * 9.0), f = fract(vUv * vec2(uAspect, 1.0) * 9.0) - 0.5; float on = step(0.82, h12(cell)); vec2 off = vec2(h12(cell + 3.7), h12(cell + 9.1)) - 0.5;
          float blob = smoothstep(0.22 * (0.4 + h12(cell + 5.3)), 0.0, length(f - off * 0.5));
          g += uFx * on * blob * 0.055 * smoothstep(0.55, 1.0, l) * vec3(1.0, 0.97, 0.9); }
        // film grain, strongest in the mid-tones
        float n = h12(gl_FragCoord.xy) + h12(gl_FragCoord.xy + 71.3) - 1.0;
        g += uGrain * n * (0.3 + 0.7 * 4.0 * l * (1.0 - l));
        gl_FragColor = vec4(clamp(g, 0.0, 1.0), 1.0);
      }`,
  });
}
