// Through the sight, with no target in the picture: faint arrows near the rim point the way to swing the gun to the nearest one.
// `offSight` is pure, so it is tested in Node.

export const RIM = 0.46;   // the sight's circle, as a share of the shorter side of the screen (views/cameras.js draws it)

/**
 * Which way to a target that is out of the picture.
 * @param {number[][]} targets  where each stands in the camera's own frame: [right, up, ahead] in metres
 * @param {{fov:number, W:number, H:number}} eye  fov: upright, radians; the screen in pixels
 * @returns {?number} the way to the one that needs the least turning, radians clockwise from straight up; null when one can be seen (or there are none)
 */
export function offSight(targets, { fov, W, H }) {
  const edge = Math.atan(Math.tan(fov / 2) * 2 * RIM * Math.min(W, H) / H); let best = null, least = Infinity;
  for (const [x, y, z] of targets) {
    const off = Math.atan2(Math.hypot(x, y), z); if (off < edge) return null;
    if (off < least) { least = off; best = z > 0 ? Math.atan2(x, y) : (x < 0 ? -1 : 1) * Math.PI / 2; }   // behind the gun: round by the shorter side
  }
  return best;
}

export function createSightArrow() {
  const box = document.createElement('div'); box.id = 'sight-arrow'; box.hidden = true; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<svg viewBox="0 0 40 60" width="40" height="60" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M6 20 20 6 34 20M6 36 20 22 34 36M6 52 20 38 34 52"/></svg>';
  document.body.insertBefore(box, document.getElementById('card')); let was = '';
  return {
    /** Show the arrows pointing `way` (from offSight), or hide them (null). */
    show(way) {
      const to = way == null ? '' : `rotate(${(way * 180 / Math.PI).toFixed(1)}deg) translateY(${(-RIM * 0.8 * Math.min(innerWidth, innerHeight)).toFixed(0)}px)`;
      if (to === was) return; was = to; box.hidden = !to; box.style.transform = to;
    },
  };
}
