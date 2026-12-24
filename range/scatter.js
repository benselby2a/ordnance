// Ground clutter around the gun: pebbles and dry scrub. Pure decoration, placed deterministically from a seed, never on the
// firing lane (|x| < 4 downrange) so the view to the target stays clear. Draw cost: two instanced meshes.
import * as THREE from 'three';
import { makeLitMaterial } from '../render/materials.js';
import { mulberry32 } from '../render/params.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/** A weathered rock: an icosphere cut by a few flat faces, then roughened at three scales, with strata bands and darker crevices in its vertex colours, and smooth normals so it reads as stone and not a cut gem. */
export function rockGeometry(seed, detail = 3) {
  const rnd = mulberry32(seed), g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const cuts = Array.from({ length: 11 }, () => { const n = new THREE.Vector3(rnd() - 0.5, (rnd() - 0.5) * 0.8, rnd() - 0.5).normalize(); return [n, 0.5 + rnd() * 0.3]; });   // flat faces: plane normal and its distance from the centre
  const waves = Array.from({ length: 9 }, (_, i) => ({ f: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(i < 3 ? 2.2 : i < 6 ? 5.5 : 13), ph: rnd() * 6.28,
    a: i < 3 ? 0.10 : i < 6 ? 0.075 : 0.035 }));
  const cracks = Array.from({ length: 3 }, () => ({ f: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(3 + rnd() * 4), ph: rnd() * 6.28 }));   // fissures: thin lines where the surface is cut in
  const P = g.attributes.position, col = new Float32Array(P.count * 3), v = new THREE.Vector3(), bands = rnd() * 6.28;
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    for (const [n, d] of cuts) { const t = v.dot(n); if (t > d) v.multiplyScalar(d / t); }   // pull what sticks out past a plane back onto it
    let h = 0; for (const w of waves) h += w.a * Math.sin(v.dot(w.f) + w.ph);
    let crack = 0; for (const c of cracks) crack = Math.max(crack, 1 - Math.min(1, Math.abs(Math.sin(v.dot(c.f) + c.ph)) / 0.09));
    v.multiplyScalar(1 + h - crack * 0.05); if (v.y < -0.45) v.y = -0.45 + (v.y + 0.45) * 0.15;   // a flat underside that sits in the ground
    P.setXYZ(i, v.x, v.y, v.z);
    const strata = 0.05 * Math.sin(v.y * 11 + bands + h * 6), crev = Math.max(0, -h) * 1.6 + crack * 0.4, top = Math.max(0, v.y) * 0.1;   // sun-bleached tops, shadowed hollows
    const l = Math.min(1.15, 0.9 + strata + top - crev), warm = 1 + 0.05 * Math.sin(v.x * 3 + v.z * 4);
    col[i * 3] = l * warm; col[i * 3 + 1] = l; col[i * 3 + 2] = l * (2 - warm) * 0.96;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); g.dispose(); return m;
}

function tuftTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  const rnd = mulberry32(77);
  for (let i = 0; i < 46; i++) {   // thin dry blades fanning out from the base
    const x0 = 64 + (rnd() - 0.5) * 20, a = (rnd() - 0.5) * 1.5, len = 50 + rnd() * 70, v = 90 + rnd() * 80;
    g.strokeStyle = `rgb(${v + 30},${v + 18},${v - 20})`; g.lineWidth = 1.2 + rnd() * 1.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0, 127); g.quadraticCurveTo(x0 + Math.sin(a) * len * 0.4, 127 - len * 0.6, x0 + Math.sin(a) * len, 127 - Math.cos(a) * len); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** @returns {{ dispose: () => void }} */
