// Fine detail on the ground, worked out per pixel: gravel and wind ripples close to the camera, powdery dust lying in patches, the ruts the gun
// was towed in along, and thin snakes of dust blowing low across the sand. Medium and high quality only. The blowing dust moves only while the
// scene is already being drawn, so it costs no battery of its own. Cosmetic: heights here are only light and shade.
import * as THREE from 'three';

/** Shared settings: time (s) the dust has blown, the way the air moves (unit x, z), its strength 0..1.25, and where the gun stands. */
export const GROUND = { t: { value: 0 }, wind: { value: new THREE.Vector2(1, 0.25).normalize() }, str: { value: 0.5 }, gun: { value: new THREE.Vector2(0, 0) },
  block: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, blockDir: { value: Array.from({ length: 6 }, () => new THREE.Vector3(1, 0, 1)) } };

/** What stands in the way of the blowing dust: boxes {x, z, fx, fz, l, w, h} (middle, unit forward, half length, half width, height). The first six count. */
export function blockDust(list) {
  for (let i = 0; i < 6; i++) { const o = list[i], v = GROUND.block.value[i], d = GROUND.blockDir.value[i]; if (o) { v.set(o.x, o.z, o.l, o.w); d.set(o.fx, o.fz, o.h); } else v.set(0, 0, 0, 0); }
}
/**
 * How much a box shelters the ground at (x, z) from a wind blowing along unit (wx, wz): 1 in the calm right behind it, 0 in the open. The calm
 * is as wide as the box looks from upwind, narrows as it goes and closes about six heights downwind. The shader below does the same sums.
 */
export function shelter(o, x, z, wx, wz) {
  const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const qx = x - o.x, qz = z - o.z, a = qx * wx + qz * wz, c = -qx * wz + qz * wx, along = Math.abs(o.fx * wx + o.fz * wz), across = Math.abs(-o.fx * wz + o.fz * wx);
  const D = o.l * along + o.w * across, H = o.l * across + o.w * along, R = 6 * o.h, k = Math.min(1, Math.max(0, (a - D) / R));
  return ss(-D - 0.4, -D + 0.4, a) * (1 - ss(0.35, 1, k)) * (1 - ss(-0.35, 0.35 + k, Math.abs(c) - H * (1 - 0.55 * k)));
}

/** Advance the blowing dust. mph and deg: the wind of the settings, `deg` the bearing it blows from. */
export function blowDust(dtMs, mph, deg, wet = false) {
  const a = deg * Math.PI / 180, x = Math.sin(a), z = -Math.cos(a), w = GROUND.wind.value; if (mph > 0.5) w.set(x, z);
  GROUND.str.value = wet ? 0 : Math.min(1.25, 0.3 + mph / 14); GROUND.t.value = (GROUND.t.value + Math.min(100, dtMs) / 1000 * (0.7 + mph / 12)) % 4000;
}

