// The path of a tank's track round its wheels. Pure maths.
const TAU = Math.PI * 2;

/** Convex hull (counter-clockwise) of 2D points, Andrew's monotone chain. */
function hull2(pts) {
  const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  lo.pop(); up.pop(); return lo.concat(up);
}

/** The track's path: the outline that wraps the given circles [x, y, r], as points spaced `pitch` apart along it, each with its tangent angle. */
export function trackPath(circles, pitch) {
  const pts = [];
  for (const [cx, cy, r] of circles) for (let i = 0; i < 180; i++) { const a = i / 180 * TAU; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  const h = hull2(pts), seg = [], total = [];
  let len = 0; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push(d); total.push(len); len += d; }
  const n = Math.round(len / pitch), out = [];
  for (let k = 0; k < n; k++) {
    const t = k / n * len; let i = 0; while (i < h.length - 1 && total[i + 1] <= t) i++;
    const a = h[i], b = h[(i + 1) % h.length], f = (t - total[i]) / seg[i];
    out.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, a: Math.atan2(b[1] - a[1], b[0] - a[0]) });
  }
  return { points: out, length: len };
}
