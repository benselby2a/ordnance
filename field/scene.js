// What the 25-pounder's page draws: the ground, the troop of guns, targets, shell bursts and craters.
// Scene frame: x = east, y = up, z = -north.
import * as THREE from 'three';
import { heightAt, MISSIONS, noise, missionPoint } from './ground.js';
import { seg, mulberry32 } from '../render/params.js';

export const toScene = (e, h, n) => new THREE.Vector3(e, h, -n);
const mat = (color, roughness = 0.85, metalness = 0.05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const M = {
  paint: mat('#a58b5a', 0.75, 0.15), paintDark: mat('#7d6942', 0.8, 0.15), steel: mat('#57534a', 0.5, 0.6), rubber: mat('#23221f', 0.95),
  canvas: mat('#8d7e5c', 1), wood: mat('#6d5434'), bag: mat('#a8946a', 1), white: mat('#d8d4c4', 0.9), rock: mat('#8f7a58', 1), scrub: mat('#6f6a42', 1), glass: mat('#2b3336', 0.2, 0.4),
};
const add = (parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); parent.add(o); return o; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, seg(n));
const torus = (r, t, n = 40) => new THREE.TorusGeometry(r, t, seg(6), seg(n));
/** A beam between two points. */
function beam(parent, m, a, b, w, h) {
  const v = new THREE.Vector3().subVectors(b, a), o = add(parent, box(w, h, v.length()), m);
  o.position.copy(a).addScaledVector(v, 0.5); o.lookAt(parent.localToWorld(b.clone())); return o;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- the ground: a grid fine round the gun, the posts and the targets, coarse elsewhere
function lines(centres, lo, hi) {
  const out = [lo];
  while (out[out.length - 1] < hi) {
    const x = out[out.length - 1];
    const d = Math.min(...centres.map((c) => Math.abs(x - c)));
    out.push(Math.min(hi, x + (d < 120 ? 4 : d < 350 ? 12 : d < 900 ? 30 : 90)));
  }
  return out;
}
export function buildGround() {
  const es = [0], ns = [0];
  for (const m of MISSIONS) for (const t of [m.op, missionPoint(m), ...(m.timed || [])]) { es.push(t.e); ns.push(t.n); }
  const xs = lines(es, -5000, 5000), ys = lines(ns, -2500, 9500);
  const pos = new Float32Array(xs.length * ys.length * 3), col = new Float32Array(pos.length), idx = [];
  const sand = new THREE.Color('#b99c68'), dark = new THREE.Color('#8f7749'), pale = new THREE.Color('#cdb581'), c = new THREE.Color();
  const rnd = mulberry32(11);
  let k = 0;
  for (let j = 0; j < ys.length; j++) for (let i = 0; i < xs.length; i++, k += 3) {
    const e = xs[i], n = ys[j], h = heightAt(e, n);
    pos[k] = e; pos[k + 1] = h; pos[k + 2] = -n;
    const t = (noise(e / 130, n / 130) + noise(e / 37 + 5, n / 37 + 9) - 1) * 1.6;
    c.copy(sand).lerp(t > 0 ? pale : dark, Math.min(1, Math.abs(t) + rnd() * 0.25));
    col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
  }
  for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < xs.length; i++) { const a = j * xs.length + i, b = a + 1, d = a + xs.length, f = d + 1; idx.push(a, b, d, b, f, d); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
}

/** Camel thorn and stones, thick enough to give the ground its scale round the places that are looked at. */
export function buildScrub(centres) {
  const group = new THREE.Group(), rnd = mulberry32(5);
  const bush = new THREE.IcosahedronGeometry(1, 0), stone = new THREE.DodecahedronGeometry(1, 0);
  const n = centres.length * 500, bushes = new THREE.InstancedMesh(bush, M.scrub, n), stones = new THREE.InstancedMesh(stone, M.rock, n);
  const q = new THREE.Quaternion(), s = V(1, 1, 1), p = V(0, 0, 0), m4 = new THREE.Matrix4();
  let b = 0, st = 0;
  for (const c of centres) for (let i = 0; i < 1000; i++) {
    const r = 14 + Math.sqrt(rnd()) * 320, a = rnd() * 6.283, e = c.e + Math.cos(a) * r, nn = c.n + Math.sin(a) * r, isBush = i % 2 === 0;
    const sc = isBush ? 0.25 + rnd() * 0.55 : 0.08 + rnd() ** 3 * 0.6;
    q.setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd())); s.set(sc, sc * (isBush ? 0.6 : 0.55), sc); p.set(e, heightAt(e, nn) + sc * 0.2, -nn);
    m4.compose(p, q, s); if (isBush) bushes.setMatrixAt(b++, m4); else stones.setMatrixAt(st++, m4);
  }
  bushes.count = b; stones.count = st; group.add(bushes, stones);
  return group;
}

