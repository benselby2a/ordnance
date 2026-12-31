// Challenge scoring: a scenario may carry `challenge: {goal, shots, par}`. Pure, so it is tested in Node.
// goal 'perforate': one shot gets through the armour. goal 'knockout': the target is out of action (see outOfAction).

/** A vehicle is out of action when it is burning or destroyed, two or more of its crew are dead, it can neither fire nor move, or a crew member is dead and its gun or drive is out.
 *  Damage short of that (a hole through the armour that touches nothing vital) does not count. In the simulation about half of the perforations of a Panzer qualify. */
export function outOfAction(t) {
  const dead = t.dead ?? [], noGun = t.gunOut || dead.includes('gunner') || dead.includes('loader'), noMove = t.engineOut || (t.tracks?.length ?? 0) > 0 || dead.includes('driver');
  return !!(t.fire || t.ammoBlown || t.wrecked || dead.length >= 2 || (noGun && noMove) || (dead.length >= 1 && (t.gunOut || t.engineOut || (t.tracks?.length ?? 0) > 0)));
}

/** Seconds a hit vehicle takes to roll to a stop, or 0 if it can drive on. Every vehicle out of action stops, whatever put it out, and so does one that has lost its drive. */
export function stopsIn(t) {
  if (t.ammoBlown || t.wrecked) return 2;   // blown apart: soon, but it is never stopped dead
  if (t.fire || (t.dead ?? []).includes('driver')) return 4;
  return t.engineOut || (t.tracks?.length ?? 0) > 0 || outOfAction(t) ? 2.5 : 0;
}

/** Has the goal been met? `outcome` is the last shot's outcome ('perforated', 'ricochet', 'ground'...), `tank` the target's damage so far (or null). */
export function achieved(goal, outcome, tank) {
  if (goal === 'perforate') return outcome === 'perforated';
  if (goal === 'knockout') return !!tank && outOfAction(tank);
  return false;
}

/** @returns {{state:'playing'|'won'|'lost', stars:number, left:number}} stars 3 at par or better, 2 within one shot of par, else 1 */
export function status(ch, used, met) {
  if (met) return { state: 'won', stars: used <= ch.par ? 3 : used <= ch.par + 1 ? 2 : 1, left: Math.max(0, ch.shots - used) };
  if (used >= ch.shots) return { state: 'lost', stars: 0, left: 0 };
  return { state: 'playing', stars: 0, left: ch.shots - used };
}

export const starText = (n) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));

/** Best stars per challenge, read defensively from the stored JSON. */
export function parseBest(text) {
  try { const o = JSON.parse(text); const out = {}; for (const [k, v] of Object.entries(o || {})) if (Number.isInteger(v) && v >= 1 && v <= 3) out[k] = v; return out; } catch { return {}; }
}
