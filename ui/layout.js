// Pure layout maths for the paperwork UI: viewport size in, mode and panel
// rectangles out. No DOM, so Node can test it; the page only applies the result.
export const MIN_TAP = 44;   // px, smallest touch target
const GAP = 8;

export function layoutMode(w, h) {
  if (h < 500 && w > h) return 'landscape-phone';
  if (w < 700 && h >= w) return 'portrait-phone';
  return 'desktop';
}

const rect = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });

// Panels: `card` (range card) and `sheet` (settings sheet). They tile the
// viewport with a GAP between them and never overlap.
export function layout(w, h) {
  const mode = layoutMode(w, h);
  let card, sheet;
  if (mode === 'portrait-phone') {
    const ch = (h - 3 * GAP) * 0.45;
    card = rect(GAP, GAP, w - 2 * GAP, ch);
    sheet = rect(GAP, 2 * GAP + ch, w - 2 * GAP, h - 3 * GAP - ch);
  } else if (mode === 'landscape-phone') {
    const cw = (w - 3 * GAP) / 2;
    card = rect(GAP, GAP, cw, h - 2 * GAP);
    sheet = rect(2 * GAP + cw, GAP, cw, h - 2 * GAP);
  } else {
    const cw = Math.min(560, (w - 3 * GAP) * 0.45);
    const sw = Math.min(520, w - 3 * GAP - cw);
    const ph = Math.min(h - 2 * GAP, 760);
    card = rect(GAP * 2, GAP * 2, cw, ph - GAP * 2);
    sheet = rect(GAP * 3 + cw, GAP * 2, sw, ph - GAP * 2);
  }
  return { mode, gap: GAP, minTap: MIN_TAP, panels: { card, sheet } };
}

export function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
