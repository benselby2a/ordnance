// Camera views (task 2.L6): crew, target close-up and the gun's sight, with a short move between them,
// free look around the crew view, and the sight's graticule drawn over the picture.
// Render frame: x right, y up, -z downrange.
import { now } from '../ui/clock.js';
import * as THREE from 'three';
import { groupFrame, EL } from './groupframe.js';
import { nearestAllowed, gunOutline, nearClear } from './keepout.js';
import { graticule, markPixels, leadMarks } from '../gun/sight.js';

const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const wrap = (d) => { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

/** Yaw and pitch (YXZ order, looking down -z at zero) for a camera at `from` looking at `to`. */
export function lookAngles(from, to) {
  const d = new THREE.Vector3().subVectors(to, from);
  return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
}

/**
 * @param {{camera:THREE.PerspectiveCamera, gun:object, gunData:object, round:object, trunnion:{x:number,y:number,z:number},
 *          engine:{invalidate:()=>void}}} cfg
 */
export function createCameras({ camera, gun, gunData, round: round0, trunnion, engine, shellPose = () => false, shellClose = () => false, groundAt = () => 0 }) {
  let round = round0;
  const T = new THREE.Vector3(trunnion.x, trunnion.y, trunnion.z);
  const baseFov = (W, H) => (W / H < 1 ? 70 : 50);
  const presets = {
    crew: { pos: new THREE.Vector3(0, 2.1, 6.5), ...lookAngles(new THREE.Vector3(0, 2.1, 6.5), new THREE.Vector3(0, 0.9, 0)), yaw: 0, pitch: -0.2 },
  };
  let view = 'crew', s = { pos: presets.crew.pos.clone(), yaw: presets.crew.yaw, pitch: presets.crew.pitch, fov: null };   // fov null = the default for the window
  let impactPose = null;
  const shellP = new THREE.Vector3(), shellT = new THREE.Vector3();
  let tween = null, size = [innerWidth, innerHeight], userFov = null;
  const sightFovDeg = gunData.sight.fieldOfView * 180 / Math.PI;

  // ---- the graticule overlay, made on first use (a few flights to find the marks)
  let overlay = null, grat = null;
  function ensureOverlay() {
    if (overlay) return;
    overlay = document.createElement('canvas'); overlay.id = 'reticle'; overlay.setAttribute('aria-hidden', 'true');
    Object.assign(overlay.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', display: 'none' });
    document.body.insertBefore(overlay, document.getElementById('card'));
    if (!grat) grat = graticule(gunData, round);   // for the chosen round on a standard day, as a real sight is made
  }
  let leadYd = 1000, leadDone = 1000, sightK = 1;   // sightK: how far the telescope is zoomed in on its own picture (1 to 4 times)
  /** Wear on the glass: hairline scratches, chipped coating near the rim, rubbed haze and dust specks. Seeded, so it is the same every time. */
  function lensMarks(g, cx, cy, R) {
    let sd = 4242; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
    const pt = (rr, a) => [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip(); g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {   // rubbed haze patches, brighter where a light catches them
      const [x, y] = pt(R * (0.3 + 0.6 * rnd()), rnd() * 6.283), r = R * (0.12 + 0.18 * rnd()), gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(235,230,215,0.07)'); gr.addColorStop(1, 'rgba(235,230,215,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 16; i++) {   // scratches: short, thin, pale, with one or two a little bolder
      const [x, y] = pt(R * Math.sqrt(rnd()) * 0.95, rnd() * 6.283), a = rnd() * 3.14, len = R * (0.05 + 0.2 * rnd() * rnd() * 2), bend = (rnd() - 0.5) * 0.25, bold = i < 2;
      g.strokeStyle = `rgba(240,235,220,${bold ? 0.3 : 0.1 + 0.12 * rnd()})`; g.lineWidth = bold ? 1.3 : 0.7;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + bend) * len * 0.5, y + Math.sin(a + bend) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
    }
    for (let i = 0; i < 14; i++) {   // chips in the coating, crowded toward the rim: tiny ragged dark flecks with a pale edge
      const [x, y] = pt(R * (0.55 + 0.45 * Math.sqrt(rnd())), rnd() * 6.283), r = 0.8 + 2.4 * rnd() * rnd();
      g.beginPath();
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * 6.283, rr = r * (0.6 + 0.8 * rnd());
        k ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.closePath();
      g.fillStyle = 'rgba(12,11,8,0.42)'; g.fill(); g.strokeStyle = 'rgba(240,235,220,0.18)'; g.lineWidth = 0.6; g.stroke();
    }
    // dust
    for (let i = 0; i < 40; i++) {
      const [x, y] = pt(R * Math.sqrt(rnd()), rnd() * 6.283);
      g.fillStyle = `rgba(230,225,210,${0.06 + 0.1 * rnd()})`;
      g.beginPath();
      g.arc(x, y, 0.5 + rnd() * 0.9, 0, 6.283);
      g.fill();
    }
    g.restore();
  }
  function drawReticle() {
    if (!overlay) return;
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    overlay.width = Math.round(W * dpr); overlay.height = Math.round(H * dpr);
    const g = overlay.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.46;
    // the tube: everything outside a circle is dark
    g.fillStyle = 'rgba(8,8,6,0.94)'; g.beginPath(); g.rect(0, 0, W, H); g.arc(cx, cy, R, 0, Math.PI * 2, true); g.fill('evenodd');
    g.strokeStyle = 'rgba(15,14,10,.9)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    lensMarks(g, cx, cy, R);
    if (!grat) grat = graticule(gunData, round);
    if (leadYd !== leadDone) { grat.lead = leadMarks(gunData, round, leadYd); leadDone = leadYd; }   // the lead marks are for the range the gun is laid for
    const px = markPixels(grat, camera.fov * Math.PI / 180, H);
    g.strokeStyle = 'rgba(10,10,8,.92)'; g.fillStyle = 'rgba(10,10,8,.95)'; g.lineWidth = 1.4; g.font = '11px "Courier New", monospace'; g.textBaseline = 'middle';
    g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();   // crosshair
    let lastLabel = -99;
    for (const m of px.range) {   // range marks below the crosshair: lay the target on the mark for that range
      if (m.y > R) continue;
      const long = m.y >= 26 && m.y - lastLabel >= 16;        // label only marks clear of the lead ticks and of each other, so no text overlaps
      g.beginPath(); g.moveTo(cx - (long ? 9 : 5), cy + m.y); g.lineTo(cx + (long ? 9 : 5), cy + m.y); g.stroke();
      if (long) { g.textAlign = 'left'; g.fillText(String(m.yd), cx + 13, cy + m.y); lastLabel = m.y; }
    }
    let lastX = -99;
    for (const m of px.lead) {   // lead marks along the horizontal line, both sides; a label only where it has room
      for (const sgn of [-1, 1]) { const x = cx + sgn * m.x; if (Math.abs(sgn * m.x) > R) continue; g.beginPath(); g.moveTo(x, cy - 7); g.lineTo(x, cy + 7); g.stroke(); }
      if (m.x < R && m.x - lastX >= 30) { g.textAlign = 'center'; g.fillText(String(m.mph), cx + m.x, cy - 15); lastX = m.x; }
    }
  }

  const shake = { x: 0, y: 0, rot: 0 };   // set each frame by the muzzle effects
  const CLEAR = 0.45;   // the camera never goes nearer the ground than this (m)
  function keepAbove() { if (view === 'sight') return; const g = groundAt(s.pos.x, s.pos.z); if (s.pos.y < g + CLEAR) s.pos.y = g + CLEAR; }
  function apply() {
    keepAbove();
    camera.position.set(s.pos.x + shake.x, s.pos.y + shake.y, s.pos.z); camera.rotation.order = 'YXZ'; camera.rotation.set(s.pitch + shake.y * 0.3, s.yaw + shake.x * 0.3, shake.rot);
    const f = tween?.fov ?? tween?.from.fov ?? s.fov ?? userFov ?? baseFov(size[0], size[1]);
    if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
  }

  // the target view stands back far enough that the whole target (a sphere of `radius` round `at`) fits the picture, whatever the screen shape
  function refit(ease = 1) {
    const P = impactPose; if (!P) return;
    const v = 40 * Math.PI / 180, aspect = size[0] / Math.max(1, size[1]), h = 2 * Math.atan(Math.tan(v / 2) * aspect);
    if (P.group) {   // several targets: high up, looking down on them (views/groupframe.js)
      const F = groupFrame(P.group, P.along.toArray(), { h: Math.tan(h / 2), v: Math.tan(v / 2) }), to = new THREE.Vector3(...F.at); P.off = P.at.distanceTo(to) + Math.abs(P.fit - F.fit);
      P.at.lerp(to, ease); P.fit += (F.fit - P.fit) * ease;
      P.pos.copy(P.at).addScaledVector(P.along, P.fit * Math.cos(EL)); P.pos.y += P.fit * Math.sin(EL); Object.assign(P, lookAngles(P.pos, P.at)); return;
    }
    P.fit = Math.max(2.5, P.radius * 0.82 / Math.sin(Math.min(v, h) / 2));
    P.pos.copy(P.at).addScaledVector(P.along, P.fit); P.pos.y += 0.9;
    Object.assign(P, lookAngles(P.pos, P.at));
  }
  // Orbit: in the crew view the camera circles the gun, in the impact view it circles the hole, and it always looks at that point.
  const crewCentre = new THREE.Vector3(T.x, 0.85, T.z + 0.3);
  const orbitCentre = () => (view === 'impact' && impactPose ? impactPose.at : crewCentre);
  // the crew view stays outside a shell round the gun (views/keepout.js); `want` is how far out the person asked to be, so the camera comes back in once there is room
  let want = null, room = Infinity; const _mz = new THREE.Vector3();
  function hold(dir, r) {
    const min = nearestAllowed(crewCentre.toArray(), dir.toArray(), gunOutline(T.x, T.z, gun.muzzle(_mz), gun.parts.top.rotation.y), 0.6);
    room = Math.max(r, min) - min; return Math.max(r, min);
  }
  function holdNow() {   // put the camera back outside the shell if it is inside
    const off = s.pos.clone().sub(crewCentre), r = off.length() || 1, k = hold(off.divideScalar(r), r);
    if (k > r + 1e-4) { s.pos.copy(crewCentre).addScaledVector(off, k); return true; } return false;
  }
  const shellOff = { yaw: 0, pitch: 0 };   // looking round from the shell in flight
  let auto = false, autoT = 0, autoT0 = 0;   // auto: the camera circles what it is looking at (a replay, after the shell lands)
  let onChange = null; const changed = () => { if (onChange) onChange(); };
  function orbit(dyaw, dpitch, quiet = false) {
    const C = orbitCentre(), off = s.pos.clone().sub(C); let r = off.length() || 1;
    let az = Math.atan2(off.x, off.z) - dyaw * 1.5, el = Math.asin(Math.max(-1, Math.min(1, off.y / r))) + dpitch * 1.5;
    const minY = groundAt(C.x, C.z) + 0.35, elMin = Math.asin(Math.max(-1, Math.min(1, (minY - C.y) / r)));
    el = Math.max(Math.min(elMin, 0), Math.min(1.45, el)); if (C.y + r * Math.sin(el) < minY) el = elMin;   // never under the ground
    if (view === 'crew') { want ??= r; r = hold(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), want); }
    s.pos.set(C.x + r * Math.sin(az) * Math.cos(el), C.y + r * Math.sin(el), C.z + r * Math.cos(az) * Math.cos(el));
    keepAbove(); const a = lookAngles(s.pos, C); s.yaw = a.yaw; s.pitch = a.pitch; tween = null; apply(); engine.invalidate(); if (!quiet) changed();
  }

  const panLift = (a, b) => Math.min(40, 0.04 * a.distanceTo(b));   // a long pan rises over the ground between, rather than cutting through a rise

  const api = {
    get view() { return view; },
    get fov() { return camera.fov; },
    /** True when the crew camera is close to the gun, so nearer things must be drawn. */
    get closeToGun() { return view === 'crew' && room < 1.2; },
    /** The clipping distance (m) for where the camera is: `far` when it can be, less when it is so low that the bottom of the picture would be cut open under the ground. */
    nearOverGround(far, least) {
      camera.updateMatrixWorld(); const e = camera.matrixWorld.elements;
      const eye = { pos: camera.position.toArray(), right: [e[0], e[1], e[2]], up: [e[4], e[5], e[6]], ahead: [-e[8], -e[9], -e[10]], tan: Math.tan(camera.fov * Math.PI / 360), aspect: camera.aspect };
      return nearClear(eye, groundAt, far, least);
    },
    locked: false, menuLock: false,
    /** Circle slowly round the crew or target view, or stop. */
    autoOrbit(on) { auto = !!on; autoT = autoT0 = now(); if (on) engine.invalidate(); },
    /** Called after the person moves the camera (drag, wheel, pinch, keys): to remember where it is. */
    set onChange(fn) { onChange = fn; },
    /** Where the camera stands in the crew view (null in the others), to be remembered. */
    getPose() { return view === 'crew' ? { view, pos: s.pos.toArray(), yaw: s.yaw, pitch: s.pitch, fov: userFov } : null; },
    setPose(p) {
      if (!p || p.view !== view || !Array.isArray(p.pos) || !p.pos.every(Number.isFinite) || !Number.isFinite(p.yaw) || !Number.isFinite(p.pitch)) return;
      tween = null;
      s.pos.fromArray(p.pos);
      s.yaw = p.yaw;
      s.pitch = p.pitch;
      if (Number.isFinite(p.fov)) { userFov = p.fov; s.fov = p.fov; }
      want = null;
      holdNow();
      apply();
      engine.invalidate();
    },
    resize(W, H) { size = [W, H]; apply(); if (view === 'sight') drawReticle(); },
    /** A fixed shot from `pos` looking at `at` (a cut to a camera angle, e.g. on the gun as it fires). */
    lookFrom(pos, at, fov = 45, name = 'fire') {
      if (view === 'sight') { gun.setSightView?.(false); if (overlay) overlay.style.display = 'none'; }
      view = name; auto = false; tween = null; s.pos.copy(pos); const a = lookAngles(pos, at); s.yaw = a.yaw; s.pitch = a.pitch; s.fov = fov; userFov = null; apply(); engine.invalidate();
    },
    /** Pan smoothly to a fixed shot (lookFrom, but travelling there), over `dur` ms. */
    panTo(pos, at, fov, dur, name = 'fire') {
      const from = { pos: s.pos.clone(), yaw: s.yaw, pitch: s.pitch, fov: camera.fov };
      view = name; auto = false; s.fov = fov; userFov = null;
      tween = { from, to: { pos: pos.clone(), ...lookAngles(pos, at), fov }, t0: now(), dur, lift: panLift(from.pos, pos) }; engine.invalidate();
    },
    /** True while the camera is travelling between views. */
    get panning() { return !!tween; },
    /** Move to a view. */
    setView(name, instant = false, force = false, dur = 0) {
      if (api.menuLock) return;   // the start menu's fixed background shot: nothing else may move the camera while it is up
      if (name === view && !tween && !force) return;
      if (name !== 'impact' && name !== 'crew') auto = false;
      if (name === 'impact' && !impactPose) return;   // nothing to look at yet: stay where we are
      const was = view; view = name; want = null; room = Infinity;
      if (was === 'sight') gun.setSightView?.(false);
      if (was === 'sight' && overlay) overlay.style.display = 'none';
      if (name === 'sight') {
        tween = null; gun.setSightView?.(true); ensureOverlay(); overlay.style.display = 'block'; s.fov = sightFovDeg / sightK; userFov = null; api.followSight(); drawReticle();
        engine.invalidate(); return;
      }
      if (name === 'impact') {   // close in on the last armour hit, if there was one
        if (!impactPose) { view = was; return; }
        refit();
        s.fov = 40; userFov = null; const from = { pos: s.pos.clone(), yaw: s.yaw, pitch: s.pitch, fov: camera.fov };
        tween = { from, to: { pos: impactPose.pos.clone(), yaw: impactPose.yaw, pitch: impactPose.pitch, fov: 40 }, t0: now(), dur: dur || 900 };
        if (instant) { Object.assign(s, { pos: impactPose.pos.clone(), yaw: impactPose.yaw, pitch: impactPose.pitch }); tween = null; apply(); }
        engine.invalidate(); return;
      }
      if (name === 'shell') { tween = null; shellOff.yaw = shellOff.pitch = 0; s.fov = 45; apply(); engine.invalidate(); return; }   // stays where it is until a shell flies
      const p = presets[name], from = { pos: s.pos.clone(), yaw: s.yaw, pitch: s.pitch, fov: camera.fov };
      s.fov = null; userFov = null;
      const target = { pos: p.pos.clone(), yaw: p.yaw, pitch: p.pitch, fov: baseFov(size[0], size[1]) };
      if (instant || was === 'sight') { Object.assign(s, { pos: target.pos, yaw: target.yaw, pitch: target.pitch }); apply(); }
      else tween = { from, to: target, t0: now(), dur: dur || 650, lift: dur ? panLift(from.pos, target.pos) : 0 };
      engine.invalidate();
    },
    /** Where the close-up camera stands after an armour hit: `at` the hit point, `along` the plate normal (render frame). */
    setImpact(at, along, radius = 2) { impactPose = { at: at.clone(), along: along.clone(), radius, pos: new THREE.Vector3(), yaw: 0, pitch: 0, fit: 1 }; refit(); },
    /** What the depth of field should keep sharp in the views that look at something: the hit, or the shell. */
    get focusTarget() { return view === 'impact' && impactPose ? impactPose.at : view === 'shell' ? shellT : null; },
    clearImpact() { impactPose = null; },
    /** True while the target view takes in a group of targets, which drive apart and together. */
    get onGroup() { return !!impactPose?.group; },
    /** The target view for several targets, `pts` their middles, from the side `along`. */
    setGroup(pts, along) { impactPose = { group: pts.map((p) => p.toArray()), at: new THREE.Vector3(), along: along.clone(), radius: 0, pos: new THREE.Vector3(), yaw: 0, pitch: 0, fit: 1 }; refit(); },
    /** The group is at `pts` now: ease after it by the share `k`, from whichever side the player has turned to. True while there is some way to go. */
    frameGroup(pts, k) {
      const P = impactPose; if (!P?.group) return false;
      const old = P.at.clone(), fit = P.fit, move = (p) => p.sub(old).multiplyScalar(P.fit / fit).add(P.at);
      P.group = pts.map((p) => p.toArray()); refit(k); if (view !== 'impact') return false;
      if (tween) move(tween.to.pos); else { move(s.pos); keepAbove(); Object.assign(s, lookAngles(s.pos, P.at)); apply(); }
      return P.off > 0.05;
    },
    /** The target moved by `d` (render frame): cameras that show it move with it, so a moving target stays where it was in the picture. The crew view, the sight and the shell camera do not follow. */
    followTarget(d) {
      if (impactPose?.group) { if (view === 'impact') return; }   // framed as a whole instead (frameGroup)
      else if (impactPose) { impactPose.at.add(d); impactPose.pos.add(d); }
      if (view === 'crew' || view === 'sight' || view === 'shell') return;
      if (tween) { tween.to.pos.add(d); tween.from.pos.add(d); } else { s.pos.add(d); apply(); }
    },
    get hasImpact() { return !!impactPose; },
    /** Free look (not in the sight). */
    look(dyaw, dpitch) {
      if (view === 'menu') return;
      if (view === 'sight' || api.locked) return;
      if (view === 'shell') { shellOff.yaw -= dyaw * 1.2; shellOff.pitch = Math.max(-1.3, Math.min(1.3, shellOff.pitch - dpitch * 1.2)); apply(); engine.invalidate(); return; }
      if (view === 'crew' || (view === 'impact' && impactPose)) return orbit(dyaw, dpitch);
      const k = camera.fov / 50; s.yaw -= dyaw * k; s.pitch = Math.max(-1.2, Math.min(1.2, s.pitch - dpitch * k)); apply(); engine.invalidate();
    },
    /** The sight's zoom: 1 is the telescope's own field of view, up to 4 times closer. */
    get sightZoom() { return sightK; },
    onSightZoom: null,
    setSightZoom(k) { sightK = Math.max(1, Math.min(4, k)); api.onSightZoom?.(sightK); if (view === 'sight') { s.fov = sightFovDeg / sightK; apply(); drawReticle(); engine.invalidate(); } },
    zoom(factor) {
      if (api.locked || view === 'menu') return;
      if (view === 'sight') return api.setSightZoom(sightK / factor);
      if (view === 'crew' || (view === 'impact' && impactPose)) {   // orbit views: zooming moves the camera in and out
        const C = orbitCentre(), off = s.pos.clone().sub(C), r = view === 'crew' ? (want = hold(off.clone().normalize(), Math.min(25, off.length() * factor))) : Math.max(impactPose.fit * 0.55,
          Math.min(impactPose.fit * 1.6, off.length() * factor));
        s.pos.copy(C).addScaledVector(off.normalize(), r); apply(); engine.invalidate(); changed(); return;
      } userFov = Math.max(8, Math.min(60, camera.fov * factor)); s.fov = userFov; apply(); engine.invalidate(); changed(); },
    /** In the sight the camera sits at the eyepiece and looks along the telescope. */
    followSight() {
      gun.group.updateMatrixWorld(true);
      const { pos, dir } = gun.sightPose();
      s.pos.copy(pos); const a = lookAngles(new THREE.Vector3(), dir); s.yaw = a.yaw; s.pitch = a.pitch; apply();
    },
    /** Per frame: the tween, and the sight following the gun. True while moving. */
    update() {
      let moving = false;
      if (tween) {
        const k = Math.min(1, (now() - tween.t0) / tween.dur), e = ease(k), { from, to } = tween;
        s.pos.lerpVectors(from.pos, to.pos, e); s.yaw = from.yaw + wrap(to.yaw - from.yaw) * e; s.pitch = lerp(from.pitch, to.pitch, e);
        s.pos.y += (tween.lift || 0) * Math.sin(Math.PI * e); tween.fov = lerp(from.fov, to.fov, e); apply();   // apply() sets the lens
        if (k >= 1) tween = null; else moving = true;
      }
      if (auto && !tween && (view === 'impact' || view === 'crew')) {
        const t = now(), dt = Math.min(0.1, (t - autoT) / 1000);
        autoT = t;
        if (t - autoT0 > 45000) auto = false;   /* it circles for 45 s, then holds still */ else { orbit(-0.22 * dt, 0, true); moving = true; }
      }
      if (view === 'crew' && !tween && holdNow()) { apply(); moving = true; }   // the barrel swung toward the camera
      if (view === 'sight') { api.followSight(); moving = moving || false; }
      else if (view === 'shell' && shellPose(shellP, shellT)) {   // ride behind the shell while it flies
        tween = null; s.pos.copy(shellP); const a = lookAngles(shellP, shellT); s.yaw = a.yaw + shellOff.yaw; s.pitch = a.pitch + shellOff.pitch;
        // a replay's close view: narrow the lens so the shell is about half the width of the screen, whatever the shape of the screen
        s.fov = shellClose() ? Math.max(10, Math.min(60, 2 * Math.atan(Math.tan(12.5 * Math.PI / 180) / Math.max(0.3, camera.aspect)) * 180 / Math.PI)) : 45; apply(); moving = true;
      }
      return moving;
    },
    /** A small camera shake (metres, metres, radians) from the blast; it is gone when all three are 0. */
    setShake(x, y, rot) { shake.x = x; shake.y = y; shake.rot = rot; apply(); },
    sightActive: () => view === 'sight',
    /** The round in the chamber: the graticule is made for it. */
    /** The range (yd) the gun is laid for: the sight's lead marks are drawn for it. */
    setLeadRange(yd) { yd = Math.max(200, Math.min(2000, Math.round(yd / 25) * 25)); if (yd !== leadYd) { leadYd = yd; if (view === 'sight') drawReticle(); } },
    setRound(r) { if (r !== round) { round = r; grat = null; leadDone = -1; if (view === 'sight') { ensureOverlay(); drawReticle(); } } },
    /** Redraw the graticule (after a resize). */
    redraw: drawReticle,
  };
  return api;
}
