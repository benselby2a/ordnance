# Research worksheet

This is the **evidence worksheet**: where researched values are gathered, each with its source, an exact quote and a confidence grade. It is not what the code reads.

- **The code reads `data/*.js`** (one source of truth). When a value is chosen, it is written there with its source ID, and `tools/datasheet.mjs` generates `docs/datasheet.md` from those files.
- **The source list is `data/sources.js`** (IDs S1–S6 and later ones). The loader fails on an ID not in that file.
- **Every value needs an evidence line** in the log below: source ID, locator (page, table or URL), the exact quote, and the date retrieved. A value without a quote is not `found`.

**Confidence:**
- **A:** primary source (handbook, range table, trial report).
- **B:** reputable secondary source (published compilation, museum).
- **C:** derived or calculated from A or B.
- **E:** estimate, to be replaced.

**Status:** `todo`, `found`, `checked` (two sources agree), `conflict` (sources disagree; see the notes).

---

## Source list

| ID | Source | Type | Where to find it |
|---|---|---|---|
| S1 | Handbook for the Ordnance, QF 6-pr 7 cwt (all marks) | Primary | The National Archives / Royal Artillery collections |
| S2 | Range table for the QF 6-pr 7 cwt | Primary | The National Archives (WO) |
| S3 | Bird & Livingston, *WWII Ballistics: Armor and Gunnery* | Secondary | Published |
| S4 | I. V. Hogg, *British and American Artillery of World War Two* | Secondary | Published |
| S5 | Panzer III armour data by version | Secondary | Tank Museum, Jentz & Doyle *Panzer Tracts* |
| S6 | Text of Ammunition Pamphlets / Ammunition Notes for 6-pr rounds | Primary | The National Archives |

---

## Gun: Ordnance, QF 6-pr 7 cwt

| Item | Value | Units | Mark | Source | Confidence | Status | Notes |
|---|---|---|---|---|---|---|---|
| Calibre | 57 | mm | all | | | todo | |
| Barrel length | ~43 | calibres | Mk II | | E | todo | |
| Barrel length | ~50 | calibres | Mk IV | | E | todo | Muzzle brake |
| Rifling: grooves, twist, profile | | | | | | todo | Needed for spin |
| Chamber volume | | cm³ | | | | todo | Inside the barrel |
| Shot travel in bore | | mm | | | | todo | Inside the barrel |
| Recoiling mass | | kg | | | | todo | |
| Recoil length (normal / max) | | mm | | | | todo | |
| Muzzle brake efficiency | | % | Mk IV | | | todo | |
| Elevation range | ~−5 to +15 | deg | | | E | todo | |
| Traverse | ~90 | deg total | | | E | todo | |
| Handwheel turns per degree (elevation / traverse) | | | | | | todo | |
| Weight in action | ~1,140 | kg | | | E | todo | |
| Track width, wheel size, trail length | | mm | Carriage Mk II / Mk III | | | todo | Geometry |
| Shield dimensions and thickness | | mm | | | | todo | Geometry |
| Breech mechanism: block travel, lever arc | | mm / deg | | | | todo | Drill animation |
| Firing mechanism type and position | | | | | | todo | |
| Sighting telescope model, magnification, field of view | | | | | | todo | |
| Graticule pattern (range and lead marks) | | | | | | todo | Sight view |
| Rate of fire (practical) | ~15 | rds/min | | | E | todo | Challenges |
| Barrel life | | EFC | | | | todo | Wear |
| Misfire / hangfire drill and wait times | | s | | | | todo | |

## Ammunition

Fill in one row for each round and each barrel mark.

| Round | Introduced | Total mass | Projectile mass | Projectile length and shape | Cap / ballistic cap | Filling | Propellant type and mass | MV (Mk II) | MV (Mk IV) | Peak pressure | Tracer burn time | Source | Confidence | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AP shot | | | ~2.85 kg | | No | — | | ~820–850 m/s | | | | | E | todo |
| APC | | | | | Yes | — | | | | | | | | todo |
| APCBC | | | | | Yes / Yes | — | | | | | | | | todo |
| APCR | | | | | | — | | | | | | | | todo |
| APDS | 1944 | | Core: | | | — | | — | ~1,200+ m/s | | | | E | todo |
| HE | | | | | | | | | | | | | | todo |

**APDS extras:** sabot mass, core mass and diameter, separation distance and time, how the petals break up.

## Range table extract (for validation)

| Round | Range (yd) | Elevation (mils or min) | Time of flight (s) | Remaining velocity (ft/s) | Drift | Source |
|---|---|---|---|---|---|---|
| | 500 | | | | | |
| | 1,000 | | | | | |
| | 1,500 | | | | | |
| | 2,000 | | | | | |

**Corrections:** for charge temperature, air temperature and pressure, and wind (from the table's correction columns).

## Penetration data (for validation)

| Round | Barrel | Range (yd) | Plate angle | Plate type | Penetration (mm) | Criterion (e.g. W.O., 50%) | Source |
|---|---|---|---|---|---|---|---|
| | | 500 | 30° | | | | |
| | | 1,000 | 30° | | | | |

## Panzer III armour (targets)

Fill in one table for each version used (for 1942: Ausf. G, H, J, L).

| Area | Base plate (mm) | Added plate (mm) | Angle from vertical | Type (homogeneous / face-hardened) | Hardness (BHN) | Source | Status |
|---|---|---|---|---|---|---|---|
| Hull front upper | | | | | | | todo |
| Hull front lower | | | | | | | todo |
| Superstructure front | | | | | | | todo |
| Turret front / mantlet | | | | | | | todo |
| Hull side | | | | | | | todo |
| Superstructure side | | | | | | | todo |
| Turret side | | | | | | | todo |
| Rear | | | | | | | todo |
| Roof / belly | | | | | | | todo |

**Internal layout:** positions of the engine, fuel tanks, ammunition stowage, gun and radio, plus overall dimensions.

## Materials (structures)

| Material | Density | Strength | Penetration model and constants | Source | Status |
|---|---|---|---|---|---|
| Desert sand / earth | | | | | todo |
| Sandbags | | | | | todo |
| Brick masonry | | | | | todo |
| Reinforced concrete | | | | | todo |
| Truck body steel | | | | | todo |

---

## Evidence log

One line per value. Quote the source exactly; don't paraphrase.

| Item | Source | Locator (page / table / URL) | Exact quote | Retrieved |
|---|---|---|---|---|
| | | | | |
