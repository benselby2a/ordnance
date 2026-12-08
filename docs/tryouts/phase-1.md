# Phase 1 try-out: first shot

Open the live page on your iPhone, iPad and a desktop browser: https://benselby2a.github.io/ordnance/

## What to try
1. You are standing behind a small gun on a flat desert range. Drag to look around; pinch or wheel to zoom.
2. Set the elevation and traverse with the buttons (±1′ and ±10′ of arc), or W/S/A/D on a keyboard (Shift for ±10′).
3. Press FIRE (or Space). A tracer flies, the shell lands with a ring and dust, and the card fills with range, time of flight, drop, remaining velocity and angle of fall.
4. Tap UNITS to switch between yards and feet-per-second and metres.
5. Fire the same aim twice: the card must give identical numbers.
6. Boards stand at 250 yd steps to 2,000 yd. Zoom in to read them.

## What to judge
- Does it feel right to prepare a shot by hand with minutes of arc?
- Is the gun visible and the view usable on each device? Are the buttons easy to hit?
- Is it smooth on your phone?

## What is NOT real yet
- **The numbers are placeholders.** Muzzle velocity, mass and drag are provisional (confidence E): the drag is fitted to flight times from a website's own calculation (S10), not to a firing table. A real 6-pounder range table has not been found online. If you have one, send it; otherwise the build keeps this fallback and says so.
- The gun is boxes and cylinders. The real gun comes in Phase 2.
- There is no wind, no weather, no ricochet, no target and no sound.
- The ground is a gently rolling plain with distant ridges; relief is subtle at eye level.

## Checks that passed at the end of the phase
- `npm test` (fast tier), `node tools/check.cjs` (browser tier), `node tools/shots.cjs` (pictures).
- Code review from `phase-1-start` found 4 important bugs (terrain facing down, a shot that never lands, platform-dependent trig in the shot, unreachable ranges in the fire table). All fixed, with a test each.
- Validation: flight times within 2% of the provisional table at 400–2,400 m; same inputs give the same result hash.

## Open decisions for you
See `docs/data-gate.md` (six conflicts, with a recommended value for each).
