// The picture on the shot report: a close look at the place the shell struck, with its path drawn over it (ui/hitpath.js). It is taken the moment the
// shell lands, before the blast, the smoke or the wreck can hide it, and kept until the report is shown. `d` carries the app's parts.
import * as THREE from 'three';
import { shellPath, viewsOfHit, PATH_TEXT } from './hitpath.js';

const STAND_OFF = 6, HALF_W = 1.6, HALF_H = HALF_W * 9 / 16;   // the camera stands this far from the hit and takes in this much either side of it (m)
const INK = { in: '#ffd34d', off: '#ff8a3d', inside: '#ff5a4a' };
const arr = (p) => [p.x, p.y, p.z], vec = (a) => new THREE.Vector3(...a);

export function createHitPicture(d) {
  const { camera, cams } = d;
  let taking = false, kept = null;
  /**
   * Draw the world once from `pos`, looking at `at`, into the middle of `cv` (16:9) without disturbing the player's camera.
   * @returns {(p: THREE.Vector3) => ?number[]} where a point of the world falls on `cv` (null: behind the camera)
   */
  function snapshot(cv, pos, at, fov) {
    const was = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov, near: camera.near }, src = d.renderer.domElement;
    const u = d.engine.lens.uniforms, calm = { uZoom: 0, uHeatR: 0, uShim: 0, uExpo: 1 }, lens = Object.keys(calm).map((k) => [k, u[k].value]); let toCv;   // the jolt and the heat of the shot belong to the player's own view
    taking = true;
    try {
      camera.fov = fov; camera.near = 0.3; camera.updateProjectionMatrix(); camera.position.copy(pos); camera.lookAt(at); camera.updateMatrixWorld();
      const view = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), back = camera.matrixWorldInverse.clone();
      for (const k in calm) u[k].value = calm[k];
      d.engine.single = true; d.engine.renderWorld();
      const sw = Math.min(src.width, Math.round(src.height * 16 / 9)), sh = Math.min(src.height, Math.round(sw * 9 / 16)), sx = (src.width - sw) / 2, sy = (src.height - sh) / 2;
      cv.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
      toCv = (p) => {
        if (p.clone().applyMatrix4(back).z > -0.3) return null;
        const q = p.clone().applyMatrix4(view); return [((q.x + 1) / 2 * src.width - sx) * cv.width / sw, ((1 - q.y) / 2 * src.height - sy) * cv.height / sh];
      };
    } finally {
      for (const [k, v] of lens) u[k].value = v;
      taking = false; d.engine.single = false;
      camera.fov = was.fov; camera.near = was.near; camera.updateProjectionMatrix(); camera.position.copy(was.p); camera.quaternion.copy(was.q); camera.updateMatrixWorld();
      cams.redraw(); d.engine.invalidate();
    }
    return toCv;
  }

  function line(g, a, b, colour, dash) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w, c] of [[8, 'rgba(20,18,12,.75)'], [4, colour]]) {
      g.setLineDash(dash ? [10, 9] : []); g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
    }
    g.setLineDash([]);
  }
  /** An arrow head at `at`, pointing the way from `a` to `b`. */
  function head(g, a, b, at, colour) {
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
    g.save(); g.translate(...at); g.rotate(t); g.beginPath(); g.moveTo(13, 0); g.lineTo(-9, -10); g.lineTo(-9, 10); g.closePath();
    g.fillStyle = colour; g.strokeStyle = 'rgba(20,18,12,.75)'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore();
  }
  /** The point on a to b, `k` of the way along what shows of it (it may run off the picture). */
  function onPicture(cv, a, b, k) {
    const m = 14, inside = (p) => p[0] > m && p[0] < cv.width - m && p[1] > m && p[1] < cv.height - m, at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const seen = Array.from({ length: 101 }, (_, i) => i / 100).filter((t) => inside(at(t))); return seen.length ? at(seen[Math.round((seen.length - 1) * k)]) : null;
  }
  function drawPath(cv, legs, toCv, burst) {
    const g = cv.getContext('2d'), hit = toCv(vec(legs[0].to));
    for (const leg of [...legs].reverse()) {   // the way in last, over the rest
      const a = toCv(vec(leg.from)), b = toCv(vec(leg.to)); if (!a || !b) continue;
      const c = INK[leg.kind]; line(g, a, b, c, leg.kind === 'inside');
      const at = leg.kind === 'inside' ? b : onPicture(cv, a, b, leg.kind === 'in' ? 0.5 : 0.92); if (at && Math.hypot(b[0] - a[0], b[1] - a[1]) > 24) head(g, a, b, at, c);
    }
    if (!hit) return;
    g.strokeStyle = 'rgba(20,18,12,.75)'; g.lineWidth = 6; g.beginPath(); g.arc(...hit, burst ? 20 : 10, 0, 7); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke();
  }

  return {
    snapshot,
    /** The world is being drawn for the picture, not for the player. */
    get taking() { return taking; },
    /** A shot has landed: photograph the hit. `full`: its whole path in the world, past the hit; `skin`: {point, normal} where it met the model. */
    take(r, full, skin) {
      const a = r.armour; if (kept?.key === r.hash) return;   // a replay lands the same shell again
      kept = null;
      const S = d.slot; if (!a?.tank || a.plateId === 'ground' || !skin || !['panzer', 'truck', 'halftrack'].includes(S?.targetSpec?.kind) || !full) return;
      try {
        const T = full.t, P = full.pos, at3 = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]], o = arr(d.toView(a.pos)), hit = arr(skin.point), n = T.length;
        let i0 = 0, i1 = -1; while (i0 < n - 1 && T[i0 + 1] < a.t - 1e-4) i0++; for (let i = i0; i < n; i++) if (T[i] > a.t + 1e-6) { i1 = i; break; }
        const less = (p, q) => p.map((v, i) => v - q[i]), dir = less(o, at3(i0)), on = i1 > 0 ? less(at3(i1), o) : null, normal = arr(skin.normal);
        const legs = shellPath({ hit, dir, normal, outcome: a.outcome, inside: on, depth: on ? Math.hypot(...less(at3(n - 1), o)) : 0 });
        const C = vec(hit); let pos = null;
        for (const v of viewsOfHit(dir, normal)) {
          const D = vec(v), q = C.clone().addScaledVector(D, STAND_OFF); q.y = Math.max(q.y, d.groundAt(q.x, q.z) + 0.5); D.copy(q).sub(C).normalize();
          const seen = S.panzer3d.surfaceAt(C, D.clone().negate()); pos ??= q;
          if (seen && seen.point.distanceTo(C) < 0.12) { pos = q; break; }   // nothing of the vehicle stands between
        }
        const cv = Object.assign(document.createElement('canvas'), { width: 480, height: 270 }), hidden = d.hide.flatMap((g) => g.children).filter((o) => o.visible && !o.isLight);   // never a light: with one fewer, every shader would be built again
        hidden.forEach((g) => { g.visible = false; });
        try {
          const toCv = snapshot(cv, pos, C, 2 * Math.atan(Math.max(HALF_H, HALF_W / camera.aspect) / STAND_OFF) * 180 / Math.PI);
          drawPath(cv, legs, toCv, a.outcome === 'burst');
        } finally { hidden.forEach((g) => { g.visible = true; }); }
        kept = { key: r.hash, cv, slot: S, legs: legs.map((l) => l.kind), label: `Where the shell struck, with its path: ${PATH_TEXT[a.outcome] ?? 'the armour stopped it'}` };
      } catch (err) { kept = null; window.__thumbErr = String(err); }
    },
    /** Put the picture of the last hit on `cv`. @returns {boolean} false when there is none (a burst beside the vehicle, a plate, a wall) */
    show(cv) {
      if (!kept) return false;
      cv.getContext('2d').drawImage(kept.cv, 0, 0); cv.setAttribute('aria-label', kept.label); cv.dataset.path = kept.legs.join(' '); return true;
    },
    clear() { kept = null; },
  };
}
