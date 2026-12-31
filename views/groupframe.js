// Where the target view stands to take in several targets at once: high up, looking down on them, as close as shows each one whole and clear of the
// controls along the bottom. Pure, so it is tested in Node. Points are [x, y, z] in metres, y up.

export const EL = 20 * Math.PI / 180;   // how far down the camera looks
const ROOM = 4.5, EDGE = 0.95, TOP = 0.8, FOOT = 0.5, FOOT_WIDE = 0.15;   // room round the middle of a vehicle (m); how much of the half picture may be used to the sides, above and below
// (on a wide screen the camera buttons stand higher in the picture)

/**
 * @param {number[][]} pts  the middles of the targets @param {number[]} along  level unit direction from them towards the camera
 * @param {{h:number, v:number}} tan  of half the field of view, across and upright
 * @returns {{at:number[], fit:number}} the point to look at and how far off to stand
 */
export function groupFrame(pts, [ax, , az], tan) {
  const n = pts.length, mid = [0, 1, 2].map((k) => pts.reduce((a, p) => a + p[k], 0) / n), c = Math.cos(EL), s = Math.sin(EL), foot = tan.h > tan.v ? FOOT_WIDE : FOOT;
  const parts = pts.map((p) => { const x = p[0] - mid[0], z = p[2] - mid[2]; return { near: x * ax + z * az, y: p[1] - mid[1], side: Math.abs(x * az - z * ax) }; });
  // looking at a point this side of the middle lifts the targets up the picture, clear of the controls: take whichever lets the camera stand closest
  const reach = Math.max(...parts.map((p) => p.near)); let best = null;
  for (let i = 0; i <= 12; i++) {
    const lean = (reach + 6) * i / 10; let fit = 14;
    for (const { near, y, side } of parts) {
      const f = near - lean, closer = f * c + y * s, up = y * c - f * s;
      fit = Math.max(fit, closer + (side + ROOM) / (tan.h * EDGE), closer + (up > 0 ? (up + 2) / (tan.v * TOP) : (2 - up) / (tan.v * foot)));
    }
    if (!best || fit < best.fit - 0.01) best = { fit, at: [mid[0] + ax * lean, mid[1], mid[2] + az * lean] };
  }
  return best;
}
