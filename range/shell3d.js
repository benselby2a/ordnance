// The shell in flight, modelled as a real 57 mm projectile (lathe-turned profiles, no image files).
// Each round has its own shape: AP solid shot, APCBC with its ballistic cap and windscreen, HE with a fuze,
// APDS with a slim dark core inside three sabot petals. Units are metres; the nose points along +y.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const R = 0.0285;   // calibre radius, 57 mm

/** Profiles as [radius, height] lists, base first. Pure data, exported for tests. */
export const PROFILES = {
  ap: {
    body: [[0, 0], [0.019, 0], [0.0255, 0.004], [R * 0.97, 0.012], [R, 0.02], [R, 0.115], [R * 0.99, 0.13], [R * 0.93, 0.15], [R * 0.82, 0.172], [R * 0.64, 0.195], [R * 0.42, 0.214],
      [R * 0.2, 0.225], [R * 0.06, 0.229], [0, 0.23]],
    band: [[R * 1.02, 0.028], [R * 1.07, 0.031], [R * 1.07, 0.052], [R * 1.02, 0.056]],
  },
  apcbc: {
    body: [[0, 0], [0.019, 0], [0.0255, 0.004], [R * 0.97, 0.012], [R, 0.02], [R, 0.112], [R * 0.99, 0.126], [R * 0.92, 0.145], [R * 0.8, 0.165], [R * 0.7, 0.178], [R * 0.7, 0.18]],
    cap: [[R * 0.7, 0.178], [R * 0.74, 0.185], [R * 0.6, 0.205], [R * 0.4, 0.222], [R * 0.2, 0.232], [R * 0.05, 0.2355], [0, 0.236]],
    wind: [[0, 0.2355], [R * 0.16, 0.236], [R * 0.2, 0.248], [R * 0.12, 0.266], [R * 0.05, 0.28], [0, 0.285]],
    band: [[R * 1.02, 0.028], [R * 1.07, 0.031], [R * 1.07, 0.052], [R * 1.02, 0.056]],
  },
  he: {
    body: [[0, 0], [0.019, 0], [0.0255, 0.004], [R * 0.97, 0.012], [R, 0.02], [R, 0.1], [R * 0.98, 0.115], [R * 0.88, 0.136], [R * 0.7, 0.155], [R * 0.52, 0.168], [R * 0.4, 0.172]],
    fuze: [[R * 0.4, 0.172], [R * 0.42, 0.178], [R * 0.42, 0.19], [R * 0.34, 0.196], [R * 0.3, 0.206], [R * 0.12, 0.214], [0, 0.216]],
    band: [[R * 1.02, 0.026], [R * 1.07, 0.029], [R * 1.07, 0.05], [R * 1.02, 0.054]],
    stripe: [[R * 1.003, 0.108], [R * 1.003, 0.122]],
  },
  apds: {
    core: [[0, 0], [0.0105, 0], [0.0125, 0.01], [0.0125, 0.18], [0.011, 0.2], [0.007, 0.235], [0.003, 0.255], [0, 0.262]],
    sabot: [[0.0125, 0.004], [R * 0.9, 0.006], [R, 0.02], [R, 0.1], [R * 0.94, 0.122], [R * 0.7, 0.145], [R * 0.45, 0.158], [0.0125, 0.168]],
    band: [[R * 1.02, 0.026], [R * 1.07, 0.029], [R * 1.07, 0.046], [R * 1.02, 0.05]],
  },
};

/** Total vertex count of a model, so tests can see the detail level. */
export function shellVertexCount(kind) { return PROFILES[kind] ? Object.values(PROFILES[kind]).reduce((n, p) => n + p.length, 0) : 0; }

