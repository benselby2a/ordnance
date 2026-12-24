// The desert range's height function and its mesh grid. Pure maths (no three.js), so
// Node tests can compare the height function with the rendered triangles (task 1.L2).
// Render frame: x right, y up, -z downrange, origin on the ground at the firing point.
//
//   - a flat, level pad around the firing point and a level lane (|x| < 45 m) down the range
//   - sweeping Saharan dunes, 2 to 7 m high, either side of the lane, and a small oasis hollow with a pond
//   - low ridges (long swells) across the far end, 2.3 to 3.3 km downrange
//   - everything blends to height 0 at the edges, so the ground beyond is a flat plane at 0
import { mulberry32 } from '../render/params.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const EXTENT = { xMin: -500, xMax: 500, zMax: 350, zMin: -3400 };   // grid bounds, m

// Lattice value noise: a fixed table of random values, wrapped, smoothly interpolated.
function makeNoise(seed) {
  const rnd = mulberry32(seed), N = 256, tab = new Float64Array(N * N);
  for (let i = 0; i < tab.length; i++) tab[i] = rnd();
  const at = (i, j) => tab[((j & 255) << 8) | (i & 255)];
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;   // 0..1
  };
}

/** The oasis: a small pond in a shallow hollow beside the range, ringed with palms (range/oasis.js). Render frame, metres. */
export const OASIS = { x: -72, z: -88, pond: 7, hollow: 22, depth: 0.5 };

/** The Sicilian fields: broad rolling swells cut into flat terraces (treads) with short steep risers, a level lane down the middle, a dry stream bed
 *  running downrange on the right with an embankment (the bridge's) across it, and long hills at the far end. Render frame, metres. */
export const STREAM = { x: 110, half: 6, depth: 3.2, bridgeZ: -420, bridgeHalf: 6 };
function makeTerraces(seed) {
  const n1 = makeNoise(seed ^ 0x1234567), n2 = makeNoise(seed ^ 0x2345678), n3 = makeNoise(seed ^ 0x3456789);
  const STEP = 1.5;
  return (x, z) => {
    const d = -z;
    const pad = Math.min(smooth(30, 90, Math.hypot(x, z)), smooth(45, 95, Math.abs(x)), 1);
    const swell = (n1(x / 240 + 3, z / 240 + 8) - 0.45) * 2 * (6 + 5 * n3(x / 650 + 2, z / 650 + 4)) + (n2(x / 70 + 9, z / 70 + 1) - 0.5) * 2 * 0.9;
    const q = Math.max(0, swell + 3) / STEP, f = q - Math.floor(q), terr = (Math.floor(q) + smooth(0.8, 1, f)) * STEP;   // a flat tread, then a steep riser
    const ridge = smooth(1800, 2500, d) * (1 - smooth(2700, 3350, d)) * (1 - smooth(60, 480, Math.abs(x))) * (14 + 46 * n3(x / 700 + 5, z / 700 + 3));   // the far hills are a rounded swell that dies away on every side, not a block with cut edges
    const edge = (1 - smooth(330, 480, Math.abs(x))) * (1 - smooth(3000, 3300, d)) * (1 - smooth(150, 300, z));
    const bed = (1 - smooth(1.5, STREAM.half + 3, Math.abs(x - STREAM.x))) * smooth(60, 120, d) * (1 - smooth(1500, 1800, d));   // the stream bed
    const bridge = 1 - smooth(STREAM.bridgeHalf - 1, STREAM.bridgeHalf + 3, Math.abs(z - STREAM.bridgeZ));   // the embankment the road runs over
    return edge * (pad * terr + ridge - STREAM.depth * bed * (1 - bridge));
  };
}

