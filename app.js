// App shell: the render engine, the range ground, the sky, and a look-around camera at the
// firing point. Render frame (docs/conventions.md): x right, y up, -z downrange, origin on the
// ground at the firing point. Test hooks: window.__ready, __settled, __ordDebug(), __ordStep(n),
// __ordView(pos, target).
import * as THREE from 'three';
import { createRenderer, createEngine } from './render/engine.js';
import { addSun } from './render/lights.js';
import { addSky, addClouds, sunDirection } from './render/sky.js';
import { num } from './render/params.js';
import { buildTerrain } from './range/terrain.js';
import { buildProps } from './range/props.js';
import range from './data/range.js';
import { buildQF6 } from './gun/qf6pdr.js';
import gunData from './data/guns/qf6pdr.js';
import { load } from './data/load.js';
import { createShotFx } from './range/shotfx.js';
import { createSim } from './sim/sim.js';
import { createBus, EVENTS } from './sim/events.js';
import { trunnionRender } from './sim/frames.js';
import { PLACEHOLDER_ROUND, standardConditions } from './sim/defaults.js';
import { buildControls } from './ui/controls.js';
import { bindNumbers } from './ui/numbers.js';
import { toRad } from './ui/aim.js';
import { layout } from './ui/layout.js';

const canvas = document.getElementById('gl');
let renderer;
try { renderer = createRenderer(canvas); } catch (e) {
  document.getElementById('msg').textContent = 'This browser could not start WebGL.';
  throw e;
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 30000);
camera.position.set(0, 2.1, 6.5);
camera.rotation.order = 'YXZ';
let yaw = 0, pitch = -0.2;                    // radians; yaw 0 looks down the range (-z)
let userFov = null;                        // null until the user zooms; then degrees
const FOV_MIN = 8, FOV_MAX = 60, PITCH_MAX = 1.2;
const baseFov = (W, H) => (W / H < 1 ? 70 : 50);
const fovNow = () => userFov ?? baseFov(innerWidth, innerHeight);
function aim() { camera.rotation.set(pitch, yaw, 0); }
aim();

const sunDir = sunDirection(num('elev', 38), num('az', 200));
addSky(scene, renderer, sunDir);
const dome = addClouds(scene, sunDir, { cover: 0.52, offset: [4000, 9000] });
const lights = addSun(scene, sunDir, new THREE.Vector3(0, 0, -40), { half: 120, farDist: 400 });
const terrain = buildTerrain(scene);
const props = buildProps(scene, { range, groundAt: terrain.groundAt });

const gunSI = load(gunData, 'gun');
const gun = buildQF6(scene, gunSI, { trunnion: trunnionRender(range), mark: 'II' });
window.__gun = gun;
// The sim computes a shot at once; the card is told only when the shell lands on screen.
const display = createBus();
let held = [];
const fx = createShotFx(scene, terrain.groundAt, { onLand() { for (const [n, e] of held) display.emit(n, e); held = []; engine.invalidate(); } });
const sim = createSim({ range });
for (const n of [EVENTS.impact, EVENTS.shotResult]) sim.bus.on(n, (e) => held.push([n, e]));
const numbers = bindNumbers(display, document.getElementById('numbers'));
let metric = false, shotSeed = 1;
const unitsBtn = document.getElementById('units');
unitsBtn.addEventListener('click', () => {
  metric = !metric; numbers.setMetric(metric);
  unitsBtn.textContent = metric ? 'Units: m, m/s' : 'Units: yd, ft/s'; unitsBtn.setAttribute('aria-pressed', String(metric));
});
const controls = buildControls(document.getElementById('controls'), {
  onAim(a) { gun.setElevation(toRad(a.elev)); gun.setTraverse(toRad(a.trav)); engine.invalidate(); },
  onFire() {
    const a = controls.aim;
    held = []; numbers.clear();
    let trajectory;
    try { ({ trajectory } = sim.fire({ round: PLACEHOLDER_ROUND, elevation: toRad(a.elev), traverse: toRad(a.trav), conditions: standardConditions(), seed: shotSeed++, groundAtRender: terrain.groundAt })); } catch (err) { document.getElementById('msg').textContent = err.message; return; }
    document.getElementById('msg').textContent = '';
    fx.launch(trajectory, camera.position);
    engine.kick();
  },
});

const hooks = {
  update(dtMs) { return fx.update(dtMs, camera.position); },
  focusPoint: new THREE.Vector3(0, 1, -40),
  layoutCamera(W, H) {
    camera.aspect = W / H;
    camera.fov = userFov ?? baseFov(W, H);
  },
};
let engine;
engine = createEngine({ renderer, scene, camera, lights, hooks });

// HUD: place the range card with the shared layout maths; a small strip, top left.
const card = document.getElementById('card');
function placeCard() {
  const l = layout(innerWidth, innerHeight);
  document.body.dataset.mode = l.mode;
  const r = l.panels.card;
  card.style.left = r.x + 'px'; card.style.top = r.y + 'px';
  card.style.width = Math.min(r.w, 230) + 'px';
}

function setFov(f) {
  userFov = Math.max(FOV_MIN, Math.min(FOV_MAX, f));
  camera.fov = userFov; camera.updateProjectionMatrix();
  engine.invalidate();
}
function look(dyaw, dpitch) {
  const k = fovNow() / 50;                 // finer steps when zoomed in
  yaw -= dyaw * k; pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, pitch - dpitch * k));
  aim(); engine.invalidate();
}

// Pointers: one drags to look, two pinch to zoom. The engine keeps drawing while any is down.
const ptrs = new Map();
let pinch = 0;
const spread = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
canvas.addEventListener('pointerdown', (e) => {
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  engine.moving = true; canvas.setPointerCapture(e.pointerId); engine.kick();
  if (ptrs.size === 2) pinch = spread();
});
canvas.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p[0], dy = e.clientY - p[1];
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 1) look(dx * 0.004, dy * 0.004);
  else if (ptrs.size === 2) { const s = spread(); if (pinch > 0 && s > 0) setFov(fovNow() * pinch / s); pinch = s; }
});
const release = (e) => {
  ptrs.delete(e.pointerId);
  if (ptrs.size === 1) pinch = 0;
  if (ptrs.size === 0) { engine.moving = false; engine.hold(250); }
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); setFov(fovNow() * Math.exp(e.deltaY * 0.001)); engine.hold(250); }, { passive: false });
addEventListener('keydown', (e) => {
  const s = 0.05;
  if (e.key === 'ArrowLeft') look(-s, 0);
  else if (e.key === 'ArrowRight') look(s, 0);
  else if (e.key === 'ArrowUp') look(0, -s);
  else if (e.key === 'ArrowDown') look(0, s);
  else return;
  e.preventDefault(); engine.hold(250);
});
addEventListener('resize', () => { placeCard(); engine.resize(innerWidth, innerHeight); });

window.__ordDebug = () => engine.debug();
window.__ordFire = (elevMin = 0, travMin = 0) => { controls.set({ elev: elevMin, trav: travMin }); document.querySelector('.ctl-fire').click(); };
window.__ordStep = (n) => { engine.step(n); };
window.__ordView = (pos, tgt) => { camera.position.set(...pos); camera.lookAt(...tgt); dome.position.copy(camera.position); engine.invalidate(); };

dome.position.copy(camera.position);
placeCard();
engine.resize(innerWidth, innerHeight);
window.__ready = true;
