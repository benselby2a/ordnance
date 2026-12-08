# Phase 2 try-out: the real gun

Live page: https://benselby2a.github.io/ordnance/ (iPhone, iPad, desktop)

## What to try
1. **The gun.** A detailed 6-pounder: wheels, split trails and spades, shield with a barrel slot and rivets, cradle, recoil cylinders, breech ring and sliding block, handwheels, telescope. Use the View tab: Crew, Breech (close-up) and Sight.
2. **Serve it by hand (Drill tab).** The panel tells you the next step. Open the breech, choose AP or APCBC, load (a round pushed fully home closes the breech itself), then FIRE (or Space). The empty case stays in until you open the breech again.
3. **Gestures.** In the Breech view, drag the left handwheel round to elevate, drag the lever down to open the breech and up to close it. In the Sight view, drag to lay finely (a quarter of a minute of arc per pixel). Everywhere else, drag to look and pinch to zoom.
4. **The sight.** A telescope view with the graticule: range marks below the crosshair, lead marks along it. The marks are worked out by the same flight physics the shot uses, so laying the target on the 1,000 yd mark should hit it on a standard day.
5. **Failures.** About 1 shot in 250 misfires and 1 in 500 hangs fire (both are estimates). Try opening the breech early.
6. **Weather tab.** Temperature, pressure, humidity and wind change the next shot. Wind direction is the way it blows toward: 0 tail wind, 90 from the left, 180 head wind.
7. **Spin drift.** The card shows Drift (L or R) for each shot. It grows with range and flips with the twist direction (the 6-pounder is right-hand).
8. The Lay tab keeps the exact steps in minutes of arc (W/S/A/D on a keyboard, Shift for 10).

## What to judge
- Is the drill clear without instructions? Is the hint line enough?
- Are the handwheel and lever gestures easy to hit on a phone?
- Does the gun look like a 6-pounder? Is the sight readable?

## What is NOT real yet
- **Most dimensions are estimates** (confidence E): wheel size, trail length, shield size and thickness, breech block travel and lever arc, handwheel ratios, drill timings, misfire odds. The research found some values only for the US 57 mm copy (recoil length, track, rifling twist, sight field), now cited in `data/guns/qf6pdr.js`. The British handbook and range table are still missing.
- **The sight is a US M69C-like telescope** (3x, 10°27′) with a graticule from our own physics, not the British No. 22c pattern.
- Rounds are placeholders: AP and APCBC share one drag fit. Spin coefficients are estimates, scaled so drift matches a published rule of thumb.
- The model is blocky in close-up: no weld beads, wear or paint chips yet (Phase 3 materials). No sound, flash or smoke.
- The recoil animation is a simple slide. Real recoil physics is Phase 3.

## Checks that passed
`npm test`, `node tools/check.cjs` (including `drill-flow`: buttons, a wrong step, a handwheel drag, a lever drag, the sight graticule), `node tools/shots.cjs`. Code review from `phase-2-start` found five real problems (a hangfire round could fire twice; drift wrong at large traverse; the lever could stick half-open; the graticule always used the AP round; late hangfire events lost); all fixed with tests.

## Decisions for you
- `docs/data-gate.md` still waits for your approval of the data choices (and a range table if you can find one).
- Handwheel ratios and the British drill are unknown. If you have a manual, the build would use it.
