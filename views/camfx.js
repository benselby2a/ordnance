// Camera response to a shot (exposure dips after the flash and recovers, a brief radial smear, heat shimmer over the muzzle)
// and the heat shimmer of a hot day.
import { now } from '../ui/clock.js';
import * as THREE from 'three';
import { qualityName } from '../render/params.js';

export function createCamFx(d) {
  const { camera, cams, reduceMotion, menuUp } = d;
  const camFx = { t: -1, z: 0, k: 1, p: new THREE.Vector3(), d: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() };
  function update(dtMs, realMs) {
    const u = d.engine.lens.uniforms;
    if (camFx.t < 0) return false;
    camFx.t += Math.min(0.05, dtMs / 1000); camFx.z += Math.min(0.05, realMs / 1000); const t = camFx.t, z = camFx.z;   // the smear is the camera's own jolt: it runs in real time, or a slow-motion replay would hold it and draw the shell several times over
    if (t > 4 * camFx.k) { camFx.t = -1; u.uExpo.value = 1; u.uZoom.value = 0; u.uHeatR.value = 0; return true; }
    u.uExpo.value = 1 - 0.28 * Math.exp(-t * 2.2) * Math.min(1, t * 40);
    u.uZoom.value = (cams.view === 'sight' ? 0.5 : 1) * Math.exp(-z * 10) * Math.min(1, z * 40);
    camFx.a.copy(camFx.p).project(camera); camFx.b.copy(camFx.p).addScaledVector(camFx.d, 3 * camFx.k).project(camera);
    u.uHeat0.value.set(camFx.a.x * 0.5 + 0.5, camFx.a.y * 0.5 + 0.5, camFx.b.x * 0.5 + 0.5, camFx.b.y * 0.5 + 0.5); u.uHeat1.value.copy(u.uHeat0.value);
    u.uHeatR.value = camFx.a.z < 1 ? 0.05 * camFx.k * Math.exp(-t * 0.9 / camFx.k) * Math.min(1, t * 6) * (1 + 0.9 * Math.exp(-t * 4)) : 0;   // strongest as the shell leaves the barrel   // a replay lingers on the hot barrel: a wider, longer shimmer
    return true;
  }
  // ambient heat shimmer: above about 24 C the ground bends the light near the horizon. It follows the camera's horizon and the air temperature; it moves only while the scene is already drawing, so it costs no battery of its own
  const horizonV = new THREE.Vector3();
  function shimmer() {
    const u = d.engine.lens.uniforms, s = qualityName() === 'saver' || reduceMotion || menuUp() || cams.view === 'menu' ? 0 : Math.max(0, Math.min(1, (d.weather.tempC - 24) / 14)) * (cams.view === 'sight'
      ? 1.4 : 1);
    u.uShim.value = s; if (!s) return;
    camera.getWorldDirection(horizonV); horizonV.y = 0; if (horizonV.lengthSq() < 1e-6) horizonV.set(0, 0, -1); horizonV.normalize().multiplyScalar(4000).add(camera.position).setY(0);
    u.uHorizon.value = horizonV.project(camera).y * 0.5 + 0.5; u.uTime.value = now() / 1000;
  }
  /** A shot fired from `muzzle` along `dir`. A replay lingers on it longer. */
  function start(replay, muzzle, dir) {
    if (!reduceMotion) camFx.t = camFx.z = 0;
    camFx.k = replay ? 2.2 : 1; camFx.p.copy(muzzle); camFx.d.copy(dir);
  }
  return { start, update, shimmer };
}
