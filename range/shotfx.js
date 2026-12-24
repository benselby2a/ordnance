// Shell and impact markers (task 1.C6): a tracer that plays a trajectory back by time, a faint path
// line, a dust puff and a ground ring at the impact. Draw-only-when-needed: update() returns true
// while anything is still moving, so the engine keeps drawing exactly that long.
// Playback reads only a trajectory (render frame: t, pos) from the sim; it never touches sim state.
import * as THREE from 'three';
import { smokeTexture } from './firetex.js';
import { look, billowTexture, flickerTexture } from './firelook.js';
import { buildShell, sabotPetals } from './shell3d.js';
import { sparkTexture, dotTexture } from './sparktex.js';
import { FX, FXTEX } from '../render/params.js';

const PUFF_N = Math.round(36 * FX), PUFF_S = 3.2;   // particles, seconds of life

/** @param {THREE.Scene} scene @param {(x:number,z:number)=>number} groundAt */
export function createShotFx(scene, groundAt, { onLand } = {}) {
  const group = new THREE.Group(); scene.add(group);
  const own = [];
  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffa040, toneMapped: false, transparent: true, depthWrite: false }); tracerMat.userData.air = true; own.push(tracerMat);
  const tracer = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), tracerMat); own.push(tracer.geometry);
  tracer.visible = false; group.add(tracer);
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  haloMat.userData.air = true;
  own.push(haloMat);
  const halo = new THREE.Mesh(tracer.geometry, haloMat); halo.visible = false; group.add(halo);   // a soft glow round the tracer, so it reads through the sight
  let narrow = false, chase = false;   // chase: the follow camera behind the shell outside a replay: the shell is drawn larger and glowing so it can be found   // the sight's narrow view
  // the shell itself: a lathe-turned model per round, turned to face its flight and spun about its axis
  let hideNear = 0; const shells = {}; let shellKind = 'ap', shellObj = null, spinRate = 180; const _d = new THREE.Vector3(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  const showShell = (kind) => {
    shellObj = shells[kind] ??= buildShell(kind);
    if (!shellObj.group.parent) { group.add(shellObj.group); own.push(shellObj); }
    for (const o of Object.values(shells)) o.group.visible = false;
    shellObj.group.visible = true;
  };
  // APDS in a replay: the three sabot petals start on the dart and peel away from it as it leaves the barrel, then are handed on to fall
  let muzzleAt = null;   // where the muzzle was as the shot was fired: the flight starts back at the trunnions, so the shell is not drawn until it is out of the barrel
  let peel = null, peelSet = null; const _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _v = new THREE.Vector3();
  const PEEL_M = 4;   // metres of travel over which they come away
  function startPeel(onSabot) {
    peelSet ??= (() => { const mat = new THREE.MeshStandardMaterial({ color: 0x6a6d70, metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide }); own.push(mat);
      return sabotPetals().map((q) => { own.push(q.geometry); const m = new THREE.Mesh(q.geometry, mat); m.castShadow = true; return { m, centre: q.centre, dir: q.dir }; }); })();
    for (const it of peelSet) { it.m.visible = true; it.m.position.copy(it.centre); it.m.rotation.set(0, 0, 0); it.m.scale.setScalar(1); shellObj.spinNode.add(it.m); }
    shellObj.sabot.slice(3).forEach((m) => { m.visible = true; });   // the driving band, whole until the petals part
    peel = { onSabot };
  }
  /** out: metres the shell's base is past the muzzle. The sabot stays shut round the dart in the barrel and until it is well clear. */
  function stepPeel(out, speed, fwd) {
    const u = Math.max(0, Math.min(1, (out - 0.3) / PEEL_M)), e = u * u * (3 - 2 * u);
    if (u > 0) shellObj.sabot.forEach((m) => { m.visible = false; });   // the band breaks up as they open
    for (const it of peelSet) {
      it.m.position.copy(it.centre).addScaledVector(it.dir, 0.8 * e);
      it.m.position.y -= 0.2 * e;   // the air holds them back
      it.m.quaternion.setFromAxisAngle(_v.set(it.dir.z, 0, -it.dir.x), 1.1 * e);   // they hinge outward
      it.m.scale.setScalar(1 + 4 * e);
    }
    if (u < 1) return;
    const list = peelSet.map((it) => {
      it.m.updateWorldMatrix(true, false); const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), sc = new THREE.Vector3();
      it.m.matrixWorld.decompose(pos, quat, sc);
      const out = it.dir.clone().transformDirection(shellObj.spinNode.matrixWorld);
      return { pos, quat, scale: sc.x, out, fwd: fwd.clone(), speed };
    });
    for (const it of peelSet) { it.m.visible = false; shellObj.spinNode.remove(it.m); }
    const cb = peel.onSabot; peel = null; cb?.(list);
  }
  // a shock ring: the blast front racing outwards along the ground
  const shockMat = new THREE.MeshBasicMaterial({ color: 0xfff0d0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  own.push(shockMat);
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), shockMat); own.push(shock.geometry);
  shock.rotation.x = -Math.PI / 2; shock.visible = false; group.add(shock); let shockAge = -1, shockR = 1;

  const pathMat = new THREE.LineBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.35, depthWrite: false }); own.push(pathMat);
  let path = null;

  const ringMat = new THREE.MeshBasicMaterial({ color: 0xb3261e, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }); own.push(ringMat);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), ringMat); own.push(ring.geometry);
  ring.rotation.x = -Math.PI / 2; ring.visible = false; group.add(ring);

  const puffGeo = new THREE.BufferGeometry(); own.push(puffGeo);
  const puffPos = new Float32Array(PUFF_N * 3), puffVel = new Float32Array(PUFF_N * 3);
  puffGeo.setAttribute('position', new THREE.BufferAttribute(puffPos, 3));
  // a soft round sprite, computed here so no image file is needed
  const N = 32 * FXTEX, px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2, a = Math.max(0, 1 - d), i = 4 * (y * N + x);
    px[i] = px[i + 1] = px[i + 2] = 255; px[i + 3] = Math.round(255 * a * a * (3 - 2 * a));
  }
  const sprite = new THREE.DataTexture(px, N, N); sprite.minFilter = sprite.magFilter = THREE.LinearFilter; sprite.needsUpdate = true; own.push(sprite);
  const smokeSprite = smokeTexture(13), flicker = flickerTexture(17), billows = [billowTexture(13), billowTexture(29)]; own.push(smokeSprite, flicker, ...billows);
  const puffMat = new THREE.PointsMaterial({ map: smokeSprite, color: 0xb89a70, size: 1, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false }); own.push(puffMat);   // thin dust: no depth (see docs/conventions.md, Depth)
  const puff = new THREE.Points(puffGeo, puffMat); puff.frustumCulled = false; puff.visible = false; group.add(puff);

  // trace: every earlier shot stays as a ribbon, the latest vivid and thick, older ones thinner and fainter
  let trace = false; const history = [];
  const KEEP = 5, recent = [];   // the last few flights are remembered even with trace off, so switching it on shows them
  const START = 45.72;   // the trace begins 50 yd from the gun
  const startOf = (P) => { const n = P.length / 3; for (let i = 1; i < n; i++) if (Math.hypot(P[3 * i] - P[0], P[3 * i + 1] - P[1], P[3 * i + 2] - P[2]) >= START) return i; return n; };
  const ribbonGeo = (pts) => {   // a four-sided tube along the path; its width is set in the vertex shader from the distance to the camera, so it stays a thin line however near or far you are
    const n = pts.length / 3, SEG = 4, pos = new Float32Array(n * SEG * 3), off = new Float32Array(n * SEG * 3), idx = [];
    for (let i = 0; i < n; i++) for (let s = 0; s < SEG; s++) {
      const a = s * Math.PI / 2, o = (i * SEG + s) * 3; pos[o] = pts[3 * i]; pos[o + 1] = pts[3 * i + 1]; pos[o + 2] = pts[3 * i + 2];
      off[o] = Math.cos(a); off[o + 1] = Math.sin(a); off[o + 2] = Math.cos(a) * 0.5;
    }
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < SEG; s++) { const a = i * SEG + s, b = i * SEG + (s + 1) % SEG, c = a + SEG, d = b + SEG; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('off', new THREE.BufferAttribute(off, 3)); g.setIndex(idx); return g;
  };
  const fovU = { value: 1 };   // the ribbons stay a thin line: their width follows the field of view, so they are not fat through the sight
  const ribbonMat = (colour, opacity, k) => {
    const m = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), uK = { value: k }; m.userData.k = uK;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uK = uK; sh.uniforms.uFov = fovU;
      sh.vertexShader = 'attribute vec3 off;\nuniform float uK;\nuniform float uFov;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        'vec3 transformed = vec3(position);\n{ float d = length((modelViewMatrix * vec4(position, 1.0)).xyz); transformed += off * uK * max(uFov, 0.25) * (0.002 + 0.0012 * d); }');
    };
    return m;
  };
  const decim = (P, Tt) => {
    const n = P.length / 3, step = Math.max(1, Math.floor(n / 90)), out = [], ts = [];
    for (let i = startOf(P); i < n; i += step) { out.push(P[3 * i], P[3 * i + 1], P[3 * i + 2]); ts.push(Tt[i]); }
    if (startOf(P) < n) { out.push(P[3 * n - 3], P[3 * n - 2], P[3 * n - 1]); ts.push(Tt[n - 1]); }
    return { out, ts };
  };
  const clearHistory = () => { for (const h of history) { group.remove(h.mesh); h.mesh.geometry.dispose(); h.mesh.material.dispose(); } history.length = 0; };
  const restyle = () => history.forEach((h, i) => {
    const newest = i === history.length - 1, age = history.length - 1 - i;
    h.mesh.material.userData.k.value = newest ? 1 : 0.6;
    h.mesh.material.opacity = newest ? 0.95 : Math.max(0.1, 0.35 - 0.05 * age);
    h.mesh.material.color.setHex(newest ? 0xffe14a : 0xffb866);
  });
  const addTrace = (P, Tt, cam) => {
    const d = decim(P, Tt), pts = d.out; if (pts.length < 6) return;
    const mesh = new THREE.Mesh(ribbonGeo(pts), ribbonMat(0xffe14a, 0.95, 1));
    mesh.frustumCulled = false;
    group.add(mesh);
    let trim = pts.length / 3;
    {
      const n = trim, e = pts.length - 3;
      while (trim > 2 && Math.hypot(pts[3 * (trim - 1)] - pts[e], pts[3 * (trim - 1) + 1] - pts[e + 1], pts[3 * (trim - 1) + 2] - pts[e + 2]) < 20) trim--;
    }
    history.push({ mesh, pts, ts: d.ts, trim, cam: cam.clone() });
    while (history.length > KEEP) { const h = history.shift(); group.remove(h.mesh); h.mesh.geometry.dispose(); h.mesh.material.dispose(); }
    restyle();
  };
  // the path is drawn only as far as the shell has flown, so it trails the shell and never runs ahead of it
  const reveal = (t, whole) => {
    if (path && traj) {
      const T = traj.t;
      let k = T.length;
      if (!whole) { k = 0; while (k < T.length && T[k] <= t) k++; k = Math.max(2, k); }
      const a = Math.min(startOf(traj.pos), k);
      path.geometry.setDrawRange(a, Math.max(0, k - a));
    }
    for (const o of history) if (!o.live) o.mesh.geometry.setDrawRange(0, Math.max(0, (narrow ? o.trim : o.ts.length) - 1) * 24);   // older flights: whole, or short of the target through the sight
    const h = history[history.length - 1];
    // through the sight the last 20 m of the trace is left off, so the line never runs across the target
    if (h && traj && h.live) {
      let k = h.ts.length;
      if (!whole) { k = 0; while (k < h.ts.length && h.ts[k] <= t) k++; }
      if (narrow) k = Math.min(k, h.trim);
      h.mesh.geometry.setDrawRange(0, Math.max(0, k - 1) * 24);
    }
  };
  let traj = null, clock = 0, puffAge = -1, puffBase = 1, flying = false;
  const at = new THREE.Vector3();
  const upN = new THREE.Vector3(0, 1, 0);

  function sampleAt(t) {   // linear interpolation along the stored samples
    const T = traj.t, P = traj.pos; let lo = 0, hi = T.length - 1;
    if (t >= T[hi]) return at.set(P[3 * hi], P[3 * hi + 1], P[3 * hi + 2]);
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; }
    const f = (t - T[lo]) / (T[hi] - T[lo] || 1);
    return at.set(P[3 * lo] + f * (P[3 * hi] - P[3 * lo]), P[3 * lo + 1] + f * (P[3 * hi + 1] - P[3 * lo + 1]), P[3 * lo + 2] + f * (P[3 * hi + 2] - P[3 * lo + 2]));
  }

  function clear() {
    flying = false;
    traj = null;
    if (shellObj) shellObj.group.visible = false;
    shockAge = -1;
    shock.visible = false;
    tracer.visible = false;
    halo.visible = false;
    ring.visible = false;
    puff.visible = false;
    puffAge = -1;
    plumeAge = -1;
    for (const q of plume) q.sp.visible = false;
    debAge = -1;
    deb.visible = false;
    flashAge = ballAge = spAge = -1;
    flash.visible = ball.visible = sparks.visible = false;
    if (path) { group.remove(path); path.geometry.dispose(); path = null; }
  }

  // a flash and a fireball (additive sprites), and sparks, for a strike on metal or a high-explosive burst
  const glowMat = (c, map = sprite) => new THREE.SpriteMaterial({ map, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false });
  const flash = new THREE.Sprite(glowMat(0xfff0c0)), ball = new THREE.Sprite(glowMat(0xff8a30, flicker));
  ball.material.blending = THREE.NormalBlending;
  look(ball.material, 'ball');
  own.push(flash.material, ball.material);
  flash.visible = ball.visible = false; group.add(flash, ball);
  let flashAge = -1, ballAge = -1, ballSize = 3, flashSize = 1, ballY0 = 0, ballDur = 0.9;
  const SP_N = Math.round(160 * FX), spPos = new Float32Array(SP_N * 3), spVel = new Float32Array(SP_N * 3), spGeo = new THREE.BufferGeometry(); own.push(spGeo);
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const spMat = new THREE.PointsMaterial({ map: sparkTexture(), color: 0xffd0a0, size: 0.18, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    toneMapped: false });
  own.push(spMat);
  const sparks = new THREE.Points(spGeo, spMat); sparks.frustumCulled = false; sparks.visible = false; group.add(sparks);
  let spAge = -1;
  function strike(p, n) {   // sparks fly out in a cone about the plate's normal n (up when unknown)
    for (let i = 0; i < SP_N; i++) {
      spPos[3 * i] = p.x; spPos[3 * i + 1] = p.y; spPos[3 * i + 2] = p.z;
      const a = (i * 2.399963) % (Math.PI * 2), r = 0.3 + (i % 6) * 0.35, sp = 3 + (i % 7) * 2.6;
      spVel[3 * i] = (n.x * 1.5 + Math.cos(a) * r) * sp * 0.7; spVel[3 * i + 1] = (n.y * 1.5 + 0.4 + Math.sin(a * 1.7) * r) * sp * 0.7; spVel[3 * i + 2] = (n.z * 1.5 + Math.sin(a) * r) * sp * 0.7;
    }
    spGeo.attributes.position.needsUpdate = true; spAge = 0; sparks.visible = true;
  }
  // debris from a wall or parapet: small chunks thrown out and falling, brick-red or sand-coloured
  const DEB_N = Math.round(40 * FX), debPos = new Float32Array(DEB_N * 3), debVel = new Float32Array(DEB_N * 3), debGeo = new THREE.BufferGeometry(); own.push(debGeo);
  debGeo.setAttribute('position', new THREE.BufferAttribute(debPos, 3));
  const debMat = new THREE.PointsMaterial({ map: dotTexture(), color: 0x9a4a35, size: 0.18, sizeAttenuation: true, transparent: true, opacity: 1, depthWrite: false }); own.push(debMat);
  const deb = new THREE.Points(debGeo, debMat); deb.frustumCulled = false; deb.visible = false; group.add(deb);
  let debAge = -1;
  function throwDebris(p, colour) {
    debMat.color.setHex(colour);
    for (let i = 0; i < DEB_N; i++) {
      debPos[3 * i] = p.x; debPos[3 * i + 1] = p.y; debPos[3 * i + 2] = p.z;
      const a = (i * 2.399963) % (Math.PI * 2), r = 1.5 + (i % 7) * 0.9;
      debVel[3 * i] = Math.cos(a) * r; debVel[3 * i + 1] = 1.5 + (i % 5) * 1.1; debVel[3 * i + 2] = Math.sin(a) * r;
    }
    debGeo.attributes.position.needsUpdate = true; debAge = 0; deb.visible = true;
  }
  // the dust and smoke of a strike: a pool of soft billows of different sizes, a skirt thrown out low along the ground and a column that climbs, billows and thins
  const PL_N = Math.round(26 * Math.max(0.5, FX)), plume = Array.from({ length: PL_N }, (_0, _) => {
    const m = new THREE.SpriteMaterial({ map: billows[_ % 2], color: 0xb89a70, transparent: true, depthWrite: false, opacity: 0 });
    look(m, 'smoke');
    own.push(m);
    const sp = new THREE.Sprite(m);
    sp.visible = false;
    group.add(sp);
    return { sp, m, v: new THREE.Vector3(), s0: 1, life: 1, delay: 0, drag: 1, grow: 1, peak: 0.5, base: 0 };
  });
  let plumeAge = -1;
  function startPlume(p, g, base, big, col, col2) {
    plumeAge = 0;
    plume.forEach((q, i) => {
      const skirt = i < PL_N * 0.4, a = Math.random() * 6.283, r = Math.random();
      q.sp.position.set(p.x + (skirt ? Math.cos(a) * 0.2 * base : Math.cos(a) * 0.3 * base * r), g + (skirt ? 0.15 * base : 0.3 * base),
        p.z + (skirt ? Math.sin(a) * 0.2 * base : Math.sin(a) * 0.3 * base * r));
      const sp = skirt ? base * (2.5 + 4 * Math.random()) * (big ? 2.6 : 1) : 0, up = skirt ? base * 0.35 * Math.random() : base * (2.2 + 4.5 * Math.random()) * (big ? 2.3 : 1);
      q.v.set(Math.cos(a) * sp, up, Math.sin(a) * sp); q.drag = skirt ? 2.2 : 0.7; q.s0 = base * (skirt ? 1.0 + 1.4 * Math.random() : 0.8 + 1.8 * Math.random()) * (big ? 2.4 : 1);
      q.life = (skirt ? 1.6 : 2.4) + 1.4 * Math.random();
      q.delay = skirt ? 0 : 0.05 + 0.5 * Math.random() * (i / PL_N);
      q.grow = skirt ? 1.5 : 1.9 + Math.random();
      q.peak = skirt ? 0.5 : 0.42 + 0.25 * Math.random();
      q.base = base;
      q.m.color.setHex(Math.random() < 0.5 ? col : col2); q.m.rotation = Math.random() * 6.283; q.sp.visible = false; q.m.opacity = 0; q.born = false;
    });
  }
  let burst = null;   // {craterRadius} for an HE round: a bigger, darker burst and a scorched crater disc
  // craters stay: a pool of scorched discs, the oldest reused once all are in play
  const craters = Array.from({ length: 8 }, () => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: 0x1b1612, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true,
      polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    group.add(m);
    own.push(m.geometry, m.material);
    return m;
  });
  let nextCrater = 0;
  const addCrater = (x, z, r) => { const c = craters[nextCrater++ % craters.length]; c.position.set(x, groundAt(x, z) + 0.03, z); c.scale.setScalar(r); c.visible = true; };
  function impactAt(p0) {
    const p = burst?.at ? burst.at : p0;   // a strike on a plate shows at the plate, not where the shot ended up inside
    const d0 = Math.hypot(p.x - lastCam.x, p.z - lastCam.z);
    if (burst?.hit) {   // a strike on a plate: flash and sparks at the hit itself, and a smoke jet from a hole
      flash.position.set(p.x, p.y, p.z); flashSize = Math.max(0.9, 0.04 * d0 + 0.9); flashAge = 0; flash.visible = true;
      ball.position.set(p.x, p.y, p.z); ballY0 = p.y; ballDur = 0.9; ballSize = flashSize * 1.8; ballAge = 0; ball.visible = true;   // and a small fireball
      strike(p, burst.normal || upN);
    }
    if (burst?.big) {   // a high-explosive burst: a white flash, an orange fireball, and a dark column
      flash.position.set(p.x, p.y + 0.4, p.z);
      const cr = Math.max(1.5, burst.craterRadius || 0);
      flashSize = (5 + cr * 2) * 1.7;   /* HE bursts are big whatever they hit */
      flashAge = 0;
      flash.visible = true;
      ball.position.set(p.x, p.y + 1.0, p.z); ballY0 = p.y + 1.0; ballDur = 1.9; ballSize = (6 + cr * 4) * 1.15; ballAge = 0; ball.visible = true;   // it climbs as it burns out
      strike(p, upN);
    }
    shock.position.set(p.x, (burst?.hit ? p.y : groundAt(p.x, p.z)) + 0.08, p.z);
    shockR = burst?.big ? (6 + Math.max(1.5, burst.craterRadius || 1) * 5) * 1.5 : burst?.hit ? 1.2 : 3;
    shockAge = 0;
    shock.visible = true;
    puffMat.color.setHex(burst?.big ? 0x40372e : 0xb89a70);
    if (burst?.debris) throwDebris(p, burst.debris);
    if (burst && burst.craterRadius > 0) addCrater(p.x, p.z, burst.craterRadius);
    const g = burst?.hit ? p.y - 0.2 : groundAt(p.x, p.z), d = d0;
    puffBase = Math.max(0.6, 0.012 * d);                          // scales so it reads from far away
    ring.position.set(p.x, g + 0.05, p.z); ring.scale.setScalar(Math.max(1.5, 0.014 * d)); ring.visible = false;   /* no marker ring: the strike is shown by the dust itself */
    startPlume(p, g, puffBase, !!burst?.big, burst?.big ? 0x40372e : 0xb89a70, burst?.big ? 0x6a5c4c : 0xd2b88c);
  }
  const lastCam = new THREE.Vector3();

  return {
    group, get flying() { return flying; }, get shellPos() { return flying ? _p : null; },
    /** Seconds of flight left (simulation time); Infinity when nothing is flying. */
    /** Seconds of flight in all (simulation time). */
    get duration() { return traj ? traj.t[traj.t.length - 1] : 0; },
    get remaining() { return flying && traj ? traj.t[traj.t.length - 1] - clock : Infinity; },
    /** Start playback of a trajectory {t: Float64Array, pos: Float64Array (x,y,z per sample)}. */
    launch(trajectory, cameraPos, opts = {}) {
      clear(); peel = null; muzzleAt = opts.muzzle ?? null; traj = trajectory; clock = 0; flying = true; lastCam.copy(cameraPos || at.set(0, 0, 0));
      const n = traj.t.length, line = new THREE.BufferGeometry();
      line.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(traj.pos), 3));
      path = new THREE.Line(line, pathMat);
      path.frustumCulled = false;
      path.visible = false;
      group.add(path);   /* the faint path line is not drawn: only the trace ribbon, when it is switched on, shows where the shell has been */
      tracer.visible = true;
      showShell(shellKind);
      shellObj.sabot?.forEach((m) => {
        m.visible = false;
      });
      if (opts.peel && shellKind === 'apds') startPeel(opts.onSabot);
      recent.push({ P: traj.pos, T: traj.t, cam: lastCam.clone() });
      while (recent.length > KEEP) recent.shift();
      if (trace) { addTrace(traj.pos, traj.t, lastCam); const h = history[history.length - 1]; if (h) h.live = true; } reveal(0, false);
    },
    clear,
    /** Which round's shell to draw in flight: 'ap' | 'apcbc' | 'he' | 'apds'. */
    setShell(kind) { shellKind = kind; },
    /** How fast the shell turns in flight, rad/s of flight time: nonzero when the barrel is rifled, 0 for a smooth bore. */
    setSpin(rate) { spinRate = rate; },
    /** Hide the shell model while it is closer than this many metres to the camera (0: always show it). */
    setHideNear(m) { hideNear = m; },
    /** Tell the trace the camera's field of view (degrees): a narrow one, as in the sight, draws it thinner. */
    setFov(deg) { narrow = deg < 12; fovU.value = Math.tan(deg * Math.PI / 360) / Math.tan(25 * Math.PI / 180); },
    /** A shower of chips at p, in colour (hex): for something knocked down. */
    debris(p, colour) { throwDebris(p, colour); },
    /** Show earlier shots' paths as ribbons (the latest vivid and thick, older ones fainter and thinner), or not. */
    setTrace(on) {
      trace = !!on; clearHistory(); if (!trace) return;
      for (const r of recent) addTrace(r.P, r.T, r.cam);
      const h = history[history.length - 1]; if (h && flying && traj && recent[recent.length - 1].P === traj.pos) h.live = true;
      reveal(clock, !flying);
    },
    get trace() { return trace; },
    /** Remove the craters left by earlier shots. */
    clearCraters() { for (const c of craters) c.visible = false; nextCrater = 0; },
    /** Mark the next landing as a high-explosive burst ({craterRadius} in metres) or null for a plain strike. */
    setBurst(b) { burst = b; },
    /** The chase-camera pose behind the shell: where to stand and where to look. False when no shell is flying. */
    pose(outPos, outTarget, close = false) {
      chase = !close && !narrow;
      if (!flying) return false;
      const end = traj.t[traj.t.length - 1], a = sampleAt(Math.min(clock, end)); outTarget.copy(a);
      const b = sampleAt(Math.min(clock + 0.03, end)); const dx = b.x - outTarget.x, dy = b.y - outTarget.y, dz = b.z - outTarget.z, l = Math.hypot(dx, dy, dz) || 1;
      if (close) {   // a replay: close to the shell, so it fills the frame, circling it as it flies: the gun is the backdrop at first, the target at the end
        const ux = dx / l, uy = dy / l, uz = dz / l; let rx = -uz, rz = ux; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;   // right of the flight direction, level
        const f = Math.min(1, clock / end), e = f * f * (3 - 2 * f), th = (135 - 90 * e) * Math.PI / 180, R = 0.9, ahead = -Math.cos(th) * R, side = Math.sin(th) * R;   // 135 deg: in front of the shell looking back; 45 deg: behind it looking on
        outPos.set(outTarget.x + ahead * ux + side * rx, outTarget.y + ahead * uy + 0.12, outTarget.z + ahead * uz + side * rz);
        const g = groundAt(outPos.x, outPos.z) + 0.35; if (outPos.y < g) outPos.y = g; return true;
      }
      outPos.set(outTarget.x - 9 * dx / l, outTarget.y - 9 * dy / l + 1.4, outTarget.z - 9 * dz / l);
      const g = groundAt(outPos.x, outPos.z) + 0.5; if (outPos.y < g) outPos.y = g;   // never below the ground
      return true;
    },
    /** Advance by dtMs; true while anything still moves. */
    update(dtMs, cameraPos) {
      let moving = false;
      if (cameraPos) lastCam.copy(cameraPos);
      if (flying) {
        clock += dtMs / 1000;
        const end = traj.t[traj.t.length - 1];
        const p = _p.copy(sampleAt(Math.min(clock, end)));   // a copy: sampleAt returns one shared vector that the next call would overwrite
        tracer.position.copy(p); reveal(clock, false);
        const dist = Math.hypot(p.x - lastCam.x, p.y - lastCam.y, p.z - lastCam.z);
        const see = narrow ? Math.max(0.12, 1 - dist / 900) : 1;   // in the sight the tracer grows fainter as the shell flies away from the gun
        let tk = (0.04 + 0.0035 * dist) * (0.2 + 0.8 * Math.min(1, dist / 90)), fade = 1;
        // in the sight the tracer is a small hot dot (it was a disc that hid the shell), then fades out over the last 85 m so it never covers the target
        if (narrow) {
          const L = traj.pos.length - 3, left = Math.hypot(traj.pos[L] - p.x, traj.pos[L + 1] - p.y, traj.pos[L + 2] - p.z);
          fade = Math.max(0, Math.min(1, (left - 25) / 60));
          tk *= 0.5 * fade;
        }
        // near, only a small hot glow at the base
        tracer.scale.setScalar(tk);
        halo.position.copy(tracer.position);
        halo.scale.setScalar(tk * (chase ? 5 : 2.6));
        halo.visible = (narrow && fade > 0.02) || chase;
        haloMat.opacity = chase ? 0.5 : 0.35 * fade * see;
        tracerMat.opacity = narrow ? 0.85 * see : 1;
        if (shellObj) {
          const q = sampleAt(Math.min(clock + 0.02, end)); _d.set(q.x - p.x, q.y - p.y, q.z - p.z); if (_d.lengthSq() < 1e-12) _d.set(0, 0, -1); const simSpeed = _d.length() / 0.02;
          shellObj.group.position.copy(p); shellObj.group.quaternion.setFromUnitVectors(_up, _d.normalize()); shellObj.group.scale.setScalar(Math.max(1, dist * 0.012) * (chase ? 2.4 : 1));
          shellObj.spinNode.rotation.y = clock * spinRate;   // the rifling spins it
          const out = muzzleAt ? (p.x - muzzleAt.x) * _d.x + (p.y - muzzleAt.y) * _d.y + (p.z - muzzleAt.z) * _d.z - 0.13 * shellObj.group.scale.x : 1e3;
          if (peel) { shellObj.group.updateMatrixWorld(true); stepPeel(out, simSpeed, _d); }
          // up close the shell's own glowing base is the tracer; seen from behind in the sight it is only a grey blob, so the flame and smoke show instead
          tracer.position.copy(p).addScaledVector(_d, -0.12 * shellObj.group.scale.x);
          halo.position.copy(tracer.position);
          tracer.visible = dist > 8 && !(narrow && fade <= 0.02);
          shellObj.group.visible = dist >= hideNear && out > -0.13;
          if (out < 0) tracer.visible = halo.visible = false;
        }
        if (clock >= end) {
          flying = false;
          chase = false;
          tracer.visible = false;
          halo.visible = false;
          if (shellObj) shellObj.group.visible = false;
          reveal(0, true);
          impactAt(p);
          onLand?.(p, dist);
        } else moving = true;
        chase = false;   // the camera sets it again each frame it is the one following
      }
      if (flashAge >= 0) {
        flashAge += dtMs / 1000; const k = flashAge / 0.22;
        flash.scale.setScalar(flashSize * (0.4 + 1.2 * Math.min(1, k))); flash.material.opacity = Math.max(0, 1 - k);
        if (k >= 1) { flashAge = -1; flash.visible = false; } else moving = true;
      }
      if (ballAge >= 0) {
        ballAge += dtMs / 1000; const k = ballAge / ballDur; ball.position.y = ballY0 + (ballDur > 1 ? ballSize * 0.55 * Math.sqrt(Math.min(1, k)) : 0); ball.material.rotation = k * 0.8;
        ball.material.userData.look.uAge.value = Math.min(1, k);
        ball.scale.setScalar(ballSize * (0.3 + 0.9 * Math.sqrt(Math.min(1, k))));
        ball.material.opacity = Math.min(1, Math.max(0, 1.8 * (1 - k)));
        ball.material.color.setHex(k < 0.25 ? 0xffd070 : k < 0.55 ? 0xff8a30 : 0xa8380f);
        if (k >= 1) { ballAge = -1; ball.visible = false; } else moving = true;
      }
      if (spAge >= 0) {
        const dt = dtMs / 1000; spAge += dt;
        for (let i = 0; i < SP_N; i++) { spVel[3 * i + 1] -= 9.8 * dt; for (let k = 0; k < 3; k++) spPos[3 * i + k] += spVel[3 * i + k] * dt; }
        spGeo.attributes.position.needsUpdate = true; spMat.opacity = Math.max(0, 1 - spAge / 1.4);
        if (spAge >= 1.4) { spAge = -1; sparks.visible = false; } else moving = true;
      }
      if (debAge >= 0) {
        const dt = dtMs / 1000; debAge += dt;
        for (let i = 0; i < DEB_N; i++) {
          debVel[3 * i + 1] -= 9.8 * dt;
          for (let k = 0; k < 3; k++) debPos[3 * i + k] += debVel[3 * i + k] * dt;
          const g = groundAt(debPos[3 * i], debPos[3 * i + 2]); if (debPos[3 * i + 1] < g) { debPos[3 * i + 1] = g; debVel[3 * i] = debVel[3 * i + 1] = debVel[3 * i + 2] = 0; }
        }
        debGeo.attributes.position.needsUpdate = true; debMat.opacity = Math.min(1, 2.5 - debAge);
        if (debAge >= 2.5) { debAge = -1; deb.visible = false; } else moving = true;
      }
      if (shockAge >= 0) {
        shockAge += dtMs / 1000; const k = shockAge / 0.5;
        shock.scale.setScalar(shockR * Math.sqrt(Math.min(1, k)) + 0.1); shockMat.opacity = (burst?.hit || burst?.big ? 0.55 : 0.12) * Math.max(0, 1 - k);
        if (k >= 1) { shockAge = -1; shock.visible = false; } else moving = true;
      }
      if (plumeAge >= 0) {
        const dt = dtMs / 1000; plumeAge += dt; let live = false;
        for (const q of plume) {
          const t = plumeAge - q.delay; if (t < 0) { live = true; continue; } if (t >= q.life) { q.sp.visible = false; continue; } live = true;
          q.sp.visible = true; const k = t / q.life, dr = Math.exp(-q.drag * dt); q.v.x *= dr; q.v.z *= dr; q.v.y *= Math.exp(-0.5 * dt);
          q.sp.position.addScaledVector(q.v, dt); q.sp.scale.setScalar(q.s0 * (1 + q.grow * Math.sqrt(k)));
          q.m.opacity = q.peak * Math.min(1, k * 8) * (1 - k) * (1 - k * 0.3); q.m.rotation += dt * 0.15;
        }
        if (live) moving = true; else plumeAge = -1;
      }
      if (puffAge >= 0) {
        puffAge += dtMs / 1000;
        const k = puffAge;
        for (let i = 0; i < PUFF_N; i++) {
          puffPos[3 * i] += puffVel[3 * i] * puffBase * dtMs / 1000 * 3;
          puffPos[3 * i + 1] += puffVel[3 * i + 1] * puffBase * dtMs / 1000 * (3 - Math.min(2.5, k * 1.4));
          puffPos[3 * i + 2] += puffVel[3 * i + 2] * puffBase * dtMs / 1000 * 3;
        }
        puffGeo.attributes.position.needsUpdate = true;
        puffMat.size = puffBase * (1.5 + 2.5 * k); puffMat.opacity = Math.max(0, 0.85 * (1 - k / PUFF_S));
        if (k >= PUFF_S) { puffAge = -1; puff.visible = false; } else moving = true;
      }
      return moving;
    },
    dispose() { clear(); clearHistory(); scene.remove(group); own.forEach((o) => o.dispose()); },
  };
}
