// Shared material pieces: cloud shadows, the two-shadow-map blend and baked light.
// Extracted from canyon/scene.js (task 1.L1b). To match the canyon's look, every
// material must be patched the same way (docs/engine.md, Pipeline).
import * as THREE from 'three';
import { ENV } from './env.js';
import { getNoise } from './noise.js';
import { num } from './params.js';

// clouds: one layer at CLOUD_H, from the cached noise; the same function draws them in the sky
// and casts their shadows on the ground, so the two always line up
export const CLOUD_H = 1800;
export const CLOUD = { cover: { value: 0.55 }, off: { value: new THREE.Vector2() }, sun: { value: new THREE.Vector3(0, 1, 0) } };
export const CLOUD_GLSL = /* glsl */`
uniform highp sampler3D uNoise;
uniform float uCloudCover;
uniform vec2 uCloudOff;
uniform vec3 uSunW;
#define CLOUD_H ${CLOUD_H}.0
float cloudAt(vec2 xz){
  vec2 q = (xz + uCloudOff) * 0.00045;
  float n = texture(uNoise, vec3(q, 0.37) * 0.0625).r * 0.75 + texture(uNoise, vec3(q * 3.1, 0.81) * 0.0625).g * 0.3
          + texture(uNoise, vec3(q * 9.7, 0.13) * 0.0625).b * 0.12;
  return smoothstep(uCloudCover, uCloudCover + 0.09, n);
}
float cloudShadow(vec3 p){
  vec2 hit = p.xz + uSunW.xz * ((CLOUD_H - p.y) / max(uSunW.y, 0.05));
  return 1.0 - 0.72 * cloudAt(hit);
}
`;

// baked light: ?bake=0 turns it off; ?ao and ?bounce scale the sky shadowing and bounce light.
// Bounce is single-bounce maths scaled up to stand in for the many bounces between surfaces.
export const BAKE = num('bake', 1) > 0, AO_K = num('ao', 0.55), BOUNCE_K = num('bounce', 3.5);

// The sun's shadow, from two maps: the wide one (the whole range, drawn once) and a tight, sharp
// one around the camera (redrawn as the camera moves), blended near the tight map's edge.
// The second map belongs to an extra light with no brightness of its own.
const SHADOW_LINE = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
const shadowArgs = (k) => `directionalShadowMap[ ${k} ], directionalLightShadows[ ${k} ].shadowMapSize, directionalLightShadows[ ${k} ].shadowIntensity, directionalLightShadows[ ${k} ].shadowBias, directionalLightShadows[ ${k} ].shadowRadius, vDirectionalShadowCoord[ ${k} ]`;
export const LIGHTS_BEGIN = THREE.ShaderChunk.lights_fragment_begin.includes(SHADOW_LINE) ? THREE.ShaderChunk.lights_fragment_begin.replace(SHADOW_LINE, `
    #if NUM_DIR_LIGHT_SHADOWS > 1
    {
      float sh_ = 1.0;
      if ( UNROLLED_LOOP_INDEX == 0 && directLight.visible && receiveShadow ) {
        sh_ = getShadow( ${shadowArgs(0)} );
        vec3 c1_ = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w;
        float inN_ = smoothstep(0.0, 0.12, min(min(c1_.x, c1_.y), min(1.0 - c1_.x, 1.0 - c1_.y))) * step(c1_.z, 1.0);
        if (inN_ > 0.0) sh_ = mix(sh_, getShadow( ${shadowArgs(1)} ), inN_);
      }
      directLight.color *= sh_;
    }
    #else
      ${SHADOW_LINE}
    #endif`) : null;

/** Give a material the baked-light defines; vertex attribute aBake = (sky visibility, bounce). */
export function bakedDefines(m) {
  m.defines = m.defines || {};
  if (BAKE) m.defines.USE_BAKE = '';
  m.userData.bounce = { value: new THREE.Color(0, 0, 0) };
}

/**
 * Shared shader additions: world position, baked light (only if the material
 * has the USE_BAKE define, so the geometry must carry an aBake attribute),
 * cloud shadows, and the two-map shadow blend.
 */
export function patchCommon(m, sh) {
  sh.uniforms.uNoise = { value: getNoise() };
  sh.uniforms.uBounce = m.userData.bounce || { value: new THREE.Color(0, 0, 0) };
  sh.uniforms.uCloudCover = CLOUD.cover; sh.uniforms.uCloudOff = CLOUD.off; sh.uniforms.uSunW = CLOUD.sun;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
      varying vec3 vWPos;
      varying vec3 vWNorm;
      #ifdef USE_BAKE
        attribute vec2 aBake;   // x: sky visibility, y: bounce light (per vertex, or per instance)
        varying vec2 vBake;
      #endif`)
    .replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_BAKE
        vBake = aBake;
      #endif
      vec4 wp_ = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wp_ = instanceMatrix * wp_;
      #endif
      vWPos = (modelMatrix * wp_).xyz;
      vWNorm = inverseTransformDirection(transformedNormal, viewMatrix);`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vWPos;
      varying vec3 vWNorm;
      #ifdef USE_BAKE
        varying vec2 vBake;
        uniform vec3 uBounce;
      #endif
      ${CLOUD_GLSL}`)
    .replace('#include <lights_fragment_begin>', LIGHTS_BEGIN || '#include <lights_fragment_begin>')
    .replace('#include <aomap_fragment>', `
      {
        float cs = cloudShadow(vWPos);
        reflectedLight.directDiffuse *= cs;
        reflectedLight.directSpecular *= cs;
      }
      #ifdef USE_BAKE
        reflectedLight.indirectDiffuse *= vBake.x;
        reflectedLight.indirectDiffuse += uBounce * vBake.y * BRDF_Lambert(material.diffuseColor);
      #endif
      #include <aomap_fragment>`);
}

/**
 * A standard material in the engine's look. opts: any MeshStandardMaterial
 * parameters, plus baked: true if the geometry carries an aBake attribute.
 */
export function makeLitMaterial({ baked = false, env, ...params } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, ...params });
  // sky reflections on anything metallic (or on paint when `env` is given as an intensity)
  if (ENV.tex && (env || (params.metalness || 0) >= 0.15)) { m.envMap = ENV.tex; m.envMapIntensity = typeof env === 'number' ? env : 0.32; }
  if (baked) bakedDefines(m);
  m.onBeforeCompile = (sh) => patchCommon(m, sh);
  return m;
}
