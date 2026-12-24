// How fire and smoke are shaded. A sprite is a flat card, so the look is worked out for each pixel:
//   smokeLook  a puff with real billows: its map holds the slope of the cloud's surface and its thickness, so the sun lights one side, the other
//              stays in shade, thin edges light up when the sun is behind them, and a fire below warms its underside.
//   flameLook  a tongue of flame that licks: noise runs up through it and tears it into a tip; the hot core is pale, the edge red.
//   ballLook   a fireball: it boils, then breaks up into rags as it cools.
// Each material carries its own numbers in material.userData.look; the sun is shared (setSmokeSun, once the sky is known).
import * as THREE from 'three';
import { mulberry32, FXTEX } from '../render/params.js';
import { turbulence } from './firetex.js';

export const SUN = { dir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() }, col: { value: new THREE.Color(1, 0.95, 0.85) } };
/** Tell the smoke where the sun is. strength: 1 on a clear day, less under cloud. */
export function setSmokeSun(dir, colour, strength = 1) { SUN.dir.value.copy(dir).normalize(); SUN.col.value.set(colour).multiplyScalar(strength); }

const sm = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const texture = (N, px, repeat = false) => {
  const t = new THREE.DataTexture(px, N, N);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
};

/** A puff's shape: a heap of round billows. Red and green: the slope of its surface; blue: how thick it is; alpha: how much of the view it hides. */
export function billowTexture(seed = 7, N = 64 * FXTEX) {
  const r = mulberry32(seed), f = turbulence(seed + 90), B = [[0.5, 0.5, 0.27]], H = new Float32Array(N * N), px = new Uint8Array(N * N * 4);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.399963 + r() * 0.7, d = 0.08 + 0.24 * Math.sqrt((i + 0.5) / 26), s = 0.08 + 0.1 * r();
    B.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, Math.min(s, 0.47 - d)]);
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N, v = (y + 0.5) / N; let h = 0;
    for (const [cx, cy, s] of B) { const q = 1 - ((u - cx) ** 2 + (v - cy) ** 2) / (s * s); if (q > 0) h = Math.max(h, Math.sqrt(q) * s + (0.5 - Math.hypot(cx - 0.5, cy - 0.5)) * 0.34 * sm(q * 2)); }
    H[y * N + x] = h * (0.82 + 0.36 * f(u, v));
  }
  const at = (x, y) => H[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = 4 * (y * N + x), h = at(x, y), gx = (at(x + 1, y) - at(x - 1, y)) * N / 2, gy = (at(x, y + 1) - at(x, y - 1)) * N / 2, l = Math.hypot(gx, gy, 1), e = Math.hypot((x + 0.5) / N - 0.5,
      (y + 0.5) / N - 0.5) * 2;
    px[i] = Math.round(127.5 - 127 * gx / l);
    px[i + 1] = Math.round(127.5 - 127 * gy / l);
    px[i + 2] = Math.round(255 * Math.min(1, h * 2.4));
    px[i + 3] = Math.round(255 * sm(h * 3.1 - 0.12) * (0.35 + 0.65 * sm((f((x + 0.5) / N, (y + 0.5) / N) - 0.15) * 1.9)) * sm((1 - e) * 2.6));
  }
  return texture(N, px);
}
/** Noise that tiles, for the flames to run through. */
export function flickerTexture(seed = 5, N = 64 * FXTEX) {
  const f = turbulence(seed), g = turbulence(seed + 40), px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = 4 * (y * N + x), u = x / N, v = y / N;
    px[i] = Math.round(255 * sm((f(u, v) - 0.2) / 0.6));
    px[i + 1] = Math.round(255 * sm((g(u, v) - 0.2) / 0.6));
    px[i + 2] = 0;
    px[i + 3] = 255;
  }
  return texture(N, px, true);
}

