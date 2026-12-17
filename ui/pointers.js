// Pointers: a drag on the handwheels turns them, on the breech lever works it, in the sight lays finely, anywhere else looks round; two fingers pinch.
// Moved out of app.js. `d.aimNow` and `d.inReplay` are getters, because they change while the game runs.
import * as THREE from 'three';
import { angleDelta, wheelToDegrees, leverDrag } from '../drill/gesturemath.js';

export function createPointers(d) {
  const { canvas, camera, cams, engine, gun, gunSI, drill, layGun, moveBreech, setBreech, runStep, placeCard } = d;
  // ---- pointers: a drag on the handwheels turns them, on the breech lever works it, in the sight lays finely,
  // anywhere else looks around; two fingers pinch to zoom. The engine keeps drawing while any is down.
  const ptrs = new Map(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let pinch = 0, gesture = null;
  const spread = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld(true); ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects([gun.parts.elevHit, gun.parts.travHit, gun.parts.leverHit], false);
    return hits.length ? hits[0].object.userData.hit : null;
  }
  function screenOf(obj) {
    const v = new THREE.Vector3(); obj.updateWorldMatrix(true, false); obj.getWorldPosition(v); v.project(camera);
    const r = canvas.getBoundingClientRect(); return [r.left + (v.x * 0.5 + 0.5) * r.width, r.top + (-v.y * 0.5 + 0.5) * r.height];
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (cams.view === 'menu') return;   // behind the start menu the picture is a fixed shot: a swipe near the menu must not turn it
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    engine.moving = true; canvas.setPointerCapture(e.pointerId); engine.kick();
    if (ptrs.size === 2) { if (gesture?.type === 'lever') moveBreech(gesture.open ? 1 : 0, 0.2); pinch = spread(); gesture = null; return; }
    const hit = cams.view === 'sight' || d.inReplay ? null : pick(e);   // in a replay the gun's controls are dead: a drag only looks round
    if (hit === 'elev' || hit === 'trav') {
      const c = screenOf(hit === 'elev' ? gun.parts.elevHandwheel : gun.parts.travHandwheel);
      gesture = { type: 'wheel', which: hit, c, a: Math.atan2(e.clientY - c[1], e.clientX - c[0]) };
    } else if (hit === 'lever') gesture = { type: 'lever', y0: e.clientY, open: drill.state.breech === 'open' };
    else gesture = { type: cams.view === 'sight' ? 'lay' : 'look' };
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) { const s = spread(); if (pinch > 0 && s > 0) cams.zoom(pinch / s); pinch = s; return; }
    if (!gesture) return;
    if (gesture.type === 'wheel') {
      const a = Math.atan2(e.clientY - gesture.c[1], e.clientX - gesture.c[0]), turn = angleDelta(gesture.a, a); gesture.a = a;
      const turns = gesture.which === 'elev' ? gunSI.handwheels.elevation.turnsPerDegree : gunSI.handwheels.traverse.turnsPerDegree;
      const minutes = wheelToDegrees(turn, turns) * 60;
      layGun(gesture.which === 'elev' ? { ...d.aimNow, elev: d.aimNow.elev + minutes } : { ...d.aimNow, trav: d.aimNow.trav + minutes }, false);
    } else if (gesture.type === 'lever') {
      gesture.dy = e.clientY - gesture.y0; setBreech(leverDrag(gesture.dy, gesture.open).pos); engine.invalidate();
    } else if (gesture.type === 'lay') {
      layGun({ elev: d.aimNow.elev - dy * 0.25, trav: d.aimNow.trav + dx * 0.25 }, false);
    } else cams.look(dx * 0.004, dy * 0.004);
  });
  const release = (e) => {
    ptrs.delete(e.pointerId);
    if (gesture?.type === 'lever') {
      const r = leverDrag(gesture.dy ?? 0, gesture.open);
      if (!r.release || !runStep(r.release)) moveBreech(gesture.open ? 1 : 0, 0.2);   // a refused step puts the lever back
    }
    if (ptrs.size === 1) pinch = 0;
    if (ptrs.size === 0) { gesture = null; engine.moving = false; engine.hold(250); }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); cams.zoom(Math.exp(e.deltaY * 0.001)); engine.hold(250); }, { passive: false });
  addEventListener('keydown', (e) => {
    const s = 0.05;
    if (e.key === 'ArrowLeft') cams.look(-s, 0); else if (e.key === 'ArrowRight') cams.look(s, 0);
    else if (e.key === 'ArrowUp') cams.look(0, -s); else if (e.key === 'ArrowDown') cams.look(0, s);
    else return;
    e.preventDefault(); engine.hold(250);
  });
  addEventListener('resize', () => { placeCard(); engine.resize(innerWidth, innerHeight); cams.redraw(); });
  return { screenOf };
}