/** The Normandy bocage: small gentle swells like pasture, a level lane and firing pad, a long rise at the far end. Render frame, metres. */
function makeBocage(seed, lane = true) {
  const n1 = makeNoise(seed ^ 0x1234567), n2 = makeNoise(seed ^ 0x2345678), n3 = makeNoise(seed ^ 0x3456789);
  return (x, z) => {
    const d = -z;
    const pad = Math.min(smooth(30, 90, Math.hypot(x, z)), smooth(45, 95, Math.abs(x)), 1);
    const flat = 0.35 + 0.65 * smooth(18, 60, Math.abs(x));   // flatter along the line of fire, so targets stand on level ground
    const swell = (n1(x / 130 + 3, z / 130 + 8) - 0.5) * 2 * (2.2 + 1.6 * n3(x / 500 + 2, z / 500 + 4)) + (n2(x / 45 + 9, z / 45 + 1) - 0.5) * 2 * 0.5;
    const ridge = smooth(1500, 2400, d) * (18 + 45 * n3(x / 650 + 5, z / 650 + 3));
    const edge = (1 - smooth(330, 480, Math.abs(x))) * (1 - smooth(3000, 3300, d)) * (1 - smooth(150, 300, z));
    const sunk = (1 - smooth(1.5, 4.5, Math.abs(x + 92))) * smooth(40, 100, d) * (1 - smooth(900, 1100, d));   // a sunken lane beside the range, deep between its banks
    return edge * (pad * flat * swell * (lane ? 1 : 0.4) + ridge - (lane ? 2.0 * sunk : 0));
  };
}

// High ground (a mission's `perch`): the firing point stays at height 0 on the brow of a broad spur, and the country below lies `drop` metres lower.
export const SPUR = { brow: 8, round: 6, run: 230, wide: 1.8 };   // m: level ground on top, the brow rounded over this, the slope down (steep, then easing), and how much wider than deep it is
export const ROAD = { half: 3.5, verge: 14, blend: 40, reach: 320 };   // m: half the road's width; level this far each side, back to the country's own shape by `blend`; and how far it runs left and right

/** How far down the spur a point is: 0 at the brow, 1 at the foot and beyond. */
export function spurAt(x, z) {
  const r = Math.hypot(x / SPUR.wide, z) - SPUR.brow, c = SPUR.round, u = r <= 0 ? 0 : r < c ? r * r / (2 * c) : r - c / 2;
  return Math.min(1, u / SPUR.run);
}

/** The road across the range below the spur, at `roadM` metres: 1 on it and its verges, 0 clear of it. */
export const roadAt = (x, z, roadM) => (1 - smooth(ROAD.verge, ROAD.blend, Math.abs(z + roadM))) * (1 - smooth(ROAD.reach, ROAD.reach + 60, Math.abs(x)));

/**
 * @param {{drop:number, roadM?:number}|null} perch  the gun on high ground: how far below it the country lies (m), and the road across it
 * @returns {(x:number, z:number)=>number} ground height in metres for any point; 0 (or -drop) beyond the edge.
 */
export function makeHeight(seed = 1, style = 'dunes', perch = null) {
  const raw = rawHeight(seed, style, !!perch); if (!perch) return raw;
  return (x, z) => {
    const s = spurAt(x, z), front = perch.roadM ? smooth(perch.roadM + 60, perch.roadM - 60, -z) : 0, relief = (0.2 + 0.8 * s) * (1 - 0.6 * front), road = perch.roadM ? roadAt(x, z, perch.roadM) : 0;   // the slope, and the country this side of the road, are smoother than the rest, so no rise hides the road
    return raw(x, z) * relief * (1 - road) - perch.drop * (1 - Math.pow(1 - s, 2.5));
  };
}