/** Build the shell for a round id ('ap' | 'apcbc' | 'he' | 'apds'). Returns {group, dispose}. */
export function buildShell(kind = 'ap') {
  const prof = PROFILES[kind] ?? PROFILES.ap, own = [], group = new THREE.Group();
  const mat = (c, metal, rough, extra = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, metalness: metal, roughness: rough, ...extra }); own.push(m); return m; };
  const steel = mat(0x8a8d90, 0.9, 0.28), dark = mat(0x1f2022, 0.7, 0.4), brass = mat(0xb5792f, 0.85, 0.32), copper = mat(0xb4693b, 0.9, 0.3), black = mat(0x141415, 0.15, 0.55), white = mat(0xeceae4,
    0.05, 0.5, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), red = mat(0xd4301a, 0.05, 0.5, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    cap = mat(0xbfc2c4, 0.9, 0.22), paintHE = mat(0x6b6a2c, 0.3, 0.6), yellow = mat(0xd9b73a, 0.2, 0.6);
  const lathe = (pts, material, seg = 36, phi0 = 0, phiLen = Math.PI * 2) => {
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, phi0, phiLen); own.push(g);
    const m = new THREE.Mesh(g, material); group.add(m); return m;
  };
  const centre = kind === 'apds' ? 0.13 : 0.115;
  const paintedAP = kind === 'ap' || kind === 'apcbc';   /* the museum round: black body, white painted nose with a red band, copper driving band */
  const bodyMat = kind === 'he' ? paintHE : paintedAP ? black : steel;
  if (prof.body) lathe(prof.body, bodyMat);
  if (prof.cap) lathe(prof.cap, paintedAP ? white : cap);
  if (prof.wind && !paintedAP) lathe(prof.wind, steel, 24);   /* the painted round is blunt: a white cap and no spike */
  if (prof.fuze) lathe(prof.fuze, steel, 24);
  { /* paint over the nose: white from the ogive up, then a red band across it */
    const rAt = (pts, y) => {
      for (let i = 1; i < pts.length; i++) if (pts[i][1] >= y && pts[i][1] > pts[i - 1][1]) { const a = pts[i - 1], b = pts[i], k = (y - a[1]) / (b[1] - a[1]); return a[0] + (b[0] - a[0]) * k; }
      return 0;
    };
    const slice = (pts, y0, y1, sc, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const y = y0 + (y1 - y0) * i / n; return [rAt(pts, y) * sc, y]; });
    if (kind === 'ap') { lathe(slice(prof.body, 0.138, 0.2295, 1.012, 14), white, 40); lathe(slice(prof.body, 0.168, 0.186, 1.02, 4), red, 40); }
    if (kind === 'apcbc') { lathe(slice(prof.cap, 0.18, 0.235, 1.012, 10), white, 40); lathe(slice(prof.cap, 0.195, 0.208, 1.02, 4), red, 40); }
  }
  if (prof.stripe) lathe(prof.stripe, yellow, 36);
  const band = prof.band ? lathe(prof.band, paintedAP ? copper : brass, 36) : null;
  if (prof.core) lathe(prof.core, mat(0x2a2a2c, 0.5, 0.45), 20);
  const sabot = [];   // the petals: they fall away at the muzzle (range/muzzlefx.js throws them), so the shell in flight is the bare dart. The driving band is part of the sabot and goes with them
  if (prof.sabot && band) sabot.push(band);
  if (prof.sabot) for (let i = 0; i < 3; i++) sabot.push(lathe(prof.sabot, steel, 10, i * Math.PI * 2 / 3 + 0.12, Math.PI * 2 / 3 - 0.24));
  // a ring of knurled grooves in the driving band: thin dark rings
  const grooveG = new THREE.TorusGeometry(R * 1.07, 0.0009, 5, 36); own.push(grooveG);
  const gm = mat(0x3d2a12, 0.4, 0.6);
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(grooveG, gm);
    t.rotation.x = Math.PI / 2;
    t.position.y = (prof.band ? prof.band[1][1] : 0.03) + 0.004 + i * 0.0045;
    group.add(t);
    if (prof.sabot) sabot.push(t);
  }
  // the base: a recessed steel base plate with a dark rim and a tracer cup, its compound glowing white-hot at the centre and orange at the edge
  const nParts = group.children.length;
  { const rimG = new THREE.TorusGeometry(0.0158, 0.0016, 8, 28); own.push(rimG); const rim = new THREE.Mesh(rimG, dark); rim.rotation.x = Math.PI / 2; rim.position.y = 0.0006; group.add(rim);
    const plateG = new THREE.CircleGeometry(0.0158, 28);
    own.push(plateG);
    const plate = new THREE.Mesh(plateG, mat(0x55585b, 0.85, 0.35));
    plate.rotation.x = Math.PI / 2;
    plate.position.y = -0.0004;
    group.add(plate);
    const N = 32, px = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const r = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2, k = Math.min(1, r), i = 4 * (y * N + x);
      px[i] = 255;
      px[i + 1] = Math.round(235 - 120 * k);
      px[i + 2] = Math.round(200 - 190 * k);
      px[i + 3] = r > 1 ? 0 : 255;
    }
    const tt = new THREE.DataTexture(px, N, N); tt.minFilter = tt.magFilter = THREE.LinearFilter; tt.generateMipmaps = false; tt.needsUpdate = true; own.push(tt);
    const tr = new THREE.MeshBasicMaterial({ map: tt, transparent: true, toneMapped: false }); own.push(tr);
    const trG = new THREE.CircleGeometry(0.0085, 20); own.push(trG);
    const disc = new THREE.Mesh(trG, tr); disc.rotation.x = Math.PI / 2; disc.position.y = -0.0007; group.add(disc);
    const ringG = new THREE.TorusGeometry(0.0105, 0.0008, 6, 24);
    own.push(ringG);
    const ring = new THREE.Mesh(ringG, brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.0002;
    group.add(ring);
  }
  if (prof.core) for (const o of group.children.slice(nParts)) o.scale.multiplyScalar(0.0125 / 0.0175);   // the dart's base is slimmer than a full-bore shell's
  group.position.y = -centre;   // pivot about the middle so it tumbles around its centre of mass
  const holder = new THREE.Group(); holder.add(group);
  return { group: holder, spinNode: group, sabot, length: kind === 'apcbc' ? 0.285 : kind === 'apds' ? 0.262 : kind === 'he' ? 0.216 : 0.23, dispose() { own.forEach((o) => o.dispose()); } };
}

