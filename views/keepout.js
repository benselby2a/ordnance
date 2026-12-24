// The space the crew camera may not enter: a smooth shell round the gun, so zooming or orbiting never puts the eye inside the metal or so close
// that the near plane cuts it open. The shell is the convex outline of a few points on the gun, pushed out by `margin`; being convex, the
// nearest allowed distance changes smoothly as the camera circles.
const N = 90, DIRS = Array.from({ length: N }, (_, i) => { const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [r * Math.cos(a), y, r * Math.sin(a)]; });
for (const s of [-1, 1]) DIRS.push([s, 0, 0], [0, s, 0], [0, 0, s]);

/** How far from `centre` along the unit direction `dir` the eye must be to stay `margin` m clear of `points` ([x, y, z] each; centre inside them). */
export function nearestAllowed(centre, dir, points, margin) {
  let best = Infinity;
  for (const n of DIRS) {
    const along = dir[0] * n[0] + dir[1] * n[1] + dir[2] * n[2]; if (along < 1e-3) continue;
    let h = 0; for (const p of points) h = Math.max(h, (p[0] - centre[0]) * n[0] + (p[1] - centre[1]) * n[1] + (p[2] - centre[2]) * n[2]);
    best = Math.min(best, (h + margin) / along);
  }
  return best;
}

/** Points on the outline of the 6-pounder about its trunnion at (x, 0, z): wheels, shield, breech at full recoil, spades, and the muzzle where it is now. */
export function gunOutline(x, z, muzzle, swing = 0) {
  const c = Math.cos(swing), s = Math.sin(swing), turn = (a, y, b) => [x + a * c + b * s, y, z - a * s + b * c];   // what turns with the gun
  const out = [[muzzle.x, muzzle.y + 0.08, muzzle.z], [muzzle.x, muzzle.y - 0.08, muzzle.z], turn(-0.8, 1.27, 0.2), turn(0.62, 1.27, 0.1), turn(-0.5, 1.05, 0.8), turn(-0.13, 1.06, 1.4), turn(0.24, 1.3, 0.55), turn(0.24, 1.06, 1.4)];
  for (const k of [-1, 1]) out.push([x + k * 0.87, 0, z - 0.3], [x + k * 0.87, 0.8, z + 0.1], [x + k * 0.87, 0, z + 0.5], [x + k * 0.85, 1.26, z - 0.36], [x + k * 1.3, 0, z + 3.12], [x + k * 1.25, 0.3, z + 2.95]);
  return out;
}

/**
 * The greatest clipping distance from `least` to `far` at which every corner of the cut is over the ground. Nothing nearer than that distance is drawn,
 * so where the cut dips into the ground there is a hole in it, and the player sees underneath.
 * @param {{pos:number[], right:number[], up:number[], ahead:number[], tan:number, aspect:number}} eye  tan: of half the upright field of view
 */
export function nearClear({ pos, right, up, ahead, tan, aspect }, groundAt, far, least, spare = 0.05) {
  const over = (n) => [-1, 0, 1].every((i) => [-1, 1].every((j) => {
    const [x, y, z] = [0, 1, 2].map((k) => pos[k] + n * (ahead[k] + right[k] * i * tan * aspect + up[k] * j * tan)); return y > groundAt(x, z) + spare;
  }));
  for (let n = far; n > least; n -= 0.1) if (over(n)) return n;
  return least;
}