function wheel(parent, x, y, z, r = 0.56) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.PI / 2; parent.add(g);
  add(g, torus(r - 0.09, 0.09), M.rubber);
  add(g, torus(r - 0.19, 0.025), M.paintDark);
  add(g, cyl(0.12, 0.12, 0.2), M.paint, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; add(g, box(r - 0.24, 0.055, 0.04), M.paint, Math.cos(a) * (r - 0.1) / 2, Math.sin(a) * (r - 0.1) / 2, 0, 0, 0, a); }
  for (let i = 0; i < 28; i++) { const a = i * Math.PI / 14; add(g, box(0.05, 0.035, 0.17), M.rubber, Math.cos(a) * r, Math.sin(a) * r, 0, 0, 0, a + Math.PI / 2); }
  return g;
}

/** A 25-pounder Mk II on its firing platform, muzzle to -z. userData: {recoil (group), barrel (pitching group), muzzle} */
export function buildGun() {
  const g = new THREE.Group();
  // firing platform: a wheel-like ring the gun's own wheels stand on
  add(g, torus(1.2, 0.05, 56), M.steel, 0, 0.05, 0, Math.PI / 2); add(g, cyl(0.16, 0.2, 0.08), M.paintDark, 0, 0.05, 0);
  for (let i = 0; i < 6; i++) add(g, box(1.18, 0.04, 0.09), M.paintDark, Math.cos(i * 1.047) * 0.6, 0.05, Math.sin(i * 1.047) * 0.6, 0, -i * 1.047, 0);
  // wheels and axle
  for (const s of [-1, 1]) wheel(g, s * 0.89, 0.6, 0);
  add(g, cyl(0.055, 0.055, 1.8), M.steel, 0, 0.55, 0, 0, 0, Math.PI / 2);
  // box trail to the spade, behind (+z)
  for (const s of [-1, 1]) {
    beam(g, M.paint, V(s * 0.42, 0.66, -0.15), V(s * 0.26, 0.55, 1.1), 0.08, 0.22);
    beam(g, M.paint, V(s * 0.26, 0.55, 1.1), V(s * 0.12, 0.2, 2.55), 0.07, 0.18);
    add(g, box(0.05, 0.1, 0.28), M.steel, s * 0.3, 0.72, 0.9);
  }
  for (const z of [0.2, 0.85, 1.6, 2.2]) add(g, box(0.72 - z * 0.2, 0.05, 0.07), M.paintDark, 0, 0.66 - z * 0.17, z);
  add(g, box(0.5, 0.24, 0.05), M.paintDark, 0, 0.17, 2.6); add(g, torus(0.09, 0.022, 16), M.steel, 0, 0.3, 2.72, Math.PI / 2);
  add(g, box(0.34, 0.14, 0.4), M.wood, 0, 0.72, 1.5);   // the ammunition box carried on the trail
  // shield, in two halves round the barrel
  for (const s of [-1, 1]) {
    add(g, box(0.56, 0.78, 0.02), M.paint, s * 0.52, 1.14, -0.28);
    add(g, box(0.56, 0.24, 0.02), M.paint, s * 0.52, 1.63, -0.24, 0.35);
    add(g, box(0.04, 0.78, 0.24), M.paint, s * 0.8, 1.14, -0.17);
    for (let i = 0; i < 5; i++) add(g, cyl(0.012, 0.012, 0.02, 6), M.steel, s * (0.3 + i * 0.11), 1.5, -0.29, Math.PI / 2);
  }
  add(g, box(0.5, 0.3, 0.02), M.paint, 0, 0.82, -0.28);
  // cradle, recuperator and barrel pitch about the trunnions
  const barrel = new THREE.Group(); barrel.position.set(0, 1.16, 0); g.add(barrel);
  for (const s of [-1, 1]) add(barrel, box(0.05, 0.16, 0.9), M.paint, s * 0.14, -0.08, -0.15);
  add(barrel, cyl(0.075, 0.075, 1.35), M.paintDark, 0, -0.14, -0.55, Math.PI / 2);
  const recoil = new THREE.Group(); barrel.add(recoil);
  add(recoil, cyl(0.062, 0.085, 1.9, 20), M.paint, 0, 0.02, -1.15, Math.PI / 2);
  add(recoil, cyl(0.1, 0.1, 0.42, 20), M.paint, 0, 0.02, 0, Math.PI / 2);
  add(recoil, box(0.24, 0.26, 0.3), M.paintDark, 0, 0.01, 0.34); add(recoil, box(0.1, 0.16, 0.04), M.steel, 0, 0.02, 0.5);
  add(recoil, box(0.03, 0.24, 0.05), M.steel, 0.15, -0.02, 0.34, 0.4);   // breech lever
  add(recoil, cyl(0.1, 0.1, 0.26, 20), M.paintDark, 0, 0.02, -2.2, Math.PI / 2);   // muzzle brake
  for (const s of [-1, 1]) for (const z of [-2.14, -2.27]) add(recoil, box(0.03, 0.1, 0.06), M.rubber, s * 0.095, 0.02, z);
  // dial sight and handwheels on the left
  add(barrel, box(0.07, 0.24, 0.07), M.steel, -0.3, 0.12, 0.1); add(barrel, box(0.1, 0.09, 0.12), M.paintDark, -0.3, 0.28, 0.1);
  add(barrel, cyl(0.02, 0.02, 0.08), M.glass, -0.3, 0.29, 0.19, Math.PI / 2);
  for (const [x, y, z] of [[-0.42, -0.2, 0.25], [-0.5, -0.33, 0.05]]) { add(barrel, torus(0.11, 0.012, 20), M.steel, x, y, z, 0, Math.PI / 2); add(barrel, cyl(0.012, 0.012, 0.2), M.steel, x + 0.1, y, z, 0, 0, Math.PI / 2); }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.02, -2.4); recoil.add(muzzle);
  g.userData = { recoil, barrel, muzzle };
  return g;
}

