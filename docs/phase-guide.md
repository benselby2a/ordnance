# Ordnance: phase-by-phase guide

What each phase adds, what to try, and what is still not real. Phases 1 and 2 are built and live at https://benselby2a.github.io/ordnance/. Phases 3 to 8 are planned (from `docs/tasks.md`) and will be firmed up at the start of each one. Each phase ends with a try-out you approve before the next begins.

Standing caveat for every phase: many numbers are estimates (confidence E) until the data gate (`docs/data-gate.md`) is settled and a real range table is found.

---

## Phase 1: First shot (built, live)
**You get:** a range with distance boards, flags, sandbags and an ammo box; a placeholder gun; aim and fire; a tracer, path line and dust puff; a numbers card (range, flight time, drop, drift, impact speed).

**Try:**
- Aim with the Lay tab (W/S/A/D, Shift for 10 steps) and fire. Check the card fills when the tracer lands.
- Change units (metric / imperial). Look around, pinch to zoom, rotate the phone.
- Weather tab: wind, temperature, pressure, humidity change where the shot lands.
- Same settings give the same result every time (deterministic).
- Phone portrait, phone landscape, desktop: nothing overlaps; taps are at least 44 px.

**Not real yet:** the round is a placeholder; the drag fit is provisional.

## Phase 2: The real gun (built, live; awaiting your try-out)
**You get:** a detailed QF 6-pounder 7 cwt model; hand-served drill; handwheel and lever gestures; a telescope sight with a physics-derived graticule; misfires and hangfires; spin drift; AP and APCBC rounds.

**Try:**
- View tab: Crew, Breech (close-up), Sight.
- Drill tab: open breech, choose a round, load, close, fire, then open to eject the case. Try steps in the wrong order and read the messages.
- Drag the left handwheel to elevate; drag the lever to open and close the breech; drag in the sight to lay finely.
- Put the target on the 1,000 yd graticule mark and fire on a standard day.
- Fire many shots to meet a misfire or hangfire. Try opening the breech early after a hangfire (danger warning).
- Drift flips with twist direction and grows with range.

**Not real yet:** most dimensions are estimates; the sight is US M69C-like, not the British No. 22c; no sound, flash, smoke; recoil is a simple slide; the model is blocky up close.

## Phase 3: Firing for real (built, live; awaiting your try-out. Details: `docs/tryouts/phase-3.md`)
**You get:** interior ballistics and real recoil; flash, blast dust, smoke, camera shake; the blast can hide the target; muffled hearing and vibration; wear and heat; loading errors; Recruit, Gunner and Expert levels; a shell camera and a report panel; materials (paint, wear, weld beads) on the gun; better lighting (shadows, ambient occlusion, smooth edges on moving parts).

**Try:**
- Fire and watch the recoil and run-out; compare muzzle velocity with the stored value.
- Fire repeatedly: does the gun heat and wear? Do failures get likelier?
- Switch difficulty levels and see how forgiving the drill is.
- Follow the shell with the shell camera; read the report panel.
- Check performance on your phone (shadows, smoothness).

## Phase 4: Armour plates (built, awaiting try-out; see docs/tryouts/phase-4.md)
**You get:** penetration, ricochet and sabot discard; plates with hit marks and bulge; trial layouts; an impact close-up and cutaway; a 1942 / 1944 date selector; gun sounds with distance delay.

**Try:**
- Fire at plates of different thickness and angle; check pass, stop, ricochet.
- Compare AP and APCBC; switch the date and see the round change.
- Open the cutaway after a hit; stand at different distances and listen for the delay.

## Phase 5: Panzer III (first slice built; see docs/tryouts/phase-5.md)
**You get:** a Panzer III by version; internal parts and fragment tracing; holes cut through the model; damage states; hull, turret, running gear, tracks; weathering, fire and smoke; a damage section in the report.

**Try:**
- Hit different areas (hull front, turret, tracks) and read what was damaged.
- Check that a hole appears where the round went through.
- Compare versions' armour.

## Phase 6: HE, soft targets, structures (planned)
**You get:** HE fragments; earth and concrete penetration; craters; trucks and halftracks; walls, sandbags, debris; impact sounds.

**Try:**
- Fire HE at trucks and walls; look at craters and debris.
- Check that fragment damage follows distance from the burst.

## Phase 7: Keep and share (planned)
**You get:** replays that match across browsers; share links with a result hash; shot log, CSV export; an installable app with offline play and generated icons; a tutorial and challenges.

**Try:**
- Share a link and open it on another device: same result?
- Export the log; install to the home screen; play with the network off.
- Work through the tutorial and a challenge.

## Phase 8: Moving targets and polish (planned)
**You get:** moving targets and routes, with lead checked against the graticule; a quality setting; accessibility; help; a final visual review.

**Try:**
- Lead a moving target using the graticule lead marks.
- Switch quality levels on a phone; try text size and contrast options.
- Read the help; go through the polish list.
