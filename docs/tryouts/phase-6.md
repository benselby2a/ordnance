# Phase 6 try-out (slices A and B: HE round, burst, crater, soft vehicles)

Phase 6 is under way, not finished. Slice A is built: the HE round and its burst. Soft vehicles (slice B) and walls and sandbags (slice C) come next.

1. Start menu: pick the 1944 gun (HE is not offered for 1942; the research says HE came after Normandy).
2. Ammo tab: choose HE, load, fire at the ground or at the Panzer.
3. The shell bursts with a larger dust cloud and a dark crater disc on the ground, and a louder boom.
4. The popup shows Burst, Lethal radius, Blast radius (7 kPa) and Crater. More shows fragment speed.
5. On a plate the burst has no crater and no penetration (HE does nothing to a Panzer plate yet).

Estimates (E): filling 0.45 kg TNT-equivalent (S10's own calculation), instant fuze, Gurney sqrt(2E) 2.4 km/s, Mott fragment size, 80 J lethal fragment, crater 0.6 m per cube-root kg. Real Ammunition Notes figures are not found; see data/research.md Phase 6 research.

Open: lethal radius is about 6 m, which looks small. Tell me if it feels wrong; the fragment model is the likely cause.

## Slice B: soft vehicles
1. Target tab: pick 3-ton truck or Halftrack; set Turn and Range. Lay the gun a little high (the vehicle sits above the sight line at short range) and fire AP: it goes straight through, the report lists who was killed and what was disabled.
2. Fire HE at it, or just beside it on the ground: fragments go through the thin skin and kill people inside; the Effect row lists them and the vehicle status says how many are down.
3. A burst against a 50 mm Panzer plate does nothing to the crew (fragments cannot get through).

Estimates: all sheet thicknesses except the Sd.Kfz. 251 front (14.5 mm) and sides (8 mm); all box sizes and places of people, engine and fuel; the fragment penetration rule (THOR-style) and the 80 J lethal energy.
Open: a burst touching an 8 mm halftrack side kills everyone inside, which may be too harsh. Blast damage to vehicles is not modelled, only fragments.