/** A sandbag wall in an arc before a gun. */
export function buildPit() {
  const g = new THREE.Group(), geo = new THREE.CapsuleGeometry(0.11, 0.34, 3, seg(6)), rnd = mulberry32(9);
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 26; i++) {
    const a = -Math.PI * 0.98 + (i + (layer % 2) * 0.5) * 0.085;
    if (Math.abs(a + Math.PI / 2) < 0.16) continue;   // the gap the barrel fires through
    const o = add(g, geo, M.bag, Math.cos(a) * 3.1, 0.1 + layer * 0.17, Math.sin(a) * 3.1, 0, -a, Math.PI / 2 + (rnd() - 0.5) * 0.1);
    o.scale.set(1, 1, 0.75);
  }
  for (let i = 0; i < 5; i++) add(g, box(0.5, 0.22, 0.3), M.wood, -2.1 + (i % 3) * 0.55, 0.11 + Math.floor(i / 3) * 0.23, 2.1, 0, 0.2);
  return g;
}

/** A lorry or gun tractor. */
export function buildLorry(quad = false) {
  const g = new THREE.Group(), body = quad ? M.paintDark : mat('#6e6a55', 0.85);
  add(g, box(2.1, 0.22, 4.9), M.steel, 0, 0.75, 0);
  add(g, box(2.2, 1.25, quad ? 2.4 : 1.5), body, 0, 1.5, quad ? -0.9 : -1.45);
  add(g, box(2.0, 0.5, 0.05), M.glass, 0, 1.82, quad ? -2.12 : -2.22);
  add(g, box(1.7, 0.7, 0.8), body, 0, 1.1, -2.55);
  if (quad) add(g, box(2.15, 1.1, 1.9), body, 0, 1.4, 1.35);
  else { add(g, box(2.3, 0.55, 3.0), body, 0, 1.15, 0.9); add(g, cyl(1.1, 1.1, 3.0, 14), M.canvas, 0, 1.45, 0.9, Math.PI / 2).scale.set(1.02, 1, 0.95); }
  for (const s of [-1, 1]) for (const z of [-2.3, 0.9, 2.0]) if (!quad || z !== 2.0) wheel(g, s * 1.08, 0.52, z, 0.52);
  return g;
}

export function buildCairn() {
  const g = new THREE.Group(), rnd = mulberry32(3), geo = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 26; i++) { const h = (i / 26) * 2.2, r = (2.4 - h) * 0.5; const o = add(g, geo, M.white, (rnd() - 0.5) * r * 2, h, (rnd() - 0.5) * r * 2, rnd(), rnd() * 3, rnd()); o.scale.setScalar(0.3 + rnd() * 0.3); }
  add(g, cyl(0.09, 0.09, 4), M.wood, 0, 3.6, 0); add(g, box(1.3, 0.9, 0.08), M.white, 0.6, 5.1, 0);
  return g;
}

