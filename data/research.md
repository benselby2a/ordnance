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
| S7 | Wikipedia, Ordnance QF 6-pounder, infobox (tertiary; quote relayed by web search tool, page itself not fetchable) | Tertiary | https://en.wikipedia.org/wiki/Ordnance_QF_6-pounder |
| S8 | Wikipedia Talk:Ordnance QF 6-pounder, user post citing Hunnicutt (not reliable; page itself not fetchable) | Tertiary | https://en.wikipedia.com/wiki/Talk:Ordnance_QF_6-pounder |

---

## Gun: Ordnance, QF 6-pr 7 cwt

| Item | Value | Units | Mark | Source | Confidence | Status | Notes |
|---|---|---|---|---|---|---|---|
| Calibre | 57 | mm | all | S7 | C | found | Single tertiary source; confirm with S1/S4 |
| Barrel length | 43 | calibres | Mk II | S7 | C | conflict | S7 infobox 43 cal (8 ft 4 in, 2.54 m). S8 (citing Hunnicutt) gives bore 42.9 cal / 96.2 in / 2443 mm and overall 45 cal / 100.95 in / 2564 mm. Probably bore vs overall, but unresolved; check S3/S4 |
| Barrel length | 50 | calibres | Mk IV | S7 | C | conflict | S7 infobox 50 cal (9 ft 3 in, 2.82 m). S8 gives bore 50 cal / 112.2 in, overall 52.1 cal. Muzzle brake |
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
| Calibre | S7 | search-tool excerpt of Wikipedia article | a British 57 mm gun, serving during the Second World War as a primary anti-tank gun of both the British and United States Army | 2026-12-08 |
| Barrel length Mk II | S7 | infobox | Mk II, III: 8 ft 4 in (2.54 m) 43 calibres | 2026-12-08 |
| Barrel length Mk IV | S7 | infobox | Mk IV, V and M1: 9 ft 3 in (2.82 m) 50 calibres | 2026-12-08 |
| Barrel length Mk II (conflict) | S8 | Talk page, Hunnicutt post | Mk II barrel: bore length 42.9 cal / 96.2 in / 2443 mm; overall length 45 cal / 100.95 in / 2564 mm. | 2026-12-08 |

## Search notes (Lane A, 2026-12-08)

- WebFetch could not reach any host (en.wikipedia.org, wikiwand.com, wiki.warthunder.com, www.wikipedia.com, canadiansoldiers.com, wwiitanks.co.uk all failed DNS: outside the session's allowed network domains). Only WebSearch excerpts were available, so no page, table or locator could be read directly.
- 1.A1 rifling, chamber volume, charge, pressure: not found (searched Wikipedia excerpts; nothing returned).
- 1.A2 AP/APC/APCBC masses and MV: not found with exact quotes. Unverified leads (paraphrased by the search tool, so NOT recorded as values): canadiansoldiers.com/weapons/ordnance/6pounder.htm table (APCBC about 7 lb, 2775 fps; APDS 3.2 lb, 4050 fps); wwiitanks.co.uk FORM-Gun_Data.php?I=376; old-wiki.warthunder.com 6pdr ammunition pages. Fetch these once the hosts are allowed.
- 1.A3 range table (S2): not found online via search. Searches returned only other guns' tables. Needs TNA WO catalogue / Bird & Livingston / Hogg access.
