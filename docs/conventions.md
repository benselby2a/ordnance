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
  - Mils: the British WW2 sights may use degrees and minutes rather than mils. Use whatever the data sheet says for each sight.

## Coordinate frames

There are two frames. Convert between them in **one place only**: `sim/frames.js`.

| Frame | Used by | Axes |
|---|---|---|
| **Ballistic** | `core/` | x downrange (the gun's zero line of fire), y up, z to the right when looking downrange. Right-handed. Origin at the trunnion axis, on the gun's centre line |
| **Render** | three.js, `render/`, `gun/`, `targets/` | x right, y up, −z downrange (three.js convention). Right-handed. Origin at the firing point on the ground |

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
- **Floating point:** use plain `Math` functions only. Don't reorder sums for speed in `core/`, because the order of operations changes the last bits and breaks bit-identical replays.

## Data files

- Data lives in `data/` as ES modules that export plain objects, with JSDoc typedefs in `data/schema.js`.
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
  - the source ID isn't in `data/sources.md`;
  - an `E` (estimate) value is used where `PLAN.md` requires a sourced value. Validation-critical values are listed in `data/required.js`.
- **The example shows the format only:** the values and source IDs are placeholders. Real values come from `data/sources.md`.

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

## Tests

- **Physics tests** use `node:test` and `node:assert`, in `core/**/*.test.js`. No test framework dependency.
- **Golden values** (expected numbers) sit in the test file with a comment naming where they came from: an analytic formula, a published table, or a published worked example.
- **Accuracy validation** (`tools/validate.mjs`) reads the historical data in `data/validation/` and the tolerances in `tools/targets.js`. Those tolerances copy `PLAN.md` §9; change them only by changing the plan.
- **Browser checks** (`tools/check.cjs`) use the canyon's pattern:
  - a tiny viewport, `?dpr=0.25&accum=3`;
  - wait for `window.__ready`;
  - pass/fail lines;
  - a final check that there were no page errors;
  - every gesture must be followed by the page settling (no endless redraw).
- **Screenshots** (`tools/shots.cjs`) render a fixed list of camera views into `shots/`, which git ignores. Compare them by eye before and after any visual change, and attach them when reporting.
