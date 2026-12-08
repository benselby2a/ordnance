// The maths behind the drag gestures (task 2.L6), pure so Node can test it.
const TWO_PI = Math.PI * 2;

/** Smallest signed turn from angle a0 to a1 (rad), so a drag across the +/-pi seam does not jump. */
export function angleDelta(a0, a1) {
  let d = a1 - a0;
  while (d > Math.PI) d -= TWO_PI;
  while (d < -Math.PI) d += TWO_PI;
  return d;
}

/** Degrees of gun movement for a handwheel turn of `turn` rad, at `turnsPerDegree` handwheel turns per degree. */
export function wheelToDegrees(turn, turnsPerDegree) { return turn / TWO_PI / turnsPerDegree; }

/**
 * The breech lever: a vertical drag pulls it down (open) or pushes it up (close). `dy` is the drag in
 * pixels, positive down. Returns the lever position (0 closed .. 1 open) while dragging and the step it would trigger on release.
 */
export function leverDrag(dy, breechOpen, fullPx = 90) {
  const pos = Math.max(0, Math.min(1, breechOpen ? 1 + dy / fullPx : dy / fullPx));   // 0 closed .. 1 open
  const release = !breechOpen && pos >= 0.6 ? 'openBreech' : breechOpen && pos <= 0.4 ? 'closeBreech' : null;
  return { pos, release };
}