// ---- bursts
function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), rnd = mulberry32(21);
  for (let i = 0; i < 60; i++) { const px = 64 + (rnd() - 0.5) * 70, py = 64 + (rnd() - 0.5) * 70, r = 12 + rnd() * 24; const gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Smoke, dust, flashes and craters. `update(dt, wind)` returns true while anything still moves. */
export function createEffects(scene) {
  const tex = puffTexture(), live = [], marks = new THREE.Group(), rnd = mulberry32(31);
  scene.add(marks);
  const puff = (pos, { color, size, grow, life, vel = V(0, 0, 0), opacity = 0.85, additive = false, drag = 1.6, drift = 1 }) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, opacity, rotation: rnd() * 6, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.position.copy(pos); s.scale.setScalar(size); scene.add(s); live.push({ s, age: 0, life, vel, grow, opacity, drag, drift });
  };
  const jitter = (r) => V((rnd() - 0.5) * r, (rnd() - 0.5) * r, (rnd() - 0.5) * r);
  return {
    burst(pos) {
      puff(pos.clone().add(V(0, 2, 0)), { color: '#ffd9a0', size: 16, grow: 60, life: 0.16, opacity: 1, additive: true });
      for (let i = 0; i < 16; i++) puff(pos.clone().add(jitter(4)), { color: '#4b4236', size: 3 + rnd() * 4, grow: 2.2, life: 5 + rnd() * 5, vel: V((rnd() - 0.5) * 14, 6 + rnd() * 24, (rnd() - 0.5) * 14) });
      for (let i = 0; i < 14; i++) { const a = rnd() * 6.283; puff(pos.clone().add(V(0, 0.8, 0)), { color: '#c2a473', size: 3, grow: 4, life: 7 + rnd() * 8, vel: V(Math.cos(a) * 15, 1 + rnd() * 3, Math.sin(a) * 15), opacity: 0.7 }); }
      // the crater: a dark ring laid on the ground
      const geo = new THREE.CircleGeometry(3.2, 14); geo.rotateX(-Math.PI / 2);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const e = pos.x + p.getX(i), n = -(pos.z + p.getZ(i)); p.setY(i, heightAt(e, n) - pos.y + 0.12); if (i) { const k = 0.6 + rnd() * 0.8; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } }
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#3d3123', transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.copy(pos); marks.add(m);
    },
    muzzle(pos, dir) {
      puff(pos.clone().addScaledVector(dir, 0.6), { color: '#ffcf80', size: 2.4, grow: 16, life: 0.09, opacity: 1, additive: true, drift: 0 });
      for (let i = 0; i < 12; i++) puff(pos.clone().addScaledVector(dir, rnd()), { color: '#b9b4a8', size: 0.6, grow: 1.6, life: 2 + rnd() * 3, vel: dir.clone().multiplyScalar(4 + rnd() * 10).add(jitter(3)), opacity: 0.55 });
      for (let i = 0; i < 8; i++) { const a = rnd() * 6.283; puff(V(pos.x + Math.cos(a), pos.y - 1.1, pos.z + Math.sin(a)), { color: '#c2a473', size: 0.8, grow: 1.6, life: 2.5, vel: V(Math.cos(a) * 3, 0.8, Math.sin(a) * 3), opacity: 0.5 }); }
    },
    /** A distant gun's flash on the skyline. */
    far(pos) { puff(pos, { color: '#ffcf80', size: 60, grow: 120, life: 0.18, opacity: 0.9, additive: true, drift: 0 }); },
    smoke(pos) { puff(pos.clone().add(jitter(1)), { color: '#1d1a17', size: 2.5, grow: 1.6, life: 9, vel: V(0, 4, 0), opacity: 0.8, drag: 0.15 }); },
    update(dt, wind) {
      for (let i = live.length - 1; i >= 0; i--) {
        const p = live[i]; p.age += dt;
        if (p.age >= p.life) { scene.remove(p.s); p.s.material.dispose(); live.splice(i, 1); continue; }
        const k = Math.exp(-p.drag * dt); p.vel.multiplyScalar(k);
        p.s.position.addScaledVector(p.vel, dt).addScaledVector(wind, dt * p.drift * Math.min(1, p.age));
        p.s.scale.addScalar(p.grow * dt * (0.3 + Math.exp(-p.age)));
        const f = p.age / p.life; p.s.material.opacity = p.opacity * (f < 0.5 ? 1 : (1 - f) * 2);
      }
      return live.length > 0;
    },
    clear() { for (const p of live) { scene.remove(p.s); p.s.material.dispose(); } live.length = 0; marks.clear(); },
  };
}
