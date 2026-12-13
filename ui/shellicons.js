// Small side-on silhouettes of the four rounds, nose to the right, drawn in the current text colour: for the ammunition button and menu.
// Each is an inline SVG string (48 x 16 units); `cut` marks are the driving band and joins, drawn in the background colour.
const SHAPES = {
  // solid shot: a plain ogive nose, one driving band
  ap: '<path d="M2 4.5h26c6 0 13 1.8 18 3.5-5 1.7-12 3.5-18 3.5H2z"/><path class="cut" d="M10 4v8M13 4v8"/>',
  // capped, with a ballistic cap: a blunt armour-piercing cap under a long pointed windscreen
  apcbc: '<path d="M2 4.5h24c6 0 12 1.5 16 3.2 2 .3 4 .3 5.8.3-1.8 0-3.8 0-5.8.3-4 1.7-10 3.2-16 3.2H2z"/><path class="cut" d="M9 4v8M12 4v8M26 4.5v7"/>',
  // high explosive: fatter, shorter, with a fuze in the nose
  he: '<path d="M2 3h24c5 0 9 .8 12 2.5V6h6v4h-6v.5c-3 1.7-7 2.5-12 2.5H2z"/><path class="cut" d="M8 3v10M11 3v10M38 6v4"/>',
  // sabot round: a fat three-petal sabot at the back, a thin tungsten dart through it and out in front
  apds: '<path d="M2 3h18l4 2.5v5L20 13H2z"/><path d="M22 7h20l5 1-5 1H22z"/><path class="cut" d="M7 3v10M10 3v10"/>',
};
/** The SVG for a round id ('ap', 'apcbc', 'he', 'apds'); '' for an unknown one. */
export function shellIcon(id, h = 14) {
  const s = SHAPES[id]; if (!s) return '';
  return `<svg class="shell-ico" viewBox="0 0 48 16" width="${Math.round(h * 3)}" height="${h}" aria-hidden="true" fill="currentColor" focusable="false">${s}</svg>`;
}
