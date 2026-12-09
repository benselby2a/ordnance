// Challenge scoring: a scenario may carry `challenge: {goal, shots, par}`. Pure, so it is tested in Node.
// goal 'perforate': one shot gets through the armour. goal 'knockout': the target is burning, its ammunition has blown or two or more of its crew are dead.

/** Has the goal been met? `outcome` is the last shot's outcome ('perforated', 'ricochet', 'ground'...), `tank` the target's damage so far (or null). */
export function achieved(goal, outcome, tank) {
  if (goal === 'perforate') return outcome === 'perforated';
  if (goal === 'knockout') return !!tank && (tank.fire || tank.ammoBlown || (tank.dead?.length ?? 0) >= 2);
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
