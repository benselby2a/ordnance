# Conventions

These rules keep the code consistent across sessions and models. If a rule has to change, change it here first.

## Units

- **Inside `core/` and the sim: SI only.** That means m, kg, s, Pa, K, J, N, m/s and **radians**.
- **Period units appear only at the edges:**
  - **Loading data:** values are stored in their source units and converted by the loader (below).
  - **UI:** yards, ft/s, inches, degrees and minutes, and the period sight markings. Metric is a toggle.
- **All conversions live in `core/units.js`.** Use its exact factors:
  - 1 yd = 0.9144 m
  - 1 ft = 0.3048 m
  - 1 in = 0.0254 m
  - 1 lb = 0.45359237 kg
  - 1 grain = 64.79891 mg
  - 1 cwt = 112 lb
  - 1 long ton = 2,240 lb
  - 1 psi = 6,894.757 Pa
  - 1 ton/in² (British long ton per square inch, used for chamber pressure) = 15.4443 MPa. Check this against a source before relying on it.
- **Variable names carry non-SI units:** e.g. `rangeYd`, `mvFps`, `elevMin` (minutes of arc). A name with no unit suffix is SI.
- **Angles:**
  - Radians in code.
  - Degrees only in data and UI. Use `units.deg(x)` / `units.toDeg(x)`.
  - Elevation is shown in **degrees and minutes of arc** (1° = 60′), as on British WW2 sights, unless a sight's data says otherwise. Accuracy targets are in minutes, not mils.

## Coordinate frames

There are two frames. Convert between them in **one place only**: `sim/frames.js`.

