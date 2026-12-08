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
| S7 | Wikipedia, Ordnance QF 6-pounder, wikitext (tertiary). Cites Foss, Jane's Pocket Book of Towed Artillery p.17; Bird & Livingston pp.60, 62 (penetration table); Hogg, Allied Artillery of WWII (1998); an RA pamphlet | Tertiary | https://en.wikipedia.org/w/index.php?title=Ordnance_QF_6-pounder&action=raw |
| S8 | Wikipedia Talk:Ordnance QF 6-pounder, user post citing Hunnicutt (not reliable) | Tertiary | https://en.wikipedia.com/wiki/Talk:Ordnance_QF_6-pounder |
| S11 | Wikipedia, Panzer III, wikitext (tertiary), citing Caruthers 2013 | Tertiary | https://en.wikipedia.org/w/index.php?title=Panzer_III&action=raw |
| S12 | US War Department TM 30-410, Handbook on the British Army (30 Sep 1942) | Secondary (period US intelligence handbook) | https://archive.org/stream/TM30-410HandbookOnTheBritishArmy1942/TM30-410HandbookOnTheBritishArmy1942_djvu.txt (para b. 6-pounder, with fig. 71) |
| S9 | canadiansoldiers.com, 6-pounder Anti-Tank Gun page (data from Illustrated Encyclopedia of 20th Century Weapons and Warfare, 1978, p.1117; Henry, Osprey, p.41) | Secondary | https://canadiansoldiers.com/weapons/ordnance/6pounder.htm |
| S10 | wwiitanks.co.uk, Ordnance Q.F. 6pdr 7cwt MKIV-V gun data (flight times and penetration are the site's own calculation from calibre, mass and MV) | Tertiary / calculated | https://wwiitanks.co.uk/FORM-Gun_Data.php?I=376 |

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
| Elevation range | −5 to +15 | deg | | S7 | C | found | |
| Traverse | 90 | deg total | | S7 | C | found | |
| Handwheel turns per degree (elevation / traverse) | | | | | | todo | |
| Weight in action | 1145 (field gun total); 350 (gun with breech); Mk IV/M1 2679 lb | kg | Mk II; Mk IV | S7 | C | found | Mk II figures cited to Juno Beach Centre; S9 gives weight in action 3521 lb (1597 kg) for the same gun: unresolved difference, see log |
| Track width, wheel size, trail length | | mm | Carriage Mk II / Mk III | | | todo | Geometry |
| Shield dimensions and thickness | | mm | | | | todo | Geometry |
| Breech mechanism: block travel, lever arc | | mm / deg | | | | todo | Drill animation |
| Firing mechanism type and position | not found (breech: vertical sliding block; recoil: hydro-pneumatic; sight No.22c) | | | S7 | C | found | partial |
| Sighting telescope model, magnification, field of view | | | | | | todo | |
| Graticule pattern (range and lead marks) | | | | | | todo | Sight view |
| Rate of fire (practical) | 15 | rds/min | | S7 | C | found | Cited to Foss p.17 |
| Barrel life | | EFC | | | | todo | Wear |
| Misfire / hangfire drill and wait times | | s | | | | todo | |

## Ammunition

Fill in one row for each round and each barrel mark.

| Round | Introduced | Total mass | Projectile mass | Projectile length and shape | Cap / ballistic cap | Filling | Propellant type and mass | MV (Mk II) | MV (Mk IV) | Peak pressure | Tracer burn time | Source | Confidence | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AP shot (Shot, AP, Mks 1 to 7) | not found | not found | 2.86 kg (S7, S10); 6 lb (S9, rounded); M70 US 2.85 kg (S7) | not found | No | — | cordite or NH, mass not found (S7) | L/43: 853 m/s (S7, S10); S9 2693 fps = 820.8 m/s, barrel not stated | L/50: 892 m/s (S7); S10 lists 853 m/s for the L/50 gun | not found | not found | S7, S9, S10 | B | conflict |
| APC (Shot, APC, Mk 8T, from Sept 1942) | Sept 1942 (S7) | not found | 2.86 kg (S7) | not found | Yes | — | not found | 846 m/s (S7) | 884 m/s (S7) | not found | not found | S7 | C | found |
| APCBC (Shot, APCBC, Mk 9T, from Jan 1943) | Jan 1943 (S7) | not found | 3.23 kg (S7); 7 lb (S9) | not found | Yes / Yes | — | not found | 792 m/s (S7) | 831 m/s (S7); S9 2775 fps = 845.8 m/s, barrel not stated | not found | not found | S7, S9 | B | conflict |
| APCR (Shot, APCR, Mk 1T, from Oct 1943) | Oct 1943 (S7) | not found | 1.90 kg (S7); 4 lb (S9) | not found | n/a | — | not found | blank in S7 | 1082 m/s (S7); S9 3528 fps = 1075.3 m/s, barrel not stated | not found | not found | S7, S9 | B | conflict |
| APDS (Shot, APDS, Mk 1T, from Mar 1944) | Mar 1944 (S7) | not found | 1.42 kg (S7); 3.2 lb (S9) | not found | n/a | — | not found | 1151 m/s (S7) | 1219 m/s (S7); S9 4050 fps = 1234.4 m/s, barrel not stated | not found | not found | S7, S9 | B | conflict |
| HE (Shell, HE, Mk 10T) | not found | not found | approx. 3 kg (S7, S10); 6 lb (S9) | not found | n/a | about 0.45 kg explosive (S10, calculated site) | not found | blank in S7 | 820 m/s (S7, S10); S9 2700 fps = 823 m/s | not found | not found | S7, S9, S10 | B | found |

**APDS extras:** sabot mass, core mass and diameter, separation distance and time, how the petals break up.

## Range table extract (for validation)

| Round | Range (yd) | Elevation (mils or min) | Time of flight (s) | Remaining velocity (ft/s) | Drift | Source |
|---|---|---|---|---|---|---|
| | 500 | | | | | |
| | 1,000 | | | | | |
| | 1,500 | | | | | |
| | 2,000 | | | | | |

Range table S2 not found online. Best published figures, S10 (site's own calculation, not a firing table, confidence E): AP shot, flight times in seconds at 100/200/400/800/1200/1600/2000/2400 m: 0.12, 0.24, 0.49, 1.03, 1.61, 2.24, 2.91, 3.62. HE: 0.12, 0.25, 0.51, 1.08, 1.69, 2.36, 3.07, 3.82. No elevation or remaining velocity found. Status: todo (no real table figures).

**Corrections:** for charge temperature, air temperature and pressure, and wind (from the table's correction columns).

## Penetration data (for validation)

| Round | Barrel | Range (yd) | Plate angle | Plate type | Penetration (mm) | Criterion (e.g. W.O., 50%) | Source |
|---|---|---|---|---|---|---|---|
| AP | L/50 | 100 m | 0° (vertical armour) | not stated | 135 | not stated | S7 (citing S3 pp.60, 62) |
| AP | L/50 | 500 m | 0° | not stated | 112 | not stated | S7 (citing S3) |
| AP | L/50 | 1000 m | 0° | not stated | 89 | not stated | S7 (citing S3) |
| AP | L/50 | 1500 m | 0° | not stated | 70 | not stated | S7 (citing S3) |
| AP | L/50 | 2000 m | 0° | not stated | 55 | not stated | S7 (citing S3) |
| APCBC | L/50 | 100/500/1000/1500/2000 m | 0° | not stated | 115/103/90/78/68 | not stated | S7 (citing S3) |
| APDS | probably L/50 | 100/500/1000/1500/2000 m | 0° | not stated | 177/160/140/123/108 | not stated | S7 (citing S3) |
| AP | not stated | 1000 m | 30° | homogenous | 74 | not stated | S9 |
| APCBC | not stated | 1000 m | 30° | homogenous | 88 | not stated | S9 |
| APCR | not stated | 1000 m | 30° | homogenous | 90 | not stated | S9 |
| APDS | not stated | 1000 m | 30° | homogenous | 146 | not stated | S9 |
| AP | L/50 | 100/200/400/800/1200/1600/2000/2400 m | 30° | n/a | 95/92/85/74/64/56/48/42 | calculated by site | S10 (E) |
| AP | L/50 | same ranges | 0° | n/a | 110/106/99/86/75/65/56/49 | calculated by site | S10 (E) |
| AP | not stated | 500 yd | 30° | | 81 (Mark 3 gun), 83 (Mark 5) | tank gun | S7 citing Chamberlain & Ellis p.203 |

Conflict: AP at 1000 m, S7 (0°) 89 mm, S10 (0°, 800 m 86) and S9 (30°) 74 mm; angles differ, so not directly comparable. Status: found, conflict between sources unresolved.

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

Findings so far (S11, Wikipedia Panzer III wikitext, citing Caruthers (2013) pp.58-59; tertiary, confidence C). Thicknesses only; angles, hardness and per-area detail not found.

| Version | Front (hull/turret) | Notes | Status |
|---|---|---|---|
| Ausf. G | 30 mm front, sides, rear (Ausf. D to G) | late G: extra armour on gun mantlet | found, partial |
| Ausf. H | 30 mm + second 30 mm layer of face-hardened steel on front and rear hull | | found, partial |
| Ausf. J | solid 50 mm plate on front and rear | Hull and turret front 50 mm | found, partial |
| Ausf. L | additional layer of offset 20 mm homogeneous steel plate on front hull and turret (also J1, M) | base thickness per S11 J: 50 mm | found, partial |
| All | Ausf. A-C: 15 mm all sides, 10 mm top, 5 mm bottom | | found |

Side, rear, roof, angles, BHN, type per area, internal layout: not found (only Wikipedia fetched; Panzer Tracts and Tank Museum not found online).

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
| Elevation | S7 | wikitext infobox | \| elevation          = -5° / +15° | 2026-12-08 |
| Traverse | S7 | wikitext infobox | \| traverse           = 90° | 2026-12-08 |
| Rate of fire | S7 | wikitext infobox | \| rate               = 15 rounds/min<ref name=":0">{{Cite book\|title=Jane's pocket book of towed artillery\|last=Foss | 2026-12-08 |
| Weight Mk II | S7 | wikitext infobox | {{convert\|1145\|kg\|lb\|lk=on\|-1}} (field gun total)<br>{{convert\|350\|kg\|lb\|lk=on\|-1}} (gun with breech) | 2026-12-08 |
| Weight Mk IV / M1 | S7 | wikitext infobox | title = Mk IV gun (L/50) / {{convert\|2679\|lb\|kg\|abbr=on}} | 2026-12-08 |
| Weight in action | S9 | ammunition table, Weight in Action column | 3521 | 2026-12-08 |
| Cartridge | S7 | wikitext infobox | \| cartridge          = [[Glossary of British ordnance terms#Fixed QF\|Fixed QF]] 57×441 mmR | 2026-12-08 |
| Breech, recoil, sight | S7 | wikitext infobox | Vertical [[Rifled breech loader#The sliding block\|sliding-block]] ; Hydro-pneumatic ; \| sights             = No.22c | 2026-12-08 |
| Barrel L/43, L/50 | S7 | wikitext History | The first mass production variant, the Mk II, differed from the pre-production Mk I in having a shorter [[Caliber#Caliber as measurement of length\|L/43]] barrel, because of the shortage of suitable lathes. The Mk IV was fitted with an L/50 barrel, with [[muzzle brake]]. | 2026-12-08 |
| Barrel L/43, L/50 | S10 | gun data page, History | The 6pdr Mk II—differed from the pre-production Mk I in having a shorter L/43 barrel, because of shortage of suitable lathes. The subsequent Mk IV was fitted with an L/50 barrel, with muzzle brake. | 2026-12-08 |
| Propellant | S7 | wikitext, Ammunition | Propellant was cordite or NH, the latter being more compact than cordite as cordite had a piece of packing between the propellant and base of the projectile. | 2026-12-08 |
| Dispersion | S7 | wikitext, Performance | The zone of dispersion of the gun was 90% in {{convert\|4\|by\|3\|ft\|abbr=on}} at {{convert\|800\| yd\|abbr=on}}. | 2026-12-08 |
| AP shot mass, MV | S7 | wikitext ammunition table | Shot, AP, Mks 1 to 7 / {{convert\|2.86\|kg\|lboz\|abbr=on \|disp=br()}} / - / {{convert\|853\|m/s\|ft/s\|abbr=on \|disp=br()}} / {{convert\|892\|m/s\|ft/s\|abbr=on \|disp=br()}} (cell order: mass, filling '-', MV L/43 gun 853, MV L/50 gun 892) | 2026-12-08 |
| APC Mk 8T | S7 | wikitext ammunition table | Shot, APC, Mk 8T ... 2.86 ... 846 ... 884 | 2026-12-08 |
| APCBC Mk 9T | S7 | wikitext ammunition table | Shot, APCBC, Mk 9T ... {{convert\|3.23\|kg ... {{convert\|792\|m/s ... {{convert\|831\|m/s | 2026-12-08 |
| APCR Mk 1T | S7 | wikitext ammunition table | Shot, APCR, Mk 1T ... {{convert\|1.90\|kg ... {{convert\|1082\|m/s | 2026-12-08 |
| APDS Mk 1T | S7 | wikitext ammunition table | Shot, APDS, Mk 1T ... {{convert\|1.42\|kg ... {{convert\|1151\|m/s ... {{convert\|1219\|m/s | 2026-12-08 |
| HE Mk 10T | S7 | wikitext ammunition table | Shell, HE, Mk 10T ... approx. {{convert\|3\|kg ... {{convert\|820\|m/s | 2026-12-08 |
| Rounds (S9) | S9 | Ammunition Performance and Data table | AP \| 6 \| 2693 \| 5500 \| 3521 \| 74mm/1000m ; APCBC \| 7 \| 2775 \| 5500 \| 3521 \| 88mm/1000m ; APCR \| 4 \| 3528 ; APDS \| 3.2 \| 4050 ; HE \| 6 \| 2700 | 2026-12-08 |
| S9 note | S9 | same | Note: armour penetration given at 30 degree angle against homogenous plate. | 2026-12-08 |
| AP mass, MV (S10) | S10 | gun data page | Shot, AP, Mks 1 to 7 (AP Armor Piercing) \| 57mm 2.86Kg 853M/Sec | 2026-12-08 |
| HE (S10) | S10 | gun data page | Shell, HE, Mk 10T (HE High Explosive) \| 57mm 3Kg 820M/Sec \| ≈0.45Kg explosive | 2026-12-08 |
| US AP M70 | S7 | wikitext ammunition table | AP Shot M70 ... {{convert\|2.85\|kg ... {{convert\|853\|m/s | 2026-12-08 |
| US APC M86 | S7 | wikitext ammunition table | APC Shell M86 ... {{convert\|3.30\|kg ... [[Dunnite]]<br>{{convert\|34\|g\|oz\|abbr=on}} ... {{convert\|823\|m/s | 2026-12-08 |
| Penetration AP | S7 | wikitext Performance table, caption + row | Estimated armour penetration (versus vertical armour) ... AP<br>(L/50 barrel) ... {{convert\|135\|mm ... {{convert\|112\|mm ... {{convert\|89\|mm ... {{convert\|70\|mm ... {{convert\|55\|mm | 2026-12-08 |
| Penetration APCBC | S7 | same | APCBC<br>(L/50 barrel) ... 115 ... 103 ... 90 ... 78 ... 68 | 2026-12-08 |
| Penetration APDS | S7 | same | APDS ... 177 ... 160 ... 140 ... 123 ... 108 | 2026-12-08 |
| Penetration S9 | S9 | table | AP ... 74mm/1000m ; APCBC ... 88mm/1000m ; APCR ... 90mm/1000m ; APDS ... 146mm/1000m | 2026-12-08 |
| Penetration S10 | S10 | gun data page | Penetration(mm@30°) \| 95 \| 92 \| 85 \| 74 \| 64 \| 56 \| 48 \| 42 ; Penetration(mm@0°) \| 110 \| 106 \| 99 \| 86 \| 75 \| 65 \| 56 \| 49 | 2026-12-08 |
| S10 method | S10 | gun data page | The information we use to calculate the penetration tables, flight times and the hit probability comes from the Gun Calibre, the Shell Mass(Kg) and the muzzle velocity, plus range reductions to allow for gravity and wind resistance. | 2026-12-08 |
| Flight time AP | S10 | gun data page | Flight Time(Secs) \| 0.12 \| 0.24 \| 0.49 \| 1.03 \| 1.61 \| 2.24 \| 2.91 \| 3.62 | 2026-12-08 |
| Tank gun pen | S7 | wikitext | AP in use as a tank gun, penetration was 81&nbsp;mm (for Mark 3 gun) and 83&nbsp;mm (Mark 5) at 500 yards and target at 30°. | 2026-12-08 |
| Panzer III A-C | S11 | Armour section | The Panzer III Ausf. A through C had {{convert\|15\|mm\|in\|2\|abbr=on}} of [[rolled homogeneous armour]] on all sides with {{convert\|10\|mm\|in\|2\|abbr=on}} on the top and {{convert\|5\|mm\|in\|2\|abbr=on}} on the bottom. | 2026-12-08 |
| Panzer III D-J,L | S11 | Armour section | upgraded to {{convert\|30\|mm\|in\|2\|abbr=on}} on the front, sides and rear in the Ausf. D, E, F, and G models, with the H model having a second {{convert\|30\|mm\|in\|2\|abbr=on}} layer of face-hardened steel applied to the front and rear hull. The Ausf. J model had a solid {{convert\|50\|mm\|in\|2\|abbr=on}} plate on the front and rear, while the Ausf. J¹, L, and M models had an additional layer of offset {{convert\|20\|mm\|in\|2\|abbr=on}} homogeneous steel plate on the front hull and turret | 2026-12-08 |
| 6-pdr MV 1942 | S12 | TM 30-410, anti-tank gun section, para b. '6-pounder', fig. 71 | The  6-pounder  anti-tank  gun  (fig.  71),  with  a  muzzle velocity  of  2,700  feet  per  second | 2026-12-08 |
| 6-pdr calibre/carriage | S12 | same | A  57-mm  gun, the  6-pounder  is  normally  mounted  on  a  low  90-degree  split-trail  wheeled  carriage | 2026-12-08 |

## Drag fit (lead, task 1.L5, provisional)

Fitted one form factor to the S10 flight times (confidence E, not a firing table) for the placeholder AP round (2.85 kg, 57 mm, 853.4 m/s, generic ogive Cd table): form factor 1.252, RMS time-of-flight error 0.9%. Residuals at 400/800/1200/1600/2000/2400 m: -0.40, -1.20, -1.03, -0.83, -0.01, +1.32 %. The trend (negative then positive) means the muzzle velocity and the drag shape do not both match S10; one parameter cannot fix that, and the table cannot support more. Redo with the real range table. Tool: `tools/fit.mjs` (about 15 s). Fire table at 500/1000/1500/2000 yd: elevation 0°04′/0°20′/0°35′/0°50′, flight 0.56/1.16/1.80/2.50 s.

## Search notes (Lane A, 2026-12-08)

- Network opened later: pages were fetched with curl (WebFetch still fails DNS). Fetched: Wikipedia wikitext (S7), canadiansoldiers.com (S9), wwiitanks.co.uk (S10).
- Not found: rifling (grooves, twist, direction), chamber volume, charge mass, peak pressure, projectile length/shape/diameter, tracer burn time, real range table S2 (elevation, remaining velocity), temperature/charge corrections. archive.org advanced search for 6-pr handbook, range table, Bird & Livingston, Hogg returned nothing relevant (only a 13-pr 1909 handbook and unrelated items).
- S7 and S10 and S9 are secondary or tertiary; S10 flight times and penetrations are the site's own calculation, not trial data. S9 pounds figures are rounded.
- 1.A5: only Wikipedia (S11) fetched. Panzer Tracts / Tank Museum not reachable or not found.
- 1.A6 materials: not found. One web search (57 mm penetration of sandbags, brick, concrete) gave only titles; leads: US WWII 'Terminal Ballistic Data' (57-mm APC M86 perforation of concrete pillboxes; scribd copy), uxo.defence.gov.au Projectile6pr57mmRev02.pdf (host blocked: no HTTP response), FM 3-06.11 ch.7 (theblackvault.com). All unread, so no values.
- 1.A7: remaining rows (recoil, carriage geometry, sights, graticule, barrel life, misfire drill): not found.

## Second pass notes (Lane A, 2026-12-08)

- New value: S12 (period US handbook) gives 6-pdr muzzle velocity 2,700 ft/s (822.96 m/s, derived), gun type not stated (probably the early AP shot). Compare S9 AP 2693 fps; S7 AP 853 m/s (L/43), 892 m/s (L/50). Adds to the muzzle velocity conflict; nothing chosen.
- Real range table / firing table for the 6-pr: NOT FOUND ONLINE after: archive.org advancedsearch (about 20 queries: 6-pounder, 6 pdr, range table, handbook, Bird & Livingston, Hogg, Ordnance Board, Panzer Tracts), full text of TM 30-410, Tschappat Text-book of Ordnance and Gunnery, Hayes Elements of Ordnance, Wikipedia (article and talk), canadiansoldiers.com, wwiitanks.co.uk. Bird & Livingston and Hogg are not on archive.org (copyright). We should ask the user for a copy of the range table or a scan.
- Hosts blocked from curl: wiki.warthunder.com, old-wiki.warthunder.com (HTTP 401 on one URL), uxo.defence.gov.au (no response), apps.dtic.mil, scribd.com, theblackvault.com, dn*.ca.archive.org (HTTP 403 on file downloads, so only stream/_djvu.txt pages work). tankmuseum.org answers (HTTP 200) but its search for 6-pounder returned only RSS/paging links; no data read.
- Rifling (grooves, twist, direction, depth), chamber volume, charge mass, peak pressure, shot length/ogive for AP/APCBC: NOT FOUND. One extended web search returned only 1899 handbook material for other guns (unusable).
- 1.A6 materials: NOT FOUND with exact quotes suitable for Poncelet/NDRC constants. Wikipedia concrete/brick/sand pages hold no ballistic constants; Tschappat (c.1917) has no Poncelet constants; FM 5-15 archive page was HTML only.
- 1.A5: no further Panzer III data found (angles, side/rear/roof, BHN, dimensions).
