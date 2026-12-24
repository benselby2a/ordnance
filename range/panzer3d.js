// The visible extras of a Panzer III (task 5.B): the plates themselves are drawn by plates3d; this adds the gun barrel,
// cupola, road wheels, and smoke and flame once the tank burns. Cosmetic only. Draw-only-when-needed: update() returns
// true while the smoke moves (for at most 40 s of a fire, then it holds still).
import * as THREE from 'three';
import { FXTEX, FX } from '../render/params.js';
import { toRender } from '../sim/frames.js';
import { buildPanzerModel } from './panzer-model.js';
import { dressTank, dressVehicle, hasTankModel, loadTankModels, modelFor } from './tank-model.js';
import { createWreckFx } from './wreckfx.js';
import { fireTexture } from './firetex.js';
import { look, billowTexture, flickerTexture } from './firelook.js';
import { GROUND } from './grounddetail.js';
import { buildTruckModel, buildHalftrackModel, buildWallMen } from './vehicle-models.js';

/** Track marks: a dark band with cross-bars, tiled along the rut. */
function rutTexture() {
  const N = 32 * FXTEX, px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = 4 * (y * N + x), edge = Math.min(y, N - 1 - y) / (N / 2), bar = (x % 16) < 6 ? 1 : 0.55, a = Math.min(1, edge * 3) * bar;
    px[i] = px[i + 1] = px[i + 2] = 255; px[i + 3] = Math.round(255 * a);
  }
  const t = new THREE.DataTexture(px, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

function softTexture() {
  const N = 48 * FXTEX, px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2, a = Math.max(0, 1 - d), i = 4 * (y * N + x);
    px[i] = px[i + 1] = px[i + 2] = 255; px[i + 3] = Math.round(255 * a * a * (3 - 2 * a));
  }
  const t = new THREE.DataTexture(px, N, N); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

const EK = FX > 1 ? 3 : 1, ED = FX > 1 ? 0.6 : 1;   // fire and smoke: three times the particles, each thinner, so the column is finer-grained and no denser
/** @param {THREE.Scene} scene @param {{x:number,y:number,z:number}} origin the trunnion in the render frame */
export function createPanzer3d(scene, origin) {
  const group = new THREE.Group(); scene.add(group);
  const own = [], tex = softTexture(), fireTex = fireTexture(), billows = [billowTexture(7), billowTexture(19), billowTexture(43)], flicker = flickerTexture();
  own.push(tex, fireTex, flicker, ...billows);
  const dark = new THREE.MeshStandardMaterial({ color: 0x3b3b34, roughness: 0.8, metalness: 0.5 }), rubber = new THREE.MeshStandardMaterial({ color: 0x25231f, roughness: 0.95 });
  const canvas = new THREE.MeshStandardMaterial({ color: 0x7a6a4c, roughness: 1 }); own.push(dark, rubber, canvas);
  const wfx0 = createWreckFx(group, flicker, billows); let mute = false;
  const wfx = { pop: (...a) => {
    if (!mute) wfx0.pop(...a);
  }, puff: (...a) => {
    if (!mute) wfx0.puff(...a);
  }, spray: (...a) => {
    if (!mute) wfx0.spray(...a);
  }, shock: (...a) => {
    if (!mute) wfx0.shock(...a);
  }, update: (dt) => wfx0.update(dt), clear: () => wfx0.clear(), dispose: () => wfx0.dispose() };
  let later = [], hitLight = null, hitT = 0, flashT = 0, emberT = 0, wispT = 0, engineSmoke = false, knockedOut = false, flames = [], wisps = [];
  let chipGeo = null, chipMats = null, pieces = [], blast = null, blastAge = -1, exploded = false, turretNode = null, groundY = 0, disposeModel = null, body = null, fireLight = null, scorch = null,
    ruts = null, smoke = [], flame = null, burn = 0, tankPos = new THREE.Vector3();

  let decals = [];
  function clear() {
    for (const d of decals) { group.remove(d); d.material.dispose(); d.geometry.dispose(); } decals = [];
    if (disposeModel) { disposeModel(); disposeModel = null; }
    for (const o of [fireLight, hitLight, scorch, ruts]) if (o) {
      group.remove(o);
      o.traverse((q) => { if (q.material) { q.material.map?.dispose?.(); q.material.dispose(); } q.geometry?.dispose?.(); });
    }
    fireLight = hitLight = scorch = ruts = null; hitT = 0;
    if (body) { group.remove(body); body.traverse((o) => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); body = null; }
    for (const s of smoke) { group.remove(s); s.material.dispose(); } smoke = [];
    for (const f of flames) { group.remove(f); f.material.dispose(); } flames = []; flame = null;
    for (const w of wisps) { group.remove(w); w.material.dispose(); } wisps = [];
    wfx.clear(); later = []; engineSmoke = knockedOut = false; wispT = 0;
    for (const p of pieces) { group.remove(p.obj); p.obj.traverse((o) => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); } pieces = [];
    if (blast) { group.remove(blast); blast.material.dispose(); blast = null; } blastAge = -1; exploded = false; turretNode = null;
    burn = 0; shared = null;
  }

  let engineAt = [-2, 1.7, 0.4];   // where smoke comes out when the engine is hit
  let foot = null;   // half length, half width and height on the ground
  /** Where the target stands now, as a box for the blowing dust to go round (range/grounddetail.js), or null. */
  function footprint() {
    if (!body || !foot) return null; body.updateWorldMatrix(true, false); const e = body.matrixWorld.elements, n = Math.hypot(e[0], e[2]) || 1;
    return { x: e[12], z: e[14], fx: e[0] / n, fz: e[2] / n, l: foot[0], w: foot[1], h: foot[2] };
  }
  let touched = false, onDressed = null;   // touched: a shot has marked this tank
  /** Build the extras for a tank from sim/tank.js buildPanzer. */
  function set(tank) {
    clear(); touched = false; foot = null; if (!tank) return;
    { const s = tank.scale || 1, wall = tank.plates[0]; foot = tank.id === 'pz3' ? [2.75 * s, 1.45 * s, 2.2 * s] : tank.id === 'wall' ? [0.3, wall.width / 2, wall.height] : [2.9, 1.05, 2]; }
    engineAt = tank.id === 'pz3' ? [-2, 1.7, 0.4] : [2.2, 1.5, 0.3];
    const b = toRender({ x: tank.base[0], y: tank.base[1], z: tank.base[2] }, origin);
    const R = (v) => toRender({ x: v[0], y: v[1], z: v[2] }, origin, true);
    const f = R(tank.fwd), r = R(tank.right);
    body = new THREE.Group(); body.position.set(b.x, b.y, b.z);
    body.matrixAutoUpdate = false;
    const K = tank.scale || 1, m = new THREE.Matrix4().makeBasis(new THREE.Vector3(f.x * K, f.y * K, f.z * K), new THREE.Vector3(0, K, 0), new THREE.Vector3(r.x * K, r.y * K, r.z * K));
    m.setPosition(b.x, b.y, b.z);
    body.matrix.copy(m); body.matrixWorldNeedsUpdate = true;
    if (tank.id === 'pz3') {
      const tur = new THREE.Group(); tur.rotation.y = -(tank.turretYaw || 0) * Math.PI / 180; body.add(tur); turretNode = tur;
      body.userData.paint = 0xa08a58; disposeModel = (hasTankModel(tank.version) ? dressTank : buildPanzerModel)(body, tur, tank);
    } else if (hasTankModel(tank.id)) { body.userData.paint = 0xa08a58; disposeModel = dressVehicle(body, tank); }
    else if (tank.id === 'truck') disposeModel = buildTruckModel(body, tank.parts, tank.mark);
    else if (tank.id === 'wall') disposeModel = buildWallMen(body, tank.parts);
    else disposeModel = buildHalftrackModel(body, tank.parts, tank.mark);
    // still loading: the code-drawn tank stands in, and is swapped if nothing has hit it yet
    const type = tank.id === 'pz3' ? tank.version : tank.id;
    if (modelFor(type) && !hasTankModel(type)) {
      const mine = body;
      loadTankModels([type]).then(() => { if (body === mine && !touched && hasTankModel(type)) { const was = body.matrix.clone(); set(tank); body.matrix.copy(was); onDressed?.(); } });
    }
    group.add(body);
    // ruts behind the vehicle, a scorch mark and a firelight (for when it burns) on the ground
    const flat = (w, l, x0, z0, tex, opacity, color = 0x000000) => {
      const m = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
      const q = new THREE.Mesh(new THREE.PlaneGeometry(l, w), m); q.rotation.x = -Math.PI / 2; q.position.set(x0, 0.03, z0); return q;
    };
    if (tank.id !== 'wall') {
      ruts = new THREE.Group(); const T = rutTexture(), wide = tank.id === 'truck' ? 0.34 : 0.4, zs = tank.id === 'pz3' ? 1.3 : 1.0;
      for (const sz of [-1, 1]) { const q = flat(wide, 12, -8.5, sz * zs, T, 0.55, 0x2a2118); q.material.map.repeat.set(12 / 0.16, 1); ruts.add(q); }
      ruts.matrixAutoUpdate = false; ruts.matrix.copy(body.matrix); ruts.matrixWorldNeedsUpdate = true; group.add(ruts);
    }
    scorch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
    scorch.rotation.x = -Math.PI / 2; scorch.position.set(b.x, b.y + 0.04, b.z); scorch.scale.setScalar(9); scorch.visible = false; group.add(scorch);
    fireLight = new THREE.PointLight(0xff7a30, 0, 28, 2); fireLight.position.set(b.x, b.y + 2.2, b.z); group.add(fireLight);
    hitLight = new THREE.PointLight(0xffc880, 0, 9, 2); hitLight.position.set(b.x, b.y + 1.5, b.z); group.add(hitLight);
    tankPos.set(b.x, b.y + (tank.id === 'pz3' ? 1.6 : 1.3), b.z); groundY = b.y; shared = null; armHoles();
    blast = new THREE.Sprite(new THREE.SpriteMaterial({ map: flicker, color: 0xffa040, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
    look(blast.material, 'ball');
    blast.visible = false;
    group.add(blast);
    for (let i = 0; i < 26 * EK; i++) {
      const mt = new THREE.SpriteMaterial({ map: billows[i % 3], color: 0x201e1c, transparent: true, depthWrite: true, alphaTest: 0.03, opacity: 0 });
      look(mt, 'smoke');
      const s = new THREE.Sprite(mt);
      s.visible = false;
      group.add(s);
      smoke.push(s);
    }
    const gm = new THREE.SpriteMaterial({ map: fireTex, color: 0xff8a2a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false });
    gm.userData.airDeep = 5;   // light, not a thing: it lies over the whole hull, instead of tinting only the half behind its card with a hard edge
    flame = new THREE.Sprite(gm); flame.visible = false; group.add(flame); flames.push(flame);   // flames[0]: the glow at the base of the fire
    // tongues of flame that rise, lick and die
    for (let i = 0; i < 18 * EK; i++) {
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flicker, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
      look(f.material, 'flame');
      f.center.set(0.5, 0.06);
      f.visible = false;
      group.add(f);
      flames.push(f);
    }
    // thinner smoke: an engine hit, or a knocked-out crew
    for (let i = 0; i < 10 * EK; i++) {
      const w = new THREE.Sprite(new THREE.SpriteMaterial({ map: billows[i % 3], color: 0x8a8782, transparent: true, depthWrite: false, opacity: 0 }));
      look(w.material, 'smoke');
      w.visible = false;
      group.add(w);
      wisps.push(w);
    }
  }

  /** Set the tank burning (or out). */
  function setFire(on) {
    burn = on ? 0.001 : 0;
    if (body) body.traverse((o) => { if (o.isMesh && o.material?.color && o.material.userData.textures) o.material.color.setHex(on ? 0x4a4640 : 0xffffff); });   // a burnt-out hull is blackened
    if (scorch) { scorch.visible = !!on; scorch.material.opacity = on ? 0.55 : 0; }
    if (fireLight && !on) fireLight.intensity = 0; if (!on) { for (const s of smoke) s.visible = false; for (const f of flames) f.visible = false; } }

  /**
   * The ammunition goes up: the turret is thrown clear, loose parts of the hull fly off, and everything comes down on the ground round the
   * wreck (gravity, a bounce, a skid, then still), under a fireball; the hulk burns on after.
   */
  function explode() {
    if (!body || exploded) return; exploded = true; body.updateMatrixWorld(true); const tilt = body.getObjectByName('tilt'); if (tilt) tilt.visible = false;   // the canvas burns away in the blast
    // the hull and the tracks stay; the small fittings fly
    const tb = new THREE.Box3(), ts = new THREE.Vector3(), parts = [...body.children].filter((o) => o !== turretNode && !o.isInstancedMesh && o.visible
      && tb.setFromObject(o).getSize(ts).length() < 3.2), pick = [];
    parts.forEach((o) => { if (pick.length < 70) pick.push(o); });   // nearly every fitting comes off
    if (turretNode) pick.unshift(turretNode);
    { const wh = body.children.find((o) => o.isInstancedMesh && o.name === 'roadWheel'), im = new THREE.Matrix4();   // a few road wheels are blown off their arms
      if (wh) for (const i of [1, 4, wh.count - 3]) {
        wh.getMatrixAt(i, im);
        const w = new THREE.Mesh(wh.geometry, wh.material);
        im.decompose(w.position, w.quaternion, w.scale);
        w.userData.keep = true;
        w.castShadow = true;
        body.add(w);
        w.updateMatrixWorld(true);
        wh.setMatrixAt(i, im.makeScale(0, 0, 0));
        pick.push(w);
      }
      if (wh) wh.instanceMatrix.needsUpdate = true; }
    const box = new THREE.Box3(), size = new THREE.Vector3(), c = new THREE.Vector3();
    pick.forEach((obj, i) => {
      box.setFromObject(obj); box.getSize(size); box.getCenter(c);
      group.attach(obj);
      const heavy = obj === turretNode, a = i * 2.399963, sp = heavy ? 3.2 : 2.5 + (i % 5) * 1.5;   // heavy parts go slower; light ones are flung
      pieces.push({ obj, rad: Math.max(0.03, Math.min(size.x, size.y, size.z) * 0.5), v: new THREE.Vector3(Math.cos(a) * sp, (heavy ? 13 : 4 + (i % 6) * 1.8), Math.sin(a) * sp),
        w: new THREE.Vector3(Math.sin(a * 3) * (heavy ? 1.5 : 7), Math.cos(a * 2) * 4, Math.sin(a * 5) * (heavy ? 1.2 : 6)), lift: c.y - obj.position.y, big: heavy, rest: false });
    });
    // the hull itself breaks up: torn plates, hatch covers and bent angle iron thrown out of it, in the tank's own paint and in scorched steel
    { const mats = assets().plateMats;
      for (let i = 0; i < 42; i++) {
        const w = 0.25 + ((i * 37) % 11) * 0.09, d = 0.18 + ((i * 53) % 7) * 0.08, h = 0.025 + ((i * 17) % 4) * 0.02, g = new THREE.BoxGeometry(w, h, d);
        const m = new THREE.Mesh(g, mats[i % 3]); m.castShadow = true; const a = i * 2.399963 + 0.7, sp = 3 + (i % 7) * 1.7;
        m.position.set(tankPos.x + Math.cos(a) * 0.9, tankPos.y + 0.7 + (i % 5) * 0.2, tankPos.z + Math.sin(a) * 0.9); m.rotation.set(i, i * 2, i * 3); group.add(m);
        pieces.push({ obj: m, rad: Math.max(0.03, h), v: new THREE.Vector3(Math.cos(a) * sp, 5 + (i % 6) * 2, Math.sin(a) * sp),
          w: new THREE.Vector3(Math.sin(a * 3) * 9, Math.cos(a * 2) * 6, Math.sin(a * 5) * 8), rest: false });
      }
    }
    blastAge = 0; if (blast) { blast.position.set(tankPos.x, tankPos.y + 0.6, tankPos.z); blast.visible = true; }
    burn = Math.max(burn, 0.001);
    // the blast: a column of fire out of the hatches, a shock ring, a spray of sparks, and shells cooking off for a few seconds after
    // the blast: a white flash, a billowing fireball (many turbulent blobs, not one disc), a dust ring thrown out along the ground and a black column climbing out of it
    const C = new THREE.Vector3(tankPos.x, tankPos.y, tankPos.z), at = (dx, dy, dz) => new THREE.Vector3(C.x + dx, C.y + dy, C.z + dz);
    wfx.pop(at(0, 0.8, 0), 17, 0.28, { hot: 0xffffff, cool: 0xffd890 });
    for (let k = 0; k < 11; k++) {
      const a = k * 2.4 + 0.3, r = 0.4 + (k % 4) * 0.7;
      wfx.pop(at(Math.cos(a) * r, 0.3 + (k % 5) * 0.55, Math.sin(a) * r), 6.5 + (k % 4) * 1.8, 0.9 + 0.14 * k,
        { rise: 5 + (k % 5) * 2.2, delay: k * 0.045, hot: k < 4 ? 0xffd070 : 0xffa030, cool: 0xa83410 });
    }
    for (let k = 0; k < 14; k++) {
      const a = k / 14 * 6.283;
      wfx.puff(new THREE.Vector3(C.x, groundY + 0.4, C.z), 2.2, 2.6 + (k % 3) * 0.4, { rise: 1.2, vx: Math.cos(a) * 5.5, vz: Math.sin(a) * 5.5, grow: 4.5, color: 0x9a8260, color2: 0xb59a74,
        opacity: 0.55, delay: 0.05 });
    }
    for (let k = 0; k < 16; k++) wfx.puff(at(Math.cos(k * 2.1) * 1.4, 0.8, Math.sin(k * 2.1) * 1.4), 3.2, 5.5 + (k % 4) * 0.7,
      { rise: 14 + (k % 5) * 3, vx: 1.2, vz: 0.3, grow: 4.2, opacity: 0.85, delay: 0.25 + k * 0.1 });
    // no gap between the wreck and the cloud: fire that lingers at the hull, and a stem of dark puffs at every height between it and the column, so the whole thing reads as one at a distance
    for (let k = 0; k < 5; k++) wfx.pop(at(Math.cos(k * 2.4) * 0.9, 0.5 + (k % 3) * 0.4, Math.sin(k * 2.4) * 0.9), 7.5 + (k % 2) * 2, 2.4 + 0.3 * k,
      { rise: 1.5 + k * 0.6, delay: 0.05 * k, hot: 0xffb040, cool: 0x8a2a08 });
    for (let k = 0; k < 12; k++) wfx.puff(at(Math.cos(k * 2.1) * 0.8, 0.4, Math.sin(k * 2.1) * 0.8), 3.6 + (k % 3) * 0.7, 3.2 + k * 0.18,
      { rise: 2 + k * 2.1, vx: 0.6, vz: 0.2, grow: 2.8, color: 0x2a1c12, color2: 0x58524a, opacity: 0.7, delay: 0.05 + k * 0.035 });
    flashT = 1;
    wfx.shock(new THREE.Vector3(tankPos.x, groundY, tankPos.z), 18); wfx.spray(tankPos, 170, 20, null, groundY);
    for (const t of [0.4, 0.75, 1.15, 1.6, 2.2, 3.0]) later.push({ t, fn: () => {
      const a = Math.random() * 6.28, r = 0.6 + Math.random() * 2.2, q = new THREE.Vector3(tankPos.x + Math.cos(a) * r, groundY + 0.6 + Math.random() * 1.6, tankPos.z + Math.sin(a) * r);
      wfx.pop(q, 4 + Math.random() * 3, 0.55, { rise: 2 });
      wfx.puff(q, 2.2, 2.4, { rise: 6, vx: 1, grow: 3.5, opacity: 0.6 });
      wfx.spray(q, 34, 11, null, groundY);
      flashT = Math.max(flashT, 0.45);
    } });
    for (let i = 0; i < 9; i++) {   // loose rounds and shards thrown out of the hull
      const m = new THREE.Mesh(assets().roundGeo, assets().roundMat);
      m.position.set(tankPos.x, tankPos.y + 0.8, tankPos.z); group.add(m); const a = i * 2.4 + 0.5, sp = 6 + (i % 4) * 2.5;
      pieces.push({ obj: m, rad: 0.05, v: new THREE.Vector3(Math.cos(a) * sp, 8 + (i % 3) * 3, Math.sin(a) * sp), w: new THREE.Vector3(9, 5, 7) });
    }
  }

  /** Scorch the paint and steel round a point: each mesh near it gets its own darkened material, so the char shows and stays. */
  function charAround(P, radius, k) {
    if (!body) return; const box = new THREE.Box3(), c = new THREE.Vector3(), dk = new THREE.Color(0x0b0a09);
    body.traverse((o) => {
      if (!o.isMesh || o.userData.decal || (o.isInstancedMesh && radius < 5) || !o.material?.color) return;   // wheels and tracks blacken only with the whole tank
      // a modelled plate is one big mesh: only the paint round the hit is burnt
      box.setFromObject(o);
      box.getCenter(c);
      if (o.userData.keep && radius < 5 && o.material.userData.uChar) {
        if (box.distanceToPoint(P) < radius) o.material.userData.uChar.value.set(P.x, P.y, P.z, radius);
        return;
      }
      const d = c.distanceTo(P) - box.getSize(new THREE.Vector3()).length() * 0.35; if (d > radius) return;
      if (!o.userData.charMat) { o.material = o.material.clone(); o.userData.charMat = true; own.push(o.material); }
      const w = Math.min(1, k * (1 - Math.max(0, d) / radius * 0.6));
      o.material.color.lerp(dk, w);
      if (o.material.roughness !== undefined) o.material.roughness = Math.min(1, o.material.roughness + 0.3 * w);
      o.material.metalness = (o.material.metalness ?? 0) * (1 - 0.5 * w);
    });
  }
  /** Punch the hull in: the plate nearest the hit is pushed inward along the shot, twisted and squashed, so the armour is visibly crumpled. */
  function crumple(P, N, power) {
    if (!body) return; const box = new THREE.Box3(), c = new THREE.Vector3(); let best = null, bd = 1e9;
    body.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o === turretNode || o.userData.crumpled || o.userData.decal) return;
      box.setFromObject(o);
      if (o.userData.keep && box.getSize(new THREE.Vector3()).length() > 1.4) return;   /* not the whole hull or turret */
      box.getCenter(c);
      const d = c.distanceTo(P);
      if (d < bd) { bd = d; best = o; }
    });
    if (!best || bd > 1.6) return; best.userData.crumpled = true;
    const n = N ? N.clone() : new THREE.Vector3(0, 1, 0), ln = best.parent.worldToLocal(best.getWorldPosition(new THREE.Vector3()).sub(n.clone().multiplyScalar(0.12 * Math.min(2, power + 0.5))));
    best.position.copy(ln); best.rotation.x += 0.04 * (Math.random() - 0.5) * 2; best.rotation.z += 0.04 * (Math.random() - 0.5) * 2; best.scale.multiplyScalar(0.94); best.updateMatrix();
  }
  /** A chunk blown out of the hull: small fittings within reach are torn away, and a jagged black crater with glowing edges and bent plate petals is left where the shot went in. */
  function bite(P, N, power) {
    if (!body) return; const pw = Math.min(2, power + 0.4), R = 0.5 * pw, box = new THREE.Box3(), c = new THREE.Vector3(), sz = new THREE.Vector3();
    const torn = [];
    body.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o === turretNode || !o.visible || o.parent.name === 'gun' || o.userData.decal) return;
      box.setFromObject(o);
      box.getCenter(c);
      box.getSize(sz);
      if (sz.length() < 1.3 && c.distanceTo(P) < R * 1.6) torn.push(o);
    });
    for (const o of torn.slice(0, 8)) {
      group.attach(o);
      const a = Math.random() * 6.283;
      pieces.push({ obj: o, rad: 0.05, v: new THREE.Vector3(N.x * 4 + Math.cos(a) * 3, N.y * 4 + 3 + Math.random() * 3, N.z * 4 + Math.sin(a) * 3),
        w: new THREE.Vector3(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6), rest: false });
    }
    /* the hole is cut out of the plates themselves: fragments inside a ragged sphere are discarded, so the hull is eaten away and its dark hollow inside shows, with a glowing charred edge */
    const cand = [];
    body.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.visible || !o.material?.color) return;
      box.setFromObject(o);
      box.getSize(sz);
      if (sz.length() < 0.7 || !o.userData.holed) return;
      const d = box.distanceToPoint(P);
      if (d < 0.3) cand.push([d - sz.length() * 0.02, o]);
    });
    cand.sort((x, y) => x[0] - y[0]);
    for (const [, o] of cand.slice(0, 3)) {
      const m = o.material, loc = P.clone().addScaledVector(N, -0.12);
      const bx = new THREE.Box3().setFromObject(o), ax = Math.abs(N.x) > Math.abs(N.y) && Math.abs(N.x) > Math.abs(N.z) ? 'x' : Math.abs(N.y) > Math.abs(N.z) ? 'y' : 'z';
      let r = R * 1.15;
      for (const a of ['x', 'y', 'z']) if (a !== ax) r = Math.min(r, P[a] - bx.min[a], bx.max[a] - P[a]);   /* the cut stays inside the plate it is in: nothing breaks the outline of the tank */
      r = Math.max(0.1, r * 0.85); if (r < 0.12) continue;   /* world space: the parts are scaled boxes, so a local sphere would be stretched */
      m.userData.uHole.value.set(loc.x, loc.y, loc.z, r); m.userData.uNrm.value.copy(N);
    }
  }
  /** Where a shot travelling along `dir` first meets the model itself, which is not the same as the flat armour plate the sim used: {point, normal} in the world frame, or null. */
  const ray = new THREE.Raycaster(), nm = new THREE.Matrix3();
  function surfaceAt(P, dir) {
    if (!body) return null; body.updateMatrixWorld(true);
    const list = []; body.traverse((o) => { if (o.isMesh && (!o.isInstancedMesh || o.name !== 'track') && o.visible && o.geometry && !o.userData.decal) list.push(o); });
    ray.set(P.clone().addScaledVector(dir, -3), dir); ray.far = 6;
    const h = ray.intersectObjects(list, false)[0]; if (!h || !h.face) return null;
    const n = h.face.normal.clone().applyMatrix3(nm.getNormalMatrix(h.object.matrixWorld)).normalize(); if (n.dot(dir) > 0) n.negate();
    return { point: h.point.clone(), normal: n };
  }
  /* Everything an explosion or a hit needs is made and compiled when the target is set, so nothing is built (and no shader compiled) at the moment of impact. */
  let shared = null;
  function assets() {
    if (shared) return shared;
    let base = body?.userData.paint ?? 0x6f6a55; if (body) body.traverse((o) => { if (o.isMesh && o.material?.color && !o.material.map && base === 0x6f6a55) base = o.material.color.getHex(); });
    const std = (o) => { const m = new THREE.MeshStandardMaterial(o); own.push(m); return m; };
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -0.028, 0.02, 0.002, 0.016, -0.014, -0.002, 0.012, 0.006, 0.012, 0.0]), 3));
    sg.setIndex([0, 1, 2, 0, 3, 1, 1, 3, 2, 2, 3, 0]);
    sg.computeVertexNormals();
    const roundGeo = new THREE.CylinderGeometry(0.04, 0.05, 0.28, 8); own.push(sg, roundGeo);
    shared = {
      plateMats: [0, 1, 2].map((k) => std({ color: new THREE.Color(base).multiplyScalar(k === 2 ? 0.25 : k ? 0.6 : 1), roughness: 0.75, metalness: 0.5, emissive: k === 2 ? 0x3a1000 : 0x000000 })),
      tornMats: [0, 1, 2].map((q) => std({ color: [0x6f6a55, 0x3a372c, 0x120f0c][q], roughness: 0.7, metalness: 0.6, emissive: q === 2 ? 0x4a1400 : 0x000000, side: THREE.DoubleSide })),
      roundMat: std({ color: 0x8a6a3a, emissive: 0xff5a10, emissiveIntensity: 0.6, roughness: 0.5, metalness: 0.7 }), roundGeo,
      chipGeo: sg, chipMats: [std({ color: 0x6d6c5c, roughness: 0.9, side: THREE.DoubleSide }), std({ color: 0xd8d4c8, roughness: 0.25, metalness: 0.9, side: THREE.DoubleSide, emissive: 0x2a2018 }),
        std({ color: 0x1c1a17, roughness: 0.8, side: THREE.DoubleSide })],
    };
    chipGeo = sg; chipMats = shared.chipMats; return shared;
  }
  /** Give every big hull part its own material with the hole shader already in it (switched off), so a hit only sets uniforms: no shader is compiled when the shell lands. */
  function armHoles() {
    if (!body) return; const box = new THREE.Box3(), sz = new THREE.Vector3(); body.updateMatrixWorld(true);
    body.traverse((o) => {
      if (!o.isMesh || o.userData.decal || o.isInstancedMesh || !o.material?.color || o.userData.holed) return; box.setFromObject(o); box.getSize(sz); if (sz.length() < 0.7) return;
      const m = o.material = o.material.clone(); own.push(m); o.userData.holed = true; o.userData.charMat = true; m.side = THREE.DoubleSide;
      const u = m.userData.uHole = { value: new THREE.Vector4(0, 0, 0, 0) }, un = m.userData.uNrm = { value: new THREE.Vector3(0, 1, 0) }, uc = m.userData.uChar = {
        value: new THREE.Vector4(0, 0, 0, 0) };
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uHole = u; sh.uniforms.uNrm = un; sh.uniforms.uChar = uc;
        sh.vertexShader = 'varying vec3 vLoc;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = 'varying vec3 vLoc;\nuniform vec4 uHole;\nuniform vec3 uNrm;\nuniform vec4 uChar;\n' + sh.fragmentShader
          .replace('#include <color_fragment>',
            '#include <color_fragment>\n if (uChar.w > 0.0) { float cd = distance(vLoc, uChar.xyz) / uChar.w + 0.16 * sin(vLoc.x * 9.0 + vLoc.y * 6.0) * sin(vLoc.z * 8.0 - vLoc.y * 11.0); diffuseColor.rgb = mix(vec3(0.012, 0.010, 0.009), diffuseColor.rgb, 0.12 + 0.88 * smoothstep(0.25, 1.0, cd)); }')
          .replace('void main() {',
            'void main() {\n vec3 hq = vLoc - uHole.xyz; float hn = dot(hq, uNrm); float hd = length(hq - uNrm * hn) + max(0.0, abs(hn) - 0.3) * 6.0; float hedge = uHole.w * (0.88 + 0.22 * sin(vLoc.x * 8.0 + vLoc.y * 5.0) * sin(vLoc.z * 7.0 + vLoc.x * 4.0) + 0.1 * sin(vLoc.y * 13.0 + vLoc.z * 9.0)); if (uHole.w > 0.0 && hd < hedge) discard;')
          .replace('#include <dithering_fragment>',
            '#include <dithering_fragment>\n if (uHole.w > 0.0) { if (!gl_FrontFacing) gl_FragColor.rgb *= 0.15; float glow = 1.0 - smoothstep(hedge, hedge * 1.3, hd); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.05, 0.03, 0.02) + vec3(1.0, 0.32, 0.05) * glow * glow, glow * 0.85); }');
      };
    });
  }
  /** Make the explosion's parts now, while the scenario loads: tiny stand-ins go in the scene for the warm-up (ui/warmup.js) to build and draw. Returns what takes them out again. */
  function standIns() {
    if (!body) return () => {}; assets(); armHoles();
    const A = shared, dummies = [], put = (geo, mat) => {
      const m = new THREE.Mesh(geo, mat);
      m.scale.setScalar(0.0001);
      m.position.copy(tankPos);
      m.frustumCulled = false;
      group.add(m);
      dummies.push(m);
    };
    for (const m of [...A.plateMats, ...A.tornMats]) put(new THREE.BoxGeometry(1, 1, 1), m);
    put(A.roundGeo, A.roundMat); for (const m of A.chipMats) put(A.chipGeo, m);
    return () => { for (const d of dummies) { group.remove(d); if (d.geometry !== A.roundGeo && d.geometry !== A.chipGeo) d.geometry.dispose(); } };
  }
  /** A ricochet: the shell glances off at P and flies on along `dir` (unit, render frame): a white strike flash, a streak of glowing orange along the new line and a fan of sparks that way. */
  function ricochet(P, dir) {
    if (!body) return; const d = new THREE.Vector3(dir.x, dir.y, dir.z); if (d.lengthSq() < 1e-6) return; d.normalize();
    wfx.pop(P, 2.6, 0.22, { hot: 0xffffff, cool: 0xffc060 });
    // the streak runs out along the new direction
    for (let k = 1; k <= 12; k++) wfx.pop(new THREE.Vector3(P.x + d.x * k * 2.2, P.y + d.y * k * 2.2 + 0.04 * k * k * 0.1, P.z + d.z * k * 2.2), Math.max(0.6, 2.2 - k * 0.12), 0.9 + 0.05 * k,
      { hot: 0xfff0b0, cool: 0xff5a10, delay: k * 0.018 });
    wfx.spray(P, 120, 38, d, 0);
  }
  /** A shot has hit the tank: a flash and sparks, then whatever it did: a track thrown off, the gun bent, engine or crew smoke, a fuel fire. */
  function react(effects, state, at, normal = null, power = 1) {
    if (!body) return; touched = true; body.updateMatrixWorld(true);
    const P = at ? new THREE.Vector3(at.x, at.y, at.z) : tankPos.clone(), N = normal ? new THREE.Vector3(normal.x, normal.y, normal.z).normalize() : null;
    wfx.pop(P, 2.2, 0.3, { hot: 0xffffff, cool: 0xffa040 }); wfx.pop(P, 3.6, 0.55, { rise: 0.6, delay: 0.05 });
    wfx.pop(P, 0.9, 0.12, { hot: 0xffffff, cool: 0xfff0c0 });   // the white-hot instant of impact
    wfx.spray(P, 110, 14, N, groundY); wfx.spray(P, 50, 6, null, groundY);   // sparks thrown out from the plate, and a glittering cloud round the point
    for (const t of [0.07, 0.16, 0.3]) later.push({ t, fn: () => wfx.spray(P, 40, 9, N, groundY) });   // the sparks keep coming as the metal shears
    wfx.puff(P, 0.8, 1.4, { rise: 0.6, vx: N ? N.x * 1.2 : 0, vz: N ? N.z * 1.2 : 0, grow: 3.4, color: 0x2a2622, color2: 0x7a756c, opacity: 0.55 });   // a puff of burnt paint and dust off the plate
    if (hitLight) { hitLight.position.copy(P); if (N) hitLight.position.addScaledVector(N, 0.3); hitLight.intensity = 90 * Math.min(2, power + 0.5); hitT = 0.18; }
    chips(P, N, power); knockOff(P, N, power);
    { const Nn = N ?? new THREE.Vector3(0, 1, 0), pw = Math.min(2, power + 0.4);
      crumple(P, Nn, power); bite(P, Nn, power); charAround(P, 0.9 * pw, 0.8);
      wfx.pop(P, 4.5 * pw, 0.9, { rise: 1.4, hot: 0xffe0a0, cool: 0xff6a20 });
      for (let k = 0; k < 7; k++) wfx.puff(P.clone().addScaledVector(Nn, 0.2 + k * 0.1), 1.4, 2 + k * 0.5, { rise: 2.2 + k * 0.6, vx: Nn.x * 2, vz: Nn.z * 2, grow: 3.4, color: 0x151311,
        color2: 0x4a4540, opacity: 0.8, delay: k * 0.12 });   /* thick black smoke rolls off the burning paint */
      for (let k = 0; k < 6; k++) later.push({ t: 0.1 + k * 0.12, fn: () => wfx.pop(P.clone().addScaledVector(Nn, 0.15), 1.5 * pw, 0.5, { rise: 1.2, hot: 0xffd070, cool: 0xe04a10 }) });
      const hm = assets().tornMats;
      for (let i = 0; i < 26; i++) {   /* torn plate flung off the point of impact: twice as many, in a range of sizes and thicknesses */
        const w = (i % 4 === 0 ? 0.2 : 0.06) + Math.random() * (i % 4 === 0 ? 0.22 : 0.14), m = new THREE.Mesh(
          new THREE.BoxGeometry(w * (0.6 + Math.random() * 1.6), 0.008 + Math.random() * 0.03, w * (0.3 + Math.random() * 1.1)), hm[i % 3]);
        m.castShadow = true;
        m.position.copy(P);
        group.add(m);
        own.push(m.geometry);
        const a = Math.random() * 6.283, sp = 3 + Math.random() * 6;
        pieces.push({ obj: m, rad: 0.03, v: new THREE.Vector3(Nn.x * sp + Math.cos(a) * 2.5, Nn.y * sp + 2 + Math.random() * 4, Nn.z * sp + Math.sin(a) * 2.5),
          w: new THREE.Vector3(Math.random() * 16 - 8, Math.random() * 16 - 8, Math.random() * 16 - 8), rest: false });
      }
    }
    for (const e of effects) {
      if (e === 'track broken') dropTrack(P);
      else if (e === 'gun disabled') droopGun();
      else if (/engine|transmission/.test(e)) { engineSmoke = true; wfx.pop(P, 3, 0.8, { rise: 1.5, hot: 0xb0a090, cool: 0x504840 }); }
      else if (e === 'fuel fire') { wfx.pop(tankPos, 8, 1.1, { rise: 3 }); wfx.pop(tankPos, 5, 0.7, { rise: 1.5, delay: 0.15 }); wfx.spray(tankPos, 60, 8, null, groundY); }
    }
    if (state && (state.dead.length >= 2 || state.ammoBlown || state.wrecked)) { knockedOut = true; charAround(tankPos, 9, 0.75); }   /* a knocked-out tank is blackened all over */
    if (effects.some((e) => /killed/.test(e)) && !knockedOut) { wfx.spray(P, 12, 5, null, groundY); }
  }
  /** Put a tank back as it was (the state from sim/tank.js), with no flashes or sounds: the wreck is already settled. `tracks` are the render-frame points of the broken tracks. */
  function restore(state, tracks = []) {
    if (!body || !state) return; touched = true; mute = true; body.updateMatrixWorld(true);
    for (const P of tracks) dropTrack(P);
    if (state.gunOut) droopGun();
    if (state.engineOut) engineSmoke = true;
    if (state.dead.length >= 2 || state.ammoBlown || state.wrecked) { knockedOut = true; charAround(tankPos, 9, 0.75); }
    setFire(state.fire || state.ammoBlown || state.wrecked);
    if (state.ammoBlown || state.wrecked) { explode(); for (let i = 0; i < 160; i++) update(50); }
    mute = false;
  }
  /** Fittings near the hit are knocked off: stowage, tools, lamps, fenders and hatch covers within about a metre of the point of impact are thrown clear and tumble. Which ones differs with the hit. */
  function knockOff(P, N, power) {
    if (!body || exploded) return;
    const tb = new THREE.Box3(), ts = new THREE.Vector3(), tc = new THREE.Vector3(), R = 0.9 + 0.7 * Math.min(2, power);
    const near = [...body.children].filter((o) => o !== turretNode && !o.isInstancedMesh && o.visible && tb.setFromObject(o).getSize(ts).length() < 1.1 && tb.getCenter(tc).distanceTo(P) < R);
    near.sort(() => Math.random() - 0.5);
    const Nn = N ?? new THREE.Vector3(0, 1, 0);
    for (const obj of near.slice(0, Math.round(2 + 3 * Math.min(2, power)))) {
      tb.setFromObject(obj); tb.getSize(ts); tb.getCenter(tc); group.attach(obj);
      const a = Math.random() * 6.283, sp = 2.5 + Math.random() * 4.5;
      pieces.push({ obj, rad: Math.max(0.03, Math.min(ts.x, ts.y, ts.z) * 0.5), v: new THREE.Vector3(Nn.x * sp + Math.cos(a) * 1.8, Nn.y * sp + 2 + Math.random() * 3.5,
        Nn.z * sp + Math.sin(a) * 1.8), w: new THREE.Vector3(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6), lift: tc.y - obj.position.y, big: false, rest: false });
    }
  }
  /** Flakes of paint and slivers of steel knocked off by a hit: small dark and bright pieces thrown out, which tumble and settle on the ground. */
  function chips(P, N, power) {
    assets();
    const n = Math.round((9 + 8 * Math.min(2, power)) * 4.4);   // twice the flakes and slivers
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(chipGeo, chipMats[i % 3]); m.scale.setScalar(0.4 + Math.random() * 1.1); m.position.copy(P); m.castShadow = true; group.add(m);
      const a = Math.random() * 6.283, sp = 2 + Math.random() * 5, nx = N ? N.x * 0.9 : 0, nz = N ? N.z * 0.9 : 0, ny = N ? N.y * 0.9 : 0;
      pieces.push({ obj: m, rad: 0.01, v: new THREE.Vector3(nx * sp + Math.cos(a) * sp * 0.5, ny * sp + 1.5 + Math.random() * 3, nz * sp + Math.sin(a) * sp * 0.5),
        w: new THREE.Vector3(Math.random() * 20 - 10, Math.random() * 20 - 10, Math.random() * 20 - 10) });
    }
  }
  function dropTrack(P) {   // the track on the struck side is thrown off its wheels and sags out on the ground
    const local = body.worldToLocal(P.clone()), side = local.z >= 0 ? 1 : -1, m4 = new THREE.Matrix4(), v = new THREE.Vector3();
    for (const o of body.children) {
      if (!o.isInstancedMesh || o.name !== 'track' || o.userData.thrown) continue; o.getMatrixAt(0, m4); v.setFromMatrixPosition(m4); if (Math.sign(v.z) !== side) continue;
      o.userData.thrown = true; o.position.z += side * 0.5; o.position.y -= 0.12; o.rotation.x = -side * 0.16; o.updateMatrix(); break;
    }
    wfx.spray(P, 30, 7, null, groundY);
  }
  function droopGun() {   // the barrel is bent down about its mounting
    const g = turretNode?.userData.gun; if (!g || g.userData.bent) return;
    g.userData.bent = true; g.rotation.z = -0.26;
  }

  const corner = new THREE.Vector3();
  /** The lowest world height of any part of an object (the corners of each mesh's own box, so a tilted turret is not held up by a loose axis-aligned box). */
  function lowestY(obj) {
    obj.updateMatrixWorld(true); let low = Infinity;
    obj.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox;
      for (let i = 0; i < 8; i++) { corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(o.matrixWorld); if (corner.y < low) low = corner.y; }
    });
    return low;
  }

  // What has come off belongs to the ground, not the vehicle: as the vehicle drives (or coasts) on, the pieces are put back where they were in the world
  const wasAt = new THREE.Matrix4(), nowInv = new THREE.Matrix4(), shift = new THREE.Matrix4(), turn = new THREE.Matrix3(), hop = new THREE.Vector3(), JUMP = 2.5;   // m in one frame: not driving but being put somewhere else (a replay, a new target), and the pieces go too
  function leavePieces() {
    group.updateWorldMatrix(true, false); const M = group.matrixWorld;
    if (pieces.length && !M.equals(wasAt)) {
      const e = M.elements, o = wasAt.elements, driven = hop.set(e[12] - o[12], e[13] - o[13], e[14] - o[14]).length() < JUMP;
      shift.multiplyMatrices(nowInv.copy(M).invert(), wasAt); turn.setFromMatrix4(shift);
      if (driven) for (const p of pieces) if (p.seen) { p.obj.applyMatrix4(shift); p.v.applyMatrix3(turn); p.w.applyMatrix3(turn); }
    }
    for (const p of pieces) p.seen = true;   // a piece that came off this frame did so from where the vehicle is now
    wasAt.copy(M);
  }
  function stepPieces(dt) {
    let moving = false; const q = new THREE.Quaternion(), ax = new THREE.Vector3();
    for (const p of pieces) {
      if (p.rest) continue; moving = true;
      p.v.y -= 9.81 * dt; p.obj.position.addScaledVector(p.v, dt);
      const wl = p.w.length(); if (wl > 1e-5) { q.setFromAxisAngle(ax.copy(p.w).divideScalar(wl), wl * dt); p.obj.quaternion.premultiply(q); }
      const floor = groundY + p.rad;
      /* the turret's origin is not its middle: rest it by its real lowest corner, so it lies on the ground and does not hover */
      let hit = p.obj.position.y < floor;
      if (p.big) { const low = lowestY(p.obj); hit = low < groundY; if (hit) p.obj.position.y += groundY - low; }
      if (hit) {
        if (!p.big) p.obj.position.y = floor;
        const vn = -p.v.y;
        p.v.y = vn > 1.2 ? vn * 0.25 : 0;
        const f = Math.min(1, 0.6 * (1 + 0.25) * vn / Math.max(1e-6, Math.hypot(p.v.x, p.v.z)));
        p.v.x *= 1 - f;
        p.v.z *= 1 - f;
        p.w.multiplyScalar(0.5);
        const sp = Math.hypot(p.v.x, p.v.z); if (sp > 0) { const dec = Math.min(sp, 7 * dt); p.v.x -= p.v.x / sp * dec; p.v.z -= p.v.z / sp * dec; }
        if (Math.abs(p.v.y) < 0.15 && Math.hypot(p.v.x, p.v.z) < 0.15) { p.rest = true; p.v.set(0, 0, 0); p.w.set(0, 0, 0); }
      }
    }
    return moving;
  }

  let debrisRate = 1; const wind = GROUND.wind.value, blow = () => Math.max(0.35, GROUND.str.value);   // smoke goes with the same wind as the dust on the ground
  function update(dtMs) {
    let moving = false;
    const dts = Math.min(0.05, dtMs / 1000);
    leavePieces();
    if (pieces.length) for (let k = 0; k < Math.max(1, Math.round(debrisRate)); k++) moving = stepPieces(dts) || moving;   // a replay in slow motion still lets the heavy parts come down in good time
    if (wfx.update(dts)) moving = true;
    if (hitT > 0) { hitT -= dts; if (hitLight) hitLight.intensity *= 0.6; if (hitT <= 0 && hitLight) hitLight.intensity = 0; moving = true; }
    if (later.length) { moving = true; for (const l of later) l.t -= dts; const due = later.filter((l) => l.t <= 0); later = later.filter((l) => l.t > 0); for (const l of due) l.fn(); }
    if ((engineSmoke || knockedOut) && wisps.length && body) {   // thin grey smoke from the engine deck, or from the hatches of a knocked-out tank
      wispT += dts; moving = wispT < 40 || moving; const src = [];
      if (engineSmoke) src.push(body.localToWorld(new THREE.Vector3(...engineAt)));
      if (knockedOut && turretNode) src.push(turretNode.localToWorld(new THREE.Vector3(-0.35, 2.5, -0.35)));
      wisps.forEach((w, i) => {
        const o = src[i % Math.max(1, src.length)]; if (!o) { w.visible = false; return; }
        const ph = ((wispT * 0.3 + i / wisps.length) % 1);
        w.visible = true;
        const dw = ph * ph * 2.6 * blow();
        w.position.set(o.x + wind.x * dw + Math.sin(i * 2.1) * 0.15, o.y + ph * 5, o.z + wind.y * dw + Math.cos(i * 1.3) * 0.15);
        w.material.rotation = i * 2.3 + ph * 1.4;
        w.scale.setScalar(0.5 + ph * 2.6); w.material.opacity = ED * 0.5 * (1 - ph) * Math.min(1, wispT * 1.5);
      });
    }
    if (blastAge >= 0 && blast) {
      blastAge += dtMs / 1000; const k = blastAge / 1.1;
      blast.scale.setScalar(4 + 16 * Math.sqrt(Math.min(1, k)));
      blast.material.userData.look.uAge.value = Math.min(1, k);
      blast.material.opacity = Math.max(0, 0.95 * (1 - k));
      blast.material.color.setHex(k < 0.35 ? 0xffc060 : 0xd8501a);
      if (k >= 1) { blastAge = -1; blast.visible = false; } else moving = true;
    }
    if (burn <= 0) return moving;
    const live = burn < 40; if (live) burn += Math.min(0.05, dtMs / 1000);
    const t = burn;
    const big = exploded ? 1.6 : 1;   // a wreck whose ammunition went up burns fiercer
    smoke.forEach((s, i) => {   // a black oily column: each puff is born dense and black at the fire, climbs, widens, drifts downwind and greys as it thins
      const ph = ((t * 0.11 + i / smoke.length) % 1), e = 1 - (1 - ph) * (1 - ph);
      const lean = ph * ph * 15 * blow() + ph, sway = Math.sin(t * 0.5 + ph * 7) * ph * 0.9;   // it leans over with height, and writhes
      s.visible = true;
      s.position.set(tankPos.x + Math.sin(i * 2.4) * 0.5 + wind.x * lean - wind.y * sway, tankPos.y + 0.6 + e * 17 * big, tankPos.z + Math.cos(i * 1.7) * 0.5 + wind.y * lean + wind.x * sway);
      s.material.userData.look.uGlow.value = 0.9 * Math.max(0, 1 - ph * 5.5) * (0.85 + 0.15 * Math.sin(t * 17 + i));   // lit from below by the fire
      s.scale.setScalar((1.3 + e * 6.5) * big); s.material.rotation = i * 1.9 + t * 0.12 * (i % 2 ? 1 : -1);
      s.material.color.setRGB(0.05 + 0.3 * ph, 0.05 + 0.29 * ph, 0.05 + 0.27 * ph); s.material.opacity = ED * 0.85 * Math.pow(1 - ph, 1.3) * Math.min(1, t * 2) * Math.min(1, ph * 12 + 0.2);
    });
    flashT = Math.max(0, flashT - dts * 3.2);
    if (fireLight) fireLight.intensity = ((14 + 6 * Math.sin(t * 13) + 4 * Math.sin(t * 31 + 1) + 5 * Math.sin(t * 7.3)) * Math.min(1, t * 2) * (live ? 1 : 0.6)) * big + 260 * flashT * flashT;
    flames.forEach((f, i) => {
      if (i === 0) {   // the glow at the base of the fire
        f.visible = true;
        f.position.set(tankPos.x, tankPos.y + 0.3, tankPos.z);
        f.scale.setScalar(5 * big * (1 + 0.12 * Math.sin(t * 11) + 0.08 * Math.sin(t * 23)));
        f.material.opacity = 0.2 * Math.min(1, t * 3);
        return;
      }
      // two sorts: flames that stay where they burn, leaping and sinking, and every third a rag that tears loose, rises and goes out
      const L = f.material.userData.look, loose = i % 3 === 0, ox = Math.sin(i * 2.9) * 1.7, oz = Math.cos(i * 1.3) * 0.75, oy = (i % 4) * 0.22 - 0.6, a = 0.5 + 0.5 * Math.sin(
        t * (1.7 + (i % 5) * 0.4) + i * 2.1);
      const ax = body ? body.matrix.elements : null, X = ax ? ax[0] * ox + ax[8] * oz : ox, Z = ax ? ax[2] * ox + ax[10] * oz : oz;   // spread along the hull, whichever way it lies
      L.uTime.value = t * (0.8 + 0.1 * (i % 4)); f.visible = true;
      if (loose) {
        const per = 0.8 + 0.1 * (i % 5), ph = (t / per + i * 0.173) % 1, w = (0.9 + 0.25 * (i % 4)) * big; L.uAge.value = 0.25 + 0.7 * ph;
        f.position.set(tankPos.x + X * 0.7 + wind.x * ph * blow(), tankPos.y + oy + (0.4 + 2.2 * ph) * big, tankPos.z + Z * 0.7 + wind.y * ph * blow()); f.scale.set(w, w * 1.35, 1);
        f.material.opacity = 0.9 * Math.min(1, ph * 6) * (1 - ph * ph) * Math.min(1, t * 3);
      } else {
        const w = (1.5 + 0.34 * (i % 5)) * big, h = w * (0.85 + 0.6 * a); L.uAge.value = 0.3 * (1 - a);
        f.position.set(tankPos.x + X, tankPos.y + oy, tankPos.z + Z); f.scale.set(w, h, 1); f.material.opacity = 0.95 * Math.min(1, t * 3);
      }
    });
    emberT -= dts;
    if (emberT <= 0 && live) {
      emberT = 0.35 + Math.random() * 0.4;
      wfx.spray(new THREE.Vector3(tankPos.x + (Math.random() - 0.5) * 2, tankPos.y + 0.6, tankPos.z + (Math.random() - 0.5)), 5, 3.2, { x: 0, y: 1, z: 0 }, groundY);
    }
    return live || moving;
  }

  return { group, footprint, get body() {
    return body;
  }, get center() {
    return tankPos.clone();
  }, get groundY() {
    return groundY;
  }, set, clear, setFire, explode, react, surfaceAt, restore, standIns, ricochet, set onDressed(f) {
    onDressed = f;
  }, get exploded() {
    return exploded;
  }, set debrisRate(v) {
    debrisRate = v;
  }, get settled() {
    return pieces.every((p) => p.rest);
  }, debris: () => pieces.map((p) => ({ at: p.obj.getWorldPosition(new THREE.Vector3()).toArray(), x: p.obj.position.x, y: p.obj.position.y, z: p.obj.position.z, rest: p.rest, big: !!p.big,
    low: p.big ? lowestY(p.obj) : p.obj.position.y - p.rad })), update, get burning() {
    return burn > 0;
  }, dispose() {
    wfx.dispose();
    clear();
    scene.remove(group);
    own.forEach((o) => o.dispose());
  } };
}
