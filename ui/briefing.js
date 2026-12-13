// The dialog shown when a scenario starts: what it is for, and roughly how far off the targets are. Pure, so it is tested in Node.

const round50 = (x) => Math.max(50, Math.round(x / 50) * 50);
const fmt = (n) => n.toLocaleString('en-GB');

/** "about 500 yd", "about 600 to 900 yd"; metres when `metric`. Targets with no range (none) are left out; '' when there is nothing to say. */
export function rangeText(ranges, metric = false) {
  const r = ranges.filter((y) => Number.isFinite(y) && y > 0).map((y) => round50(metric ? y * 0.9144 : y));
  if (!r.length) return '';
  const lo = Math.min(...r), hi = Math.max(...r), u = metric ? 'm' : 'yd';
  return lo === hi ? `approximately ${fmt(lo)} ${u}` : `approximately ${fmt(lo)} to ${fmt(hi)} ${u}`;
}

/** What the dialog says for a scenario `scn` (ui/scenarios.js). Returns {title, lines:[string]}. */
export function briefing(scn, metric = false) {
  const title = scn.title.replace(/\s+[★☆]+$/, '');
  if (scn.tutorial) return { title: 'Welcome to the game', lines: ['Welcome to Ordnance, a British 6-pounder anti-tank gun on the range.', 'This short tutorial walks you through your first shot: open the breech, choose and load a round, lay the gun on the target and fire.', rangeLine(scn, metric)].filter(Boolean) };
  const lines = [scn.note];
  if (scn.challenge) lines.push(`You have ${scn.challenge.shots} shot${scn.challenge.shots === 1 ? '' : 's'}; ${scn.challenge.par} or fewer earns three stars.`);
  lines.push(rangeLine(scn, metric));
  return { title, lines: lines.filter(Boolean) };
}

function rangeLine(scn, metric) {
  const specs = scn.targets?.length ? scn.targets : scn.target ? [scn.target] : [];
  const t = rangeText(specs.map((s) => s.rangeYd), metric);
  if (!t) return '';
  return specs.length > 1 ? `The targets are ${t} away.` : `The target is ${t} away.`;
}