/** The shot of a round as ONE static geometry in the same paint as the one in flight (black body, white nose, red band, copper band),
 *  for rounds that stand in crates or sit in the breech: one draw each. Base at y = 0, nose along +y, vertex colours; the caller supplies the material. */
export function staticShot(kind = 'ap') {
  const sh = buildShell(kind), parts = [];
  sh.group.updateMatrixWorld(true);
  sh.group.traverse((o) => {
    if (!o.isMesh || o.material.isMeshBasicMaterial || o.geometry.type === 'TorusGeometry' || o.geometry.type === 'CircleGeometry') return;
    const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); g.translate(0, kind === 'apds' ? 0.13 : 0.115, 0);   // the shell's own centre offset
    const n = g.attributes.position.count, c = new Float32Array(n * 3), col = o.material.color;
    for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (g.index) { const ni = g.toNonIndexed(); g.dispose(); parts.push(ni); } else parts.push(g);
  });
  const geometry = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose()); sh.dispose();
  return geometry;
}

/** The three sabot petals of the APDS round, each a separate geometry centred on itself, with where its centre sits on the shell
 *  (base at y = 0, nose along +y) and its outward direction. For the replay, where they peel away from the dart as it leaves the barrel. */
export function sabotPetals() {
  const pts = PROFILES.apds.sabot.map(([r, y]) => new THREE.Vector2(r, y)), out = [];
  for (let i = 0; i < 3; i++) {
    const phi0 = i * Math.PI * 2 / 3 + 0.12, len = Math.PI * 2 / 3 - 0.24, g = new THREE.LatheGeometry(pts, 10, phi0, len);
    g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3());
    g.translate(-c.x, -c.y, -c.z);
    const mid = phi0 + len / 2;   // a lathe point at angle phi sits at (r sin phi, y, r cos phi)
    out.push({ geometry: g, centre: c, dir: new THREE.Vector3(Math.sin(mid), 0, Math.cos(mid)) });
  }
  return out;
}
