// Single source for the paperwork colours. ui/paperwork.css declares the same
// values as CSS variables; ui/layout.test.js checks the two files agree and that
// every text pair reaches WCAG 2.x AA (4.5:1).
export const PALETTE = {
  '--paper': '#e9dcae',        // manila card
  '--paper-dark': '#d8c78c',   // shaded strip, button face
  '--paper-light': '#f4ecce',  // inset fields
  '--ink': '#1c1a14',          // typewriter text
  '--ink-soft': '#4a4128',     // secondary text
  '--stencil': '#2f3b22',      // olive-drab headings
  '--stamp': '#8a1c12',        // rubber stamp red
  '--rule': '#7a6840',         // form rules (not text)
  '--desk': '#3a3a30',         // backdrop behind the cards
  '--desk-text': '#f1ead0',    // text on the backdrop
};

// Pairs [foreground, background] that carry text.
export const TEXT_PAIRS = [
  ['--ink', '--paper'], ['--ink', '--paper-dark'], ['--ink', '--paper-light'],
  ['--ink-soft', '--paper'], ['--ink-soft', '--paper-light'],
  ['--stencil', '--paper'], ['--stencil', '--paper-light'],
  ['--stamp', '--paper'], ['--stamp', '--paper-light'],
  ['--desk-text', '--desk'],
];

function lin(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
