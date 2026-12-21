// The Ordnance QF 25-pounder Mk II on Carriage Mk I. Every leaf is { v, u, src, conf }. No period range table is to
// hand yet, so only the published headline figures are cited (S43) and the rest are marked estimates, to be
// replaced when a table is found (docs/weapons-expansion-plan.md, "playable on estimates").
const E = (v, u, note) => ({ v, u, src: 'EST', conf: 'E', note });
const W = (v, u, note) => ({ v, u, src: 'S43', conf: 'C', note });

export default {
  id: 'qf25pdr',
  name: 'Ordnance, QF 25-pr Mk II',
  calibre: W(87.6, 'mm'),
  shell: { mass: W(25, 'lb', 'HE shell with fuze is the 25 lb of the name'), filling: W(1.824, 'lb', 'TNT or Amatol') },
  // muzzle velocity by charge. S43 gives only the spread, 198 to 532 m/s; the charges between are estimates.
  charges: {
    1: { velocity: W(198, 'm/s', 'the lowest published figure, taken as charge 1') },
    2: { velocity: E(297, 'm/s') },
    3: { velocity: E(392, 'm/s') },
    S: { velocity: E(518, 'm/s', 'charge super; the published 532 m/s is taken to be super with increment') },
  },
  maxRange: W(12253, 'm', 'HE, the longest charge; the drag form factor is fitted to this'),
  elevationMax: W(45, 'deg', 'on the platform; high-angle fire needs a dug trail'),
  traverseTop: W(4, 'deg', 'each way on the carriage; all round on the platform'),
  wheelTrack: E(1780, 'mm'),
  trunnionHeight: W(1.16, 'm'),
  barrelLength: W(2.47, 'm'),
};
