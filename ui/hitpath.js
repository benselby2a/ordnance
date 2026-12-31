// The path of a shell about the point where it struck, for the picture on the shot report: the way in, then what it did next. Pure, so it is
// tested in Node. Points and directions are [x, y, z] in metres, y up.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const n = Math.sqrt(dot(a, a)) || 1; return a.map((v) => v / n); };
const along = (p, d, k) => p.map((v, i) => v + d[i] * k);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const UP = [0, 1, 0];

export const REACH = 5;   // how far from the hit the path is drawn (m): past the edge of the picture

/**
 * The legs of the path: 'in' always, then 'off' (glanced away) or 'inside' (through the plate, `depth` metres on).
 * @param {{hit:number[], dir:number[], normal:?number[], outcome:string, inside:?number[], depth:number}} shot
 *   dir: the way the shell was going; normal: out of the skin; inside: the way it went on once through
 */
export function shellPath({ hit, dir, normal = null, outcome, inside = null, depth = 0 }) {
  const d = unit(dir), legs = [{ kind: 'in', from: along(hit, d, -REACH), to: [...hit] }];
  if (outcome === 'ricochet' && normal) {   // off along the mirror of its path, as the shell on the range goes
    const n = unit(normal);
    legs.push({ kind: 'off', from: [...hit], to: along(hit, unit(along(d, n, -2 * dot(d, n))), REACH) });
  } else if (outcome === 'perforated') legs.push({ kind: 'inside', from: [...hit], to: along(hit, unit(inside ?? d), Math.max(0.4, Math.min(3, depth || 1))) });
  return legs;
}

/** Directions to look at the hit from, the best first: from the side of the path, so the way in and the way off both show, then more and more from in front of the plate. */
export function viewsOfHit(dir, normal) {
  const d = unit(dir), n = normal ? unit(normal) : d.map((v) => -v);
  let side = cross(d, n); if (dot(side, side) < 0.02) side = cross(d, UP);   // struck square on: any side will do
  side = unit(side); if (Math.abs(side[1]) > 0.7) side = unit(cross(n, UP));   // glanced off sideways: along the plate, not from straight above or below
  const out = [];
  for (const face of [0.6, 1.1, 2]) for (const s of [1, -1]) out.push(unit([0, 1, 2].map((i) => side[i] * s + n[i] * face + UP[i] * 0.3)));
  out.push(unit([0, 1, 2].map((i) => n[i] - d[i] * 0.6 + UP[i] * 0.2)));   // the last resort: square on, a little towards the gun
  return out;
}

export const PATH_TEXT = { ricochet: 'it glanced off', perforated: 'it went through the armour', burst: 'it burst on the armour' };
