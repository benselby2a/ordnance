// Sky, environment light and clouds. Extracted from canyon/scene.js (task 1.L1c).
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Q, num } from './params.js';
import { CLOUD, CLOUD_GLSL } from './materials.js';
import { getNoise } from './noise.js';

/** Sun direction (unit vector toward the sun) from elevation and azimuth in degrees; azimuth 0 = -z (downrange). */
export function sunDirection(elevDeg, azDeg) {
  const elev = THREE.MathUtils.degToRad(elevDeg), az = THREE.MathUtils.degToRad(azDeg);
  return new THREE.Vector3(Math.sin(az) * Math.cos(elev), Math.sin(elev), -Math.cos(az) * Math.cos(elev)).normalize();
}

/** The sky dome plus an environment map lit by the same sky, for reflections on metal. Returns { envTex, envRT }. */
export function addSky(scene, renderer, sunDir) {
  const skyUniforms = (sky) => {
    const u = sky.material.uniforms;
    u.turbidity.value = num('turb', 3.2); u.rayleigh.value = num('ray', 2.4);
    u.mieCoefficient.value = 0.003; u.mieDirectionalG.value = 0.8;
    u.sunPosition.value.copy(sunDir);
  };
  const sky = new Sky(); sky.scale.setScalar(20000); skyUniforms(sky); scene.add(sky);
  const envScene = new THREE.Scene();
  const sky2 = new Sky(); sky2.scale.setScalar(20000); skyUniforms(sky2); envScene.add(sky2);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene);
  sky2.geometry.dispose(); sky2.material.dispose();
  pmrem.dispose();
  return { sky, envRT, envTex: envRT.texture };
}

/**
 * One layer of clouds, drawn from the cached noise; the same function casts their
 * shadows on the ground (materials.js), so the two line up. cover 0.5-0.58 is a
 * partly cloudy sky; ?clouds=0 clears it. Returns the dome (move it with the camera).
 */
export function addClouds(scene, sunDir, { cover = 0.54, offset = [0, 0] } = {}) {
  CLOUD.cover.value = Q.get('clouds') === '0' ? 9 : cover;
  CLOUD.off.value.set(offset[0], offset[1]);
  CLOUD.sun.value.copy(sunDir);
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: {
      uNoise: { value: getNoise() }, uCloudCover: CLOUD.cover, uCloudOff: CLOUD.off, uSunW: CLOUD.sun,
      uLit: { value: new THREE.Color(0xfff0e0).multiplyScalar(num('cloudb', 2.6)) },
      uShade: { value: new THREE.Color(0x8d94a6).multiplyScalar(num('cloudb', 2.6) * 0.5) },
    },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: CLOUD_GLSL + `
        uniform vec3 uLit, uShade;
        varying vec3 vW;
        void main(){
          vec3 d = normalize(vW - cameraPosition);
          if (d.y < 0.015) discard;
          vec2 xz = cameraPosition.xz + d.xz * ((CLOUD_H - cameraPosition.y) / d.y);
          float c = cloudAt(xz);
          float behind = cloudAt(xz + uSunW.xz * 350.0);     // cloud between this point and the sun: shaded side
          vec3 col = mix(uLit * (1.0 + 0.5 * pow(max(dot(d, uSunW), 0.0), 6.0)), uShade, 0.6 * behind);
          gl_FragColor = vec4(col, c * 0.95 * smoothstep(0.015, 0.12, d.y));
        }`,
    side: THREE.BackSide, transparent: true, depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), cloudMat);
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  scene.add(dome);
  return dome;
}
