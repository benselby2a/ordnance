// Shell and impact markers (task 1.C6): a tracer that plays a trajectory back by time, a faint path
// line, a dust puff and a ground ring at the impact. Draw-only-when-needed: update() returns true
// while anything is still moving, so the engine keeps drawing exactly that long.
// Playback reads only a trajectory (render frame: t, pos) from the sim; it never touches sim state.
import * as THREE from 'three';

const PUFF_N = 36, PUFF_S = 3.2;   // particles, seconds of life

/** @param {THREE.Scene} scene @param {(x:number,z:number)=>number} groundAt */
export function createShotFx(scene, groundAt, { onLand } = {}) {
  const group = new THREE.Group(); scene.add(group);
  const own = [];
  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffa040, toneMapped: false }); own.push(tracerMat);
  const tracer = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), tracerMat); own.push(tracer.geometry);
  tracer.visible = false; group.add(tracer);

  const pathMat = new THREE.LineBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.35, depthWrite: false }); own.push(pathMat);
  let path = null;

  const ringMat = new THREE.MeshBasicMaterial({ color: 0xb3261e, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }); own.push(ringMat);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), ringMat); own.push(ring.geometry);
  ring.rotation.x = -Math.PI / 2; ring.visible = false; group.add(ring);

  const puffGeo = new THREE.BufferGeometry(); own.push(puffGeo);
  const puffPos = new Float32Array(PUFF_N * 3), puffVel = new Float32Array(PUFF_N * 3);
  puffGeo.setAttribute('position', new THREE.BufferAttribute(puffPos, 3));
  // a soft round sprite, computed here so no image file is needed
  const N = 32, px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2, a = Math.max(0, 1 - d), i = 4 * (y * N + x);
    px[i] = px[i + 1] = px[i + 2] = 255; px[i + 3] = Math.round(255 * a * a * (3 - 2 * a));
  }
  const sprite = new THREE.DataTexture(px, N, N); sprite.needsUpdate = true; own.push(sprite);
  const puffMat = new THREE.PointsMaterial({ map: sprite, color: 0xb89a70, size: 1, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false }); own.push(puffMat);
  const puff = new THREE.Points(puffGeo, puffMat); puff.frustumCulled = false; puff.visible = false; group.add(puff);

  let traj = null, clock = 0, puffAge = -1, puffBase = 1, flying = false;
  const at = new THREE.Vector3();

  function sampleAt(t) {   // linear interpolation along the stored samples
    const T = traj.t, P = traj.pos; let lo = 0, hi = T.length - 1;
    if (t >= T[hi]) return at.set(P[3 * hi], P[3 * hi + 1], P[3 * hi + 2]);
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; }
    const f = (t - T[lo]) / (T[hi] - T[lo] || 1);
    return at.set(P[3 * lo] + f * (P[3 * hi] - P[3 * lo]), P[3 * lo + 1] + f * (P[3 * hi + 1] - P[3 * lo + 1]), P[3 * lo + 2] + f * (P[3 * hi + 2] - P[3 * lo + 2]));
  }

  function clear() {
    flying = false; traj = null; tracer.visible = false; ring.visible = false; puff.visible = false; puffAge = -1; debAge = -1; deb.visible = false;
    if (path) { group.remove(path); path.geometry.dispose(); path = null; }
  }

  // debris from a wall or parapet: small chunks thrown out and falling, brick-red or sand-coloured
  const DEB_N = 40, debPos = new Float32Array(DEB_N * 3), debVel = new Float32Array(DEB_N * 3), debGeo = new THREE.BufferGeometry(); own.push(debGeo);
  debGeo.setAttribute('position', new THREE.BufferAttribute(debPos, 3));
  const debMat = new THREE.PointsMaterial({ color: 0x9a4a35, size: 0.14, sizeAttenuation: true, transparent: true, opacity: 1, depthWrite: false }); own.push(debMat);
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
  let burst = null;   // {craterRadius} for an HE round: a bigger, darker burst and a scorched crater disc
  const crater = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: 0x1b1612, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  crater.rotation.x = -Math.PI / 2; crater.visible = false; group.add(crater);
  function impactAt(p) {
    if (burst?.debris) throwDebris(p, burst.debris);
    if (burst && burst.craterRadius > 0) { crater.position.set(p.x, groundAt(p.x, p.z) + 0.03, p.z); crater.scale.setScalar(burst.craterRadius); crater.visible = true; } else crater.visible = false;
    const g = groundAt(p.x, p.z), d = Math.hypot(p.x - lastCam.x, p.z - lastCam.z);
    puffBase = Math.max(0.6, 0.012 * d);                          // scales so it reads from far away
    ring.position.set(p.x, g + 0.05, p.z); ring.scale.setScalar(Math.max(1.5, 0.014 * d)); ring.visible = true;
    for (let i = 0; i < PUFF_N; i++) {
      puffPos[3 * i] = p.x; puffPos[3 * i + 1] = g + 0.2; puffPos[3 * i + 2] = p.z;
      const a = (i * 2.399963) % (Math.PI * 2), r = 0.3 + (i % 5) * 0.18;
      const k = burst?.big ? 3 : 1; puffVel[3 * i] = Math.cos(a) * r * k; puffVel[3 * i + 1] = (0.6 + (i % 7) * 0.25) * k; puffVel[3 * i + 2] = Math.sin(a) * r * k;
    }
    puffGeo.attributes.position.needsUpdate = true; puffAge = 0; puff.visible = true;
  }
  const lastCam = new THREE.Vector3();

  return {
    group, get flying() { return flying; },
    /** Start playback of a trajectory {t: Float64Array, pos: Float64Array (x,y,z per sample)}. */
    launch(trajectory, cameraPos) {
      clear(); traj = trajectory; clock = 0; flying = true; lastCam.copy(cameraPos || at.set(0, 0, 0));
      const n = traj.t.length, line = new THREE.BufferGeometry();
      line.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(traj.pos), 3));
      path = new THREE.Line(line, pathMat); path.frustumCulled = false; group.add(path);
      tracer.visible = true;
    },
    clear,
    /** Mark the next landing as a high-explosive burst ({craterRadius} in metres) or null for a plain strike. */
    setBurst(b) { burst = b; },
    /** The chase-camera pose behind the shell: where to stand and where to look. False when no shell is flying. */
    pose(outPos, outTarget) {
      if (!flying) return false;
      const end = traj.t[traj.t.length - 1], a = sampleAt(Math.min(clock, end)); outTarget.copy(a);
      const b = sampleAt(Math.min(clock + 0.03, end)); const dx = b.x - outTarget.x, dy = b.y - outTarget.y, dz = b.z - outTarget.z, l = Math.hypot(dx, dy, dz) || 1;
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
        const p = sampleAt(Math.min(clock, end));
        tracer.position.copy(p);
        const dist = Math.hypot(p.x - lastCam.x, p.y - lastCam.y, p.z - lastCam.z);
        tracer.scale.setScalar(0.04 + 0.0035 * dist);
        if (clock >= end) { flying = false; tracer.visible = false; impactAt(p); onLand?.(p, dist); } else moving = true;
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
    dispose() { clear(); scene.remove(group); own.forEach((o) => o.dispose()); },
  };
}
