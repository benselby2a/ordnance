// The guns a theatre offers, as plain data. The menu lists every gun in every theatre; one not built yet shows as coming soon.
// The 25-pounder opens once any 6-pounder campaign is finished (docs/weapons-expansion-plan.md).

export const WEAPONS = [
  { id: 'qf6pdr', name: 'QF 6-pounder', note: 'Anti-tank gun, laid on the target by eye.', built: true },
  { id: 'qf25pdr', name: 'QF 25-pounder', note: 'Field gun, firing at targets you cannot see.', built: false, needsFinished: true, preview: 'field.html' },
];

/** Has the player finished every mission of at least one campaign? */
export const anyCampaignFinished = (campaigns, best) => campaigns.some((c) => c.missions.every((m) => (best[m.id] || 0) >= 1));

/** Whether a gun can be chosen, and what its card says under the name. */
export function weaponState(weapon, campaigns, best) {
  const unlocked = !weapon.needsFinished || anyCampaignFinished(campaigns, best);
  if (!weapon.built && weapon.preview) return { open: true, href: weapon.preview, note: 'Early build, for testing: five missions.' + (weapon.needsFinished ? ' Later it opens after a 6-pounder campaign.' : '') };
  if (!weapon.built) return { open: false, note: unlocked ? 'Coming soon.' : 'Coming soon. Finish a 6-pounder campaign to unlock it.' };
  return { open: unlocked, note: unlocked ? '' : 'Locked: finish a 6-pounder campaign.' };
}