export function buildScatter(scene, { groundAt, centre, seed = 3, pebbles = 700, scrub = 110, radius = 70, rocks = 46, clear = () => false }) {
  const group = new THREE.Group(), own = [], rnd = mulberry32(seed), items = [], zero = new THREE.Matrix4().makeScale(0, 0, 0);   // items: everything that can be shot away
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Euler();
  const pos = () => {
    for (let k = 0; k < 20; k++) {
      const a = rnd() * 6.2832, r = 1.5 + Math.sqrt(rnd()) * radius, x = centre.x + Math.cos(a) * r, z = centre.z + Math.sin(a) * r;
      if (!(Math.abs(x - centre.x) < 4 && z < centre.z) && !(Math.abs(x - centre.x) < 7 && z > centre.z - 4 && z < centre.z + 8) && !clear(x, z)) return [x, z];   // not in the lane ahead of the gun, nor on the gun pad (crates, sandbags, rounds)
    }
    return [centre.x + 12, centre.z + 12];
  };
  const pg = new THREE.IcosahedronGeometry(1, 0), pm = makeLitMaterial({ color: new THREE.Color(0.55, 0.47, 0.36), roughness: 1 }); own.push(pg, pm);
  const peb = new THREE.InstancedMesh(pg, pm, pebbles); peb.castShadow = peb.receiveShadow = true;
  for (let i = 0; i < pebbles; i++) {
    const [x, z] = pos(), r = 0.02 + rnd() * rnd() * 0.16;
    e.set(rnd() * 6, rnd() * 6, rnd() * 6); q.setFromEuler(e); s.set(r * (0.8 + rnd() * 0.6), r * 0.6, r * (0.8 + rnd() * 0.6)); v.set(x, groundAt(x, z) + r * 0.15, z);
    m4.compose(v, q, s); peb.setMatrixAt(i, m4); items.push({ inst: peb, i, x, z, r: 0.1, h: 0.1 }); peb.setColorAt(i, new THREE.Color().setHSL(0.08 + rnd() * 0.03, 0.2, 0.3 + rnd() * 0.25));
  }
  group.add(peb);
  const tex = tuftTexture();
  if (tex) {
    own.push(tex);
    const tm = makeLitMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }); own.push(tm);
    const tg = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0); own.push(tg);
    const tufts = new THREE.InstancedMesh(tg, tm, scrub * 2); tufts.receiveShadow = true;
    for (let i = 0; i < scrub; i++) {
      const [x, z] = pos(), h = 0.25 + rnd() * 0.5, yaw = rnd() * 3.14;
      for (let k = 0; k < 2; k++) {
        e.set(0, yaw + k * 1.5708, 0);
        q.setFromEuler(e);
        s.set(h * 1.2, h, 1);
        v.set(x, groundAt(x, z) - 0.02, z);
        m4.compose(v, q, s);
        tufts.setMatrixAt(i * 2 + k, m4);
        items.push({ inst: tufts, i: i * 2 + k, x, z, r: 0.3, h });
      }
    }
    group.add(tufts);
  }

  // rocks: a few boulders and many small stones, in several colours
  const rockBig = [rockGeometry(11, 4), rockGeometry(29, 4)], rockSmall = [rockGeometry(5, 2), rockGeometry(17, 2)]; own.push(...rockBig, ...rockSmall);   // the big ones are finely detailed; the small stones need less
  const rockMats = [[0.52, 0.44, 0.36], [0.60, 0.42, 0.32], [0.44, 0.40, 0.37], [0.68, 0.54, 0.40]].map((c) => {
    const m = makeLitMaterial({ color: new THREE.Color(...c), vertexColors: true, roughness: 1 });
    own.push(m);
    return m;
  });
  const per = Math.ceil(rocks / rockMats.length), rockI = rockMats.map((m, mi) => [...rockBig, ...rockSmall].map((geo) => {
    const im = new THREE.InstancedMesh(geo, m, per);
    im.castShadow = im.receiveShadow = true;
    im.count = 0;
    group.add(im);
    return im;
  }));
  for (let i = 0; i < rocks; i++) {
    const [x, z] = pos(), big = rnd() < 0.25, r = big ? 0.5 + rnd() * 0.9 : 0.12 + rnd() * 0.3, set = rockI[i % rockMats.length], im = set[(big ? 0 : 2) + (rnd() < 0.5 ? 0 : 1)];
    s.set(r * (0.9 + rnd() * 0.5), r * (0.55 + rnd() * 0.3), r * (0.9 + rnd() * 0.5)); e.set(rnd() * 0.5, rnd() * 6, rnd() * 0.5); q.setFromEuler(e); v.set(x, groundAt(x, z) + r * 0.25, z);
    m4.compose(v, q, s); const k = im.count++; im.setMatrixAt(k, m4);
    items.push({ inst: im, i: k, x, z, r: r * 1.1, h: r, colour: 0x7a6a58, rock: true });
  }
  scene.add(group);
  /** Knock out everything within r metres of (x, z) on the ground (a shell strike or burst); height limit: ignore what a shell passes over. Returns [{x, y, z, colour}] of what broke. */
  function destroyNear(x, z, r, maxH = 99) {
    const broke = [];
    for (const it of items) {
      if (it.gone || it.h > maxH + 5) continue;
      if (Math.hypot(it.x - x, it.z - z) > r + it.r) continue;
      it.gone = true;
      if (it.obj) it.obj.visible = false; else { it.inst.setMatrixAt(it.i, zero); it.inst.instanceMatrix.needsUpdate = true; }
      if (it.obj || it.rock) broke.push({ x: it.x, y: groundAt(it.x, it.z) + it.h * 0.5, z: it.z, colour: it.colour });
    }
    return broke;
  }
  return { destroyNear, bigRocks: () => items.filter((it) => it.rock && it.h > 0.7).map((it) => [it.x, it.z, it.h]), dispose() { scene.remove(group); own.forEach((o) => o.dispose()); } };
}
