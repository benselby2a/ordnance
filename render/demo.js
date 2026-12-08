// A small scene that exercises the engine: a lit plane, shapes, sky, clouds, haze and
// shadows, plus one spinning box to prove moving objects don't smear under TAA and that
// the page stops drawing when nothing moves. Test hooks: window.__ready, __settled,
// __ordDebug(), __ordStep(n), __ordSpin(on), __ordView(pos, target).
import * as THREE from 'three';
import { createRenderer, createEngine } from './engine.js';
import { addSun } from './lights.js';
import { addSky, addClouds, sunDirection } from './sky.js';
import { makeLitMaterial } from './materials.js';
import { num } from './params.js';

const canvas = document.getElementById('gl');
let renderer;
try { renderer = createRenderer(canvas); } catch (e) {
  document.getElementById('msg').textContent = 'This browser could not start WebGL.';
  throw e;
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 30000);
camera.position.set(0, 2.2, 6);
let target = new THREE.Vector3(0, 1, -12);
camera.lookAt(target);

const sunDir = sunDirection(num('elev', 38), num('az', 200));
addSky(scene, renderer, sunDir);
const dome = addClouds(scene, sunDir, { cover: 0.52, offset: [4000, 9000] });
const lights = addSun(scene, sunDir, new THREE.Vector3(0, 0, -40), { half: 120, farDist: 400 });

const sand = makeLitMaterial({ color: 0xc9a77a, roughness: 0.95 });
const paint = makeLitMaterial({ color: 0x6b7a4a, roughness: 0.55 });
const steel = makeLitMaterial({ color: 0x8a8d90, roughness: 0.35, metalness: 0.8 });

const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), sand);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
scene.add(ground);

const add = (geo, mat, x, y, z) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
};
add(new THREE.BoxGeometry(2, 2, 2), paint, -4, 1, -14);
add(new THREE.CylinderGeometry(0.8, 0.8, 3, 32), steel, 3, 1.5, -18);
add(new THREE.SphereGeometry(1.2, 48, 24), paint, 0, 1.2, -30);
add(new THREE.BoxGeometry(6, 4, 0.4), steel, 8, 2, -60);
const spinner = add(new THREE.BoxGeometry(1.4, 1.4, 1.4), steel, 0, 1.2, -9);

let spinning = false;
const hooks = {
  focusPoint: spinner.position,
  layoutCamera(W, H) { camera.aspect = W / H; camera.fov = W / H < 1 ? 70 : 50; },
  update(dtMs) {
    if (!spinning) return false;
    spinner.rotation.y += dtMs * 0.004;
    spinner.rotation.x += dtMs * 0.0025;
    spinner.position.x = Math.sin(spinner.rotation.y * 0.5) * 2;
    return true;
  },
};
const engine = createEngine({ renderer, scene, camera, lights, hooks });
engine.setMovers([spinner], { centre: new THREE.Vector3(), half: new THREE.Vector3(1.2, 1.2, 1.2) });

// Dragging looks around; the engine keeps drawing while the pointer is down and a moment after.
let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; engine.moving = true; canvas.setPointerCapture(e.pointerId); engine.kick(); });
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  camera.rotation.order = 'YXZ';
  camera.rotation.y -= (e.clientX - drag[0]) * 0.004;
  camera.rotation.x = Math.max(-1.2, Math.min(1.2, camera.rotation.x - (e.clientY - drag[1]) * 0.004));
  drag = [e.clientX, e.clientY];
  engine.invalidate();
});
const release = () => { drag = null; engine.moving = false; engine.hold(250); };
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
addEventListener('keydown', (e) => { if (e.key === 's' || e.key === 'S') setSpin(!spinning); });
addEventListener('resize', () => engine.resize(innerWidth, innerHeight));

function setSpin(on) { spinning = on; engine.kick(); }
window.__ordDebug = () => ({ ...engine.debug(), spinning });
window.__ordStep = (n) => { engine.step(n); };
window.__ordSpin = setSpin;
window.__ordView = (pos, tgt) => { camera.position.set(...pos); camera.lookAt(...tgt); dome.position.copy(camera.position); engine.invalidate(); };

dome.position.copy(camera.position);
engine.resize(innerWidth, innerHeight);
window.__ready = true;