| Frame | Used by | Axes |
|---|---|---|
| **Ballistic** | `core/` | x downrange (the gun's zero line of fire), y up, z to the right when looking downrange. Right-handed. Origin at the trunnion axis, on the gun's centre line, at the height and position given in `data/range.js` |
| **Render** | three.js, `render/`, `gun/`, `targets/` | x right, y up, −z downrange (three.js convention). Right-handed. Origin at the firing point on the ground |

**One origin, defined once.** `data/range.js` holds the trunnion position relative to the firing-point ground origin (height above ground, and position on the range), and the positions of the range boards. The range boards, the targets and `sim/frames.js` all take it from there, so "1,000 yd" means the same thing everywhere.

**Terrain.** `groundAt(x, z)` returns a height for any point. Beyond the edge of the generated terrain the ground is flat and level at the height of the terrain's edge, so a shot landing out there still gets an impact.

Conversion, ignoring the origin offset:
- render.x = ballistic.z
- render.y = ballistic.y
- render.z = −ballistic.x

This is a pure rotation (determinant +1).

**Gravity** is −y in both frames, at **9.80665 m/s²** standard. The local value can be set in the scenario.

## Time and determinism

- **The sim advances in fixed steps, never by frame time.**
  - Flight: RK4 at **1 ms**. A shorter final step lands exactly on the impact.
  - Interior ballistics: **1 µs** (it is fast and short).
  - Recoil and mechanisms: **0.5 ms**.
  - The renderer interpolates between sim states for display.
- **The same seed and inputs give a bit-identical result**: the same trajectory, the same hits and the same damage. Replays and shareable links depend on this. Never let the render frame rate, the device or the wall clock affect the sim.
- **Randomness comes only from `core/rng.js`:**
  - It provides mulberry32 generators, as in the canyon.
  - Each purpose has its **own named stream**, derived from the shot seed and a fixed per-purpose constant: muzzle velocity, jump, layer error, misfire, fragments, and so on.
  - Separate streams mean that adding a random draw for one purpose never changes the numbers drawn for another. The canyon learned this the hard way.
- **Floating point and cross-browser determinism:**
  - Addition, subtraction, multiplication, division and `Math.sqrt` are exact under IEEE 754 and behave the same everywhere.
  - `Math.sin`, `cos`, `tan`, `exp`, `log`, `pow` and the `**` operator are **not**: V8 (Chrome) and JavaScriptCore (Safari) can differ in the last bit. In `core/`, use `core/dmath.js`, a deterministic port, instead. `tools/lint.mjs` fails the fast tests if `core/` uses the others. For small integer powers, multiply.
  - Don't reorder sums for speed in `core/`: the order changes the last bits.
  - Shareable links also carry a **result hash** of the shot, so a replay on another device that differs is detected rather than silently wrong.

## Data files

- Data lives in `data/` as ES modules that export plain objects, with JSDoc typedefs in `data/schema.js`.
- **One source of truth.** `data/*.js` is what the code reads. `data/sources.js` lists the sources. `data/research.md` is the evidence worksheet (quotes, locators, conflicts) that values are chosen from. `docs/datasheet.md` is **generated** from `data/*.js` by `tools/datasheet.mjs`; never edit it by hand.
- **Every physical number is a sourced value:**

```js
// data/ammo/qf6pdr/ap-shot.js
export default {
  id: 'qf6pdr-ap',
  name: 'Shot, AP, 6-pr',
  introduced: { v: 'XXXX', src: 'S?' },
  projectile: {
    mass:     { v: 0.0,  u: 'lb',   src: 'S?', conf: 'B' },
    diameter: { v: 57,   u: 'mm',   src: 'S?', conf: 'A' },
    length:   { v: null, u: 'mm',   src: null, conf: 'E', note: 'todo' },
  },
  mv: {
    mk2: { v: 0, u: 'ft/s', src: 'S?', conf: 'B' },
  },
};
```

- The loader (`data/load.js`) converts every `{ v, u }` to SI and **fails loudly** in four cases:
  - the unit is unknown;
  - a value is `null`;
  - the source ID isn't in `data/sources.js`;
  - an `E` (estimate) value is used where `PLAN.md` requires a sourced value. Validation-critical values are listed in `data/required.js`.
- **The example shows the format only:** the values and source IDs are placeholders. Real values are chosen from `data/research.md`.
- **Reference temperature and similar constants are data too.** The 21 °C charge-temperature reference, for example, comes from the range table's stated standard (`data/`), not from code.

## Module boundaries

```
core/      pure physics: no imports outside core/
data/      plain data + loader: imports core/units.js only
sim/       glue: runs core/ with data/, owns the clock and events, converts frames
render/    engine (from canyon): knows three.js, knows nothing about guns
gun/ targets/ views/ drill/ audio/ ui/   features: import sim/, render/, data/
```

- `core/` must never import three.js or DOM code, so that the physics tests run in plain Node.
- **Features talk to the sim through events,** e.g. `fired`, `shotExit`, `impact`, `penetration`, `componentHit`, `breechOpened`. They don't reach into sim state directly.
- **`sim/events.js` is the contract.** It lists every event name and the shape of its payload (JSDoc types). Lead-only: change it at kick-off or in a separate commit, never inside a lane.
- **No asset files.** Models built by a script in `tools/models/` go in `models/`. The other exception: icons generated by `tools/make-icon.mjs` go in `icons/`, and screenshot baselines go in `tools/baselines/`. Both are made by code. `tools/lint.mjs` enforces this.

## Tests

Three tiers (`docs/strategy.md` §6):

| Tier | Command | Runs | Budget |
|---|---|---|---|
| 1. Fast | `npm test` | Syntax, rule checks, Node unit tests, `validate.mjs`. No browser | **Under 30 s**, enforced |
| 2. Browser | `npm run check` | Headless Chromium checks, one launch, serialised by `.browser.lock` | About 5 min, phase end |
| 3. Pictures | `npm run shots` | Baseline views compared pixel by pixel, plus hero shots | About 3 min, phase end |

- **Use `npm test`, not `node --test core/`.** On Node 22 a bare directory argument fails; `tools/test-fast.mjs` finds the test files itself.
- **Unit tests** use `node:test` and `node:assert`, in `*.test.js` beside the code. No test framework dependency. Tests that need three.js (geometry, terrain heights) run through `tools/node-three.mjs`, which resolves `three` as the page's import map does. WebGL isn't available in Node, so only maths, geometry and scene-graph code can run there.
- **Golden values** (expected numbers) sit in `*.golden.js` files next to the test, each with a comment naming where it came from: an analytic formula, a published table, or a published worked example. They are protected files.
- **Test switches on the physics.** `fly()` takes options to turn off spin and to fix the drag coefficient and the atmosphere, so analytic tests isolate one effect.
- **Accuracy validation** (`tools/validate.mjs`) reads `data/validation/` and the tolerances in `tools/targets.js`. Those tolerances copy `PLAN.md` §9; change them only by changing the plan.
- **Browser checks** (`tools/check.cjs`):
  - a tiny viewport, `?dpr=0.25&accum=3`;
  - wait for `window.__ready`;
  - pass/fail lines;
  - a final check that there were no page errors;
  - every gesture must be followed by the page settling (no endless redraw);
  - actions go through fixed-step hooks (`window.__ordStep(n)`), never real-time waits.
- **Screenshots** (`tools/shots.cjs`) render fixed camera views into `shots/` (git ignores it), compare the baseline views with `tools/baselines/`, and attach hero shots to the try-out note.
- **A test is never weakened to pass.** Don't change golden values, tolerances or assertions, and don't skip or delete a test. A `todo` marker is for tests written before their code, and the task that implements the code removes it.

## Depth
The haze pass works from the depth of the solid world. Anything see-through that hangs in the air is therefore drawn after it, in its own pass, and hazed by its own distance (`render/air.js`).
- Every `Sprite` and `Points` joins that pass by itself. A floating see-through mesh joins with `material.userData.air = true`.
- Do not use `depthWrite` to steer the haze: the pass turns it off and compares with the world's depth in the shader.
- Marks that must never be hazed or hidden (the skull) go on the overlay layer (`render/overlay.js`).
- Decals sit on a surface with `polygonOffset`, never by writing depth of their own.