const HEAT = /* glsl */`vec3 heatCol(float h) { return h < 0.35 ? mix(vec3(0.22, 0.02, 0.0), vec3(0.95, 0.20, 0.02), h / 0.35) : h < 0.7 ? mix(vec3(0.95, 0.20, 0.02), vec3(1.0, 0.56, 0.12), (h - 0.35) / 0.35) : mix(vec3(1.0, 0.56, 0.12), vec3(1.0, 0.90, 0.58), min(1.0, (h - 0.7) / 0.3)); }`;
const KINDS = {
  smoke: { u: () => ({ uGlow: { value: 0 } }), head: 'uniform vec3 uSmokeSun, uSmokeCol; uniform float uGlow;', body: /* glsl */`{
      vec4 b = texture2D(map, vMapUv); vec2 s = b.xy * 2.0 - 1.0, ux = dFdx(vMapUv), uy = dFdy(vMapUv);   // the card may be turned: the slope is turned with it
      float px = max(length(vec2(length(ux), length(uy))) * 0.7071, 1e-6); vec3 n = vec3(dot(s, ux) / px, dot(s, uy) / px, 0.0); n.z = sqrt(max(0.04, 1.0 - dot(n.xy, n.xy))); n = normalize(n);
      vec3 L = normalize((viewMatrix * vec4(uSmokeSun, 0.0)).xyz); float w = 0.5 + 0.5 * dot(n, L), up = 0.5 + 0.5 * n.y, thin = 1.0 - b.z;
      float lit = w * w * (0.55 + 0.45 * b.z), back = pow(max(-L.z, 0.0), 4.0) * thin * thin;
      vec3 sky = mix(vec3(0.42, 0.43, 0.46), vec3(0.66, 0.70, 0.76), up), sun = uSmokeCol * (lit * 1.25 + back * 1.6);
      diffuseColor.rgb = diffuseColor.rgb * (sky + sun) + uSmokeCol * (lit * lit * 0.13 + back * 0.05);   // even black smoke shows its billows in the sun
      diffuseColor.rgb += vec3(1.0, 0.30, 0.05) * uGlow * (0.06 + 0.94 * pow(1.0 - up, 1.6)) * b.z * b.z; diffuseColor.a *= b.a; }` },
  flame: { u: () => ({ uAge: { value: 0 }, uTime: { value: 0 }, uSeed: { value: Math.random() } }), head: `uniform float uAge, uTime, uSeed; ${HEAT}`, body: /* glsl */`{
      vec2 q = vMapUv; float y = q.y, a = texture2D(map, vec2(q.x * 0.5 + uSeed, y * 0.5 - uTime * 0.7)).r, b = texture2D(map, vec2(q.x * 1.3 + uSeed * 3.7 + (a - 0.5) * 0.35, y * 1.15 - uTime * 1.25)).g;
      float x = (q.x - 0.5 + (a - 0.5) * 0.55 * y + (b - 0.5) * 0.28 * y) * 2.0, wide = mix(0.8, 0.16, pow(y, 0.7)) * smoothstep(-0.04, 0.2, y) + 0.001;
      float body = 1.0 - abs(x) / wide, h = body * 1.25 - (1.0 - (a * 0.45 + b * 0.55)) * (0.5 + 1.55 * y) - uAge * uAge * 0.8;
      h *= smoothstep(1.0, 0.72, y); float k = clamp(h * 1.25, 0.0, 1.0); diffuseColor.rgb = heatCol(k * (1.0 - 0.55 * y)) * 1.35; diffuseColor.a *= smoothstep(0.0, 0.3, h) * (0.6 + 0.4 * k) * smoothstep(0.0, 0.1, y); }` },
  ball: { u: () => ({ uAge: { value: 0 }, uSeed: { value: Math.random() } }), head: `uniform float uAge, uSeed; ${HEAT}`, body: /* glsl */`{
      vec2 c = vMapUv - 0.5; float d = length(c) * 2.0, z = 1.0 - 0.35 * uAge;   // the noise swells with the ball
      float a = texture2D(map, c * 0.7 * z + uSeed).r, b = texture2D(map, c * 1.7 * z + uSeed * 2.3 + (a - 0.5) * 0.3).g, n = a * 0.6 + b * 0.4;
      float h = (1.0 - d) * 1.7 - (1.0 - n) * (0.45 + 1.5 * uAge); float k = clamp(h * (1.15 - 0.75 * uAge), 0.0, 1.0);
      diffuseColor.rgb *= mix(vec3(1.0), heatCol(k), 0.8) * 1.3 * (1.0 - 0.9 * smoothstep(0.25, 0.9, uAge) * smoothstep(0.75, 0.35, n));   /* soot shows through as it cools */ diffuseColor.a *= smoothstep(0.0, 0.45, h) * smoothstep(1.0, 0.8, d); }` },
};
/** Give a sprite material one of the looks. Its map must be a billowTexture (smoke) or a flickerTexture (flame, ball). Returns its numbers. */
export function look(m, kind) {
  const K = KINDS[kind], u = m.userData.look = K.u();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uSmokeSun: SUN.dir, uSmokeCol: SUN.col });
    s.fragmentShader = `${K.head}\n${s.fragmentShader.replace('#include <map_fragment>', K.body)}`;
  };
  m.customProgramCacheKey = () => `look-${kind}`; return u;
}