function rawHeight(seed, style, dry) {
  if (style === 'terraces') return makeTerraces(seed);
  if (style === 'bocage') return makeBocage(seed);
  if (style === 'shore') return makeBocage(seed, false);   // the landing beach: the same gentle ground, flatter, with no sunken lane
  const n1 = makeNoise(seed ^ 0x1234567), n2 = makeNoise(seed ^ 0x2345678), n3 = makeNoise(seed ^ 0x3456789), n4 = makeNoise(seed ^ 0x4567890);
  const cs = Math.cos(0.33), sn = Math.sin(0.33);
  return (x, z) => {
    const d = -z;                                       // distance downrange
    // flat pad around the firing point and a level lane down the whole range, so targets stand on true ground
    const pad = Math.min(smooth(30, 90, Math.hypot(x, z)), smooth(45, 95, Math.abs(x)), 1);
    // Sahara dunes: long sweeping crests (the wind runs across them), their lines bending slowly, some crests higher than others
    const w = x * cs + z * sn, u = -x * sn + z * cs;   // along and across the crests
    const bend = (n4(w / 420 + 7, u / 900 + 3) - 0.5) * 2 * 70 + (n2(w / 160 + 1, u / 400 + 5) - 0.5) * 2 * 14;
    const p = n1(w / 520 + 11, (u + bend) / 190 + 5);      // 0..1 across the crests
    const crest = 1 - Math.abs(2 * p - 1), shape = crest * crest * (3 - 2 * crest);   // a rounded crest, a broad trough
    const amp = 2.6 + 4.6 * n3(w / 700 + 9, u / 700 + 2);  // 2.6 to 7.2 m
    const dunes = amp * (shape - 0.35) + 0.1 * (n2(x / 25 + 3, z / 25 + 9) - 0.5) * 2;   // plus wind ripples
    const ridgeMask = smooth(2300, 2900, d);
    const ridge = ridgeMask * (12 + 40 * n3(x / 800 + 2, z / 800 + 7));   // long, low swells
    const edge = (1 - smooth(330, 480, Math.abs(x))) * (1 - smooth(3000, 3300, d)) * (1 - smooth(150, 300, z));
    const od = Math.hypot(x - OASIS.x, z - OASIS.z), hollow = !dry && od < OASIS.hollow ? OASIS.depth * (1 - smooth(OASIS.pond * 0.6, OASIS.hollow, od)) : 0;
    return edge * (pad * dunes * (!dry && od < OASIS.hollow * 1.6 ? smooth(OASIS.hollow, OASIS.hollow * 1.6, od) : 1) + ridge) - hollow;
  };
}

// Vertex lines: spacing grows with distance so the near ground is fine and the far ground cheap.
function lines(from, to, stepAt) {
  const out = [from], dir = Math.sign(to - from);
  let p = from;
  while ((to - p) * dir > 1e-9) { p += dir * stepAt(p); out.push(dir > 0 ? Math.min(p, to) : Math.max(p, to)); if (out[out.length - 1] === to) break; }
  return out;
}

/** Grid lines (xs ascending, zs from +z to -z) and the height at every vertex, row by row over z. */
export function makeGrid(seed = 1, style = 'dunes', perch = null) {
  const height = makeHeight(seed, style, perch);
  const xs = lines(EXTENT.xMin, EXTENT.xMax, (x) => Math.min(9, 2.5 + 0.015 * Math.abs(x)));
  const zs = lines(EXTENT.zMax, EXTENT.zMin, (z) => Math.min(8, 2 + 0.004 * Math.max(0, -z)));
  const h = new Float32Array(xs.length * zs.length);
  for (let j = 0; j < zs.length; j++) for (let i = 0; i < xs.length; i++) h[j * xs.length + i] = height(xs[i], zs[j]);
  return { xs, zs, h, height, outside: perch ? -perch.drop : 0 };
}

/** Height of the rendered mesh (triangle interpolation) at x, z: what the eye sees. */
export function meshHeight(grid, x, z) {
  const { xs, zs, h } = grid, W = xs.length;
  if (x < xs[0] || x > xs[W - 1] || z > zs[0] || z < zs[zs.length - 1]) return grid.outside;
  let i = 0, lo = 0, hi = W - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
  i = lo;
  lo = 0; hi = zs.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (zs[m] >= z) lo = m; else hi = m; }
  const j = lo;
  const fx = (x - xs[i]) / (xs[i + 1] - xs[i]), fz = (zs[j] - z) / (zs[j] - zs[j + 1]);
  const h00 = h[j * W + i], h10 = h[j * W + i + 1], h01 = h[(j + 1) * W + i], h11 = h[(j + 1) * W + i + 1];
  // each cell is split along the diagonal (i, j) - (i+1, j+1): the same split the index buffer uses
  return fx >= fz ? h00 + (h10 - h00) * fx + (h11 - h10) * fz : h00 + (h11 - h01) * fx + (h01 - h00) * fz;
}