const FUNCS = /* glsl */`
  uniform float uDustT, uDustS; uniform vec2 uDustW, uGunXZ; uniform vec4 uBlk[6]; uniform vec3 uBlkD[6];
  vec2 ordHash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  /* stones of one size, one to a cell: xy the slope of the stone's side, z how much of the pixel is stone, w its own shade */
  vec4 ordStones(vec2 p, float share, out float shade) {   /* shade: the little shadow each stone throws */
    shade = 0.0; vec2 i = floor(p), f = fract(p); vec4 r = vec4(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), h = ordHash2(i + g); float k = fract(h.x * 17.3 + h.y * 9.1); if (k > share) continue;
      vec2 e = f - g - 0.25 - 0.5 * h, d; float a = h.x * 6.28, c = cos(a), n = sin(a), sz = 0.10 + 0.26 * h.y * h.y, sq = 1.2 + 0.6 * fract(h.y * 7.7);
      d = e + normalize(uSunW.xz + 1e-4) * sz * 0.55; d = vec2(d.x * c + d.y * n, (d.y * c - d.x * n) * sq) / sz; shade = max(shade, 1.0 - smoothstep(0.7, 1.35, length(d)));
      d = vec2(e.x * c + e.y * n, (e.y * c - e.x * n) * sq) / sz; vec2 b = abs(d + vec2(0.12, -0.08)); float l = max(max(b.x * 1.05, b.y * 1.12), (b.x + b.y * 0.8) * 0.86); l *= l;   /* a chipped, many-sided outline */ if (l < 1.0 && 1.0 - l > r.z) r = vec4(vec2(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a)), 1.0 - l, h.y * 0.6 + k / max(share, 0.01) * 0.4);
    }
    return r;
  }
  vec3 ordG;   /* the slope of the small shapes (x, z), left by the colour part for the light part */
`;
const COLOUR = (sand) => /* glsl */`#include <color_fragment>
  {
    vec2 gp = vWPos.xz; float gd = distance(vWPos, cameraPosition), gn = 1.0 - smoothstep(9.0, 26.0, gd), gf = 1.0 - smoothstep(3.0, 9.0, gd); ordG = vec3(0.0);
    float gA = ordVN(gp * 0.23 + 7.0), gB = ordVN(gp * 0.61 + 31.0), gC = ordVN(gp * 2.3), pat = gA * 0.6 + gB * 0.3 + gC * 0.1;
    ${sand ? `
    float powder = smoothstep(0.52, 0.66, pat), grav = 1.0 - smoothstep(0.34, 0.52, pat);   /* soft drifted dust here, swept stony ground there */
    if (gn > 0.0) {
      vec2 w = uDustW; float along = dot(gp, w) + 0.35 * ordVN(gp * 0.9) + 0.06 * gC, px = max(fwidth(along) * 7.5, 1e-4), ph = along * 7.5, s = fract(ph), rk = smoothstep(0.42, 0.62, pat) * gn * (1.0 - smoothstep(0.25, 0.6, px));
      float rise = s < 0.68 ? s / 0.68 : (1.0 - s) / 0.32; diffuseColor.rgb *= 1.0 + rk * (0.13 * rise - 0.075); ordG.xy += w * (s < 0.68 ? 0.16 : -0.34) * rk * smoothstep(0.0, 0.1, s) * smoothstep(1.0, 0.92, s);
      float sd; vec4 st = ordStones(gp * 11.0, 0.12 + 0.5 * grav, sd); diffuseColor.rgb *= 1.0 - 0.42 * sd * gn * (1.0 - 0.75 * powder); float sk = smoothstep(0.0, 0.12, st.z) * gn * (1.0 - 0.75 * powder);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(0.62, 0.6, 0.6), vec3(1.2, 1.12, 1.02), st.w), sk); ordG.xy = mix(ordG.xy, st.xy * 0.9, sk);
      if (gf > 0.0) { st = ordStones(gp * 38.0 + 3.7, 0.35 + 0.6 * grav, sd); diffuseColor.rgb *= 1.0 - 0.35 * sd * gf * (1.0 - 0.6 * powder); sk = smoothstep(0.0, 0.15, st.z) * gf * (1.0 - 0.6 * powder) * (1.0 - sk); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(0.66, 0.63, 0.62), vec3(1.24, 1.16, 1.05), st.w), sk); ordG.xy = mix(ordG.xy, st.xy * 0.6, sk); }
    }
    diffuseColor.rgb *= 1.0 - 0.10 * grav; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.14, 1.12, 1.09), powder * 0.8);` : ''}
    {   /* the ruts of the tow: they come in from behind, bend a little, and end at the wheels */
      vec2 q = gp - uGunXZ; float bend = 0.012 * q.y * q.y, dx = abs(q.x - bend) - 0.735, rutK = (1.0 - smoothstep(0.075, 0.12, abs(dx))) * smoothstep(0.35, 1.0, q.y) * (1.0 - smoothstep(14.0, 34.0, q.y)) * (0.55 + 0.45 * smoothstep(0.3, 0.55, gC)) * (1.0 - smoothstep(20.0, 45.0, gd));
      if (rutK > 0.0) { float tr = fract(q.y * 8.0 + abs(dx) * 7.0), bar = smoothstep(0.1, 0.22, tr) * smoothstep(0.62, 0.5, tr); diffuseColor.rgb *= 1.0 - rutK * (0.2 + 0.14 * bar * gn); ordG.x += sign(dx) * smoothstep(0.03, 0.1, abs(dx)) * 0.5 * rutK; ordG.y += (tr < 0.3 ? 0.35 : -0.2) * rutK * gn; }
    }
    ${sand ? `
    {   /* dust on the wind: long thin snakes that slide over the ground, thickest where a gust passes */
      vec2 w = uDustW, q = vec2(dot(gp, w), dot(gp, vec2(-w.y, w.x))); float t = uDustT, calm = 0.0, jet = 0.0;
      if (uDustS > 0.01) for (int i = 0; i < 6; i++) {   /* a vehicle in the way: the dust parts round it, runs faster past its corners, and leaves the ground behind it calm (see shelter() above) */
        vec4 o = uBlk[i]; if (o.z <= 0.0) continue; vec2 e = gp - o.xy; float a = dot(e, w), c = dot(e, vec2(-w.y, w.x)); vec3 d = uBlkD[i]; if (abs(a) > 30.0 || abs(c) > 15.0) continue;
        float al = abs(dot(d.xy, w)), ac = abs(dot(d.xy, vec2(-w.y, w.x))), D = o.z * al + o.w * ac, H = o.z * ac + o.w * al, R = 6.0 * d.z, k = clamp((a - D) / R, 0.0, 1.0), m = abs(c) - H * (1.0 - 0.55 * k) + (ordVN(gp * 0.8 - w * t * 0.5) - 0.5) * 0.7 * (0.3 + k);
        float s = smoothstep(-D - 0.4, -D + 0.4, a) * (1.0 - smoothstep(0.35, 1.0, k)) * (1.0 - smoothstep(-0.35, 0.35 + k, m)); calm = max(calm, s);
        float near = smoothstep(-D - 3.0, -D, a) * (1.0 - k); q.y -= clamp(c / H, -1.0, 1.0) * H * 0.7 * near * exp(-max(0.0, abs(c) - H) / H); jet = max(jet, near * (1.0 - smoothstep(0.0, 1.6, abs(m - 0.7))));
      }
      float gust = smoothstep(0.42, 0.78, ordVN(vec2(q.x * 0.035 - t * 0.16, q.y * 0.05)));
      float wig = ordVN(vec2(q.x * 0.22 - t * 0.7, q.y * 0.25)) * 2.6, sn = ordVN(vec2(q.x * 0.16 - t * 0.62, q.y * 1.15 + wig)), fine = ordVN(vec2(q.x * 0.9 - t * 3.4, q.y * 4.5 + wig * 2.0));
      float v = smoothstep(0.5, 0.8, sn * 0.72 + fine * 0.34) * (0.25 + 0.75 * gust) * (0.5 + uDustS) * (1.0 - calm) * (1.0 + 0.45 * jet) * step(0.01, uDustS) * smoothstep(1.5, 5.0, gd) * (1.0 - smoothstep(120.0, 320.0, gd));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.75, 0.55), min(0.55, 0.6 * v)); ordG.xy *= 1.0 - 0.7 * min(1.0, v); 
    }` : ''}
  }`;

/** Add the detail to the shader of a ground material that already has ordVN (range/terrain.js). */
export function patchGround(sh, { sand }) {
  sh.uniforms.uDustT = GROUND.t; sh.uniforms.uDustS = GROUND.str; sh.uniforms.uDustW = GROUND.wind; sh.uniforms.uGunXZ = GROUND.gun; sh.uniforms.uBlk = GROUND.block; sh.uniforms.uBlkD = GROUND.blockDir;
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', FUNCS + 'void main() {').replace('#include <color_fragment>', COLOUR(sand))
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + mat3(viewMatrix) * vec3(ordG.x, 0.0, ordG.y));');
}
