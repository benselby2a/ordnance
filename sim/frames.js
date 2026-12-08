// The only place ballistic and render coordinates are converted (docs/conventions.md, Coordinate frames).
//   Ballistic (core/): x downrange, y up, z right; origin at the trunnion axis.
//   Render (three.js): x right, y up, -z downrange; origin on the ground at the firing point.
// render = (ballistic.z, ballistic.y, -ballistic.x) + trunnion position. A pure rotation (determinant +1).
// The trunnion position comes from data/range.js, so "1,000 yd" means the same thing everywhere.

/** @param {typeof import('../data/range.js').default} range @returns {{x:number,y:number,z:number}} trunnion in the render frame */
export function trunnionRender(range) {
  return { x: 0, y: range.trunnionHeight.v, z: range.trunnionOffset.v };   // offset is behind the ground origin = +z
}

/** Ballistic point or vector to the render frame. Pass `vector: true` for velocities (no origin shift). */
export function toRender(b, origin, vector = false) {
  const o = vector ? { x: 0, y: 0, z: 0 } : origin;
  return { x: b.z + o.x, y: b.y + o.y, z: -b.x + o.z };
}

/** Render point or vector to the ballistic frame. */
export function toBallistic(r, origin, vector = false) {
  const o = vector ? { x: 0, y: 0, z: 0 } : origin;
  return { x: -(r.z - o.z), y: r.y - o.y, z: r.x - o.x };
}

/** Ground height in the ballistic frame (y relative to the trunnion) from a render-frame groundAt(x, z). */
export function ballisticGround(groundAtRender, origin) {
  return (bx, bz) => {
    const r = toRender({ x: bx, y: 0, z: bz }, origin);
    return groundAtRender(r.x, r.z) - origin.y;
  };
}
