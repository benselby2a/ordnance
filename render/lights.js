// The sun (wide shadow map) and the sharp near-camera shadow map, plus sky light.
// Extracted from canyon/scene.js (task 1.L1b/d); see docs/engine.md, Shadows.
import * as THREE from 'three';
import { Q, num } from './params.js';
import { LIGHTS_BEGIN } from './materials.js';

export const NEAR_R = Math.max(0, num('nearshadow', 40));   // half-size of the sharp shadow map around the camera, metres
const UP = new THREE.Vector3(0, 1, 0);

/**
 * focus: the point the wide map is centred on; half: half-size of the wide map in metres
 * (the canyon used 650). Returns the lights and the sun basis the engine needs.
 */
export function addSun(scene, sunDir, focus, { half = 650, farDist = 1500, light = {} } = {}) {
  const sun = new THREE.DirectionalLight(light.sunColour ?? 0xffd9b0, num('sun', light.sun ?? 3.4));
  sun.position.copy(focus).addScaledVector(sunDir, farDist);
  sun.target.position.copy(focus);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 10, far: farDist + 2000 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;   // drawn once (and while refining)
  // the tight shadow map that follows the camera (see LIGHTS_BEGIN); NEAR_R metres each way
  let nearSun = null;
  if (NEAR_R > 0 && LIGHTS_BEGIN) {
    nearSun = new THREE.DirectionalLight(0xffffff, 0);
    nearSun.castShadow = true;
    nearSun.shadow.mapSize.set(2048, 2048);
    Object.assign(nearSun.shadow.camera, { left: -NEAR_R, right: NEAR_R, top: NEAR_R, bottom: -NEAR_R, near: 10, far: 1400 });
    nearSun.shadow.bias = -0.0003; nearSun.shadow.normalBias = 0.06;
    nearSun.shadow.autoUpdate = false;
    scene.add(nearSun, nearSun.target);
  }
  const hemi = new THREE.HemisphereLight(new THREE.Color(Q.get('hsky') ?? light.sky ?? '#c4b2a6'), light.ground ?? 0xa8552f, num('hemi', light.hemi ?? 1.35));   // an environment's light (data/environments `light`): the colour and strength of the sun and the sky/ground fill
  scene.add(hemi);
  const sunU = new THREE.Vector3().crossVectors(sunDir, UP).normalize();
  const sunV = new THREE.Vector3().crossVectors(sunU, sunDir);
  return { sun, nearSun, hemi, sunDir, sunBase: sun.position.clone(), nearBase: new THREE.Vector3(), sunU, sunV };
}
