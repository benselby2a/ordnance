# Data gate (task 1.L7): decisions for the owner

**APPROVED by the owner: all six recommended values accepted, with the fallbacks for the gaps (S10 flight times at confidence E, twist 1 in 30 cal, generic ogive).** Applied: AP mass 2.86 kg, muzzle velocity 853 m/s (L/43). The L/50 value (892 m/s) and APCBC from S7 are used when those variants are built.

Each row is a place where the sources disagree or have gaps, with the value I would use. Approve the lot, or change any row. Nothing here is written into `data/required.js` until you do. Evidence for every number is in `data/research.md`.

## Conflicts, with a recommended choice

| # | Item | What the sources say | Recommended | Why |
|---|---|---|---|---|
| 1 | AP shot muzzle velocity, L/43 gun (Mk II, III: the 1942 gun) | S7 and S10: 853 m/s. US M70 (S7): 853 m/s. S9: 2,693 ft/s (820.8 m/s). S12: 2,700 ft/s (823 m/s) | **853 m/s** (2,800 ft/s), confidence B | Three independent listings agree on 853 for the L/43 and the US copy. S9 and S12 do not name the barrel, and are probably an earlier or reduced charge |
| 2 | AP shot muzzle velocity, L/50 gun (Mk IV, V) | S7: 892 m/s. S10 lists 853 for the L/50 | **892 m/s** for the L/50 | S10's table does not separate the two barrels; S7 does. Needed from Phase 2 |
| 3 | AP shot mass | S7, S10: 2.86 kg. S9: 6 lb (rounded). US M70: 2.85 kg | **2.86 kg** | Two sources agree; S9 is a rounding |
| 4 | Barrel length, Mk II | S7: 43 calibres (2.54 m). S8 (citing Hunnicutt): bore 42.9 cal, overall 45 cal | **42.9 cal bore / 45 cal overall**; show "L/43" | Probably bore against overall, not a real conflict. Bore length is what matters for pressure and shot travel |
| 5 | Penetration at 1,000 m | S7: 89 mm at 0°. S10: 86 mm at 0° (800 m), 74 mm at 30°. S9: 74 mm at 30° | **Keep both angles as separate rows** | The angles differ, so these do not conflict. All three are secondary; the validation window is the spread across them |
| 6 | APCBC, APCR, APDS velocities | S7 and S9 differ by up to 4% per round, barrel unnamed in S9 | **S7** (names the barrel) | Used from Phase 2 (more rounds) |

## Gaps I could not fill from the open web

| Item | Needed for | Fallback if you cannot supply it |
|---|---|---|
| **Range table** (elevation, time of flight, remaining velocity) | the real drag fit and the accuracy checks | Use S10's flight times, confidence E (what the validation does now). The try-out note says so |
| Rifling twist, grooves | spin drift, gyroscopic effects | Assume 1 turn in 30 calibres, confidence E |
| Chamber volume, charge mass, peak pressure | muzzle velocity from pressure (Phase 3) | Take muzzle velocity as given until Phase 3 |
| Shot length and nose shape | drag shape | Generic ogive, confidence E (current) |
| Materials: sand, brick, concrete, truck steel | Phase 6 | Not needed until then |
| Panzer III angles, hardness, dimensions | Phase 4–5 | Not needed until then |

## What you can do to unblock more

1. Say "approve" (or change rows 1–6 above).
2. If you own or can photograph a 6-pdr range table (or Bird & Livingston, Hogg), send it: it replaces the S10 flight times with real figures.
3. Otherwise carry on: the build uses the fallback, and every number from it is labelled E.
