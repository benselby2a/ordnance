# The rendering engine (from Canyon Run)

Ordnance renders with the engine built for Canyon Run. The original was a single `canyon/scene.js` of about 2,700 lines; it is no longer in this repo. Phase 1 extracted the reusable parts into `render/` (see Modules below).

This file explains how the engine works and the traps it has already fallen into, so a session can change it safely. **Read it before touching rendering.**

## Modules (`render/`)

| File | Contents |
|---|---|
| `params.js` | `?name=value` tuning (`num`), `DPR`, `smooth`, `halton`, `mulberry32`. Safe to import in Node |
| `noise.js` | the cached 3D noise texture (`getNoise()`) |
| `materials.js` | cloud shadows (`CLOUD`, `CLOUD_GLSL`), the two-shadow-map blend (`LIGHTS_BEGIN`), baked light, `patchCommon`, `makeLitMaterial()` |
| `passes.js` | `AtmospherePass` (haze, dust, light shafts), `TAAPass` (`setMover` for the one object smoothed by its own previous matrix) |
| `lens.js` | grade, vignette, grain, heat shimmer |
| `sky.js` | `sunDirection`, `addSky` (with the environment map), `addClouds` |
| `lights.js` | `addSun`: the wide 4096 map, the near 2048 map and the sky light |
| `engine.js` | `createRenderer`, `createEngine`: the pass chain, accumulation, shadows, the draw-only-when-needed loop, `resize`, `step`, `invalidate`, `hold` |
| `demo.html` | a lit plane, shapes, sky, clouds, haze and a spinning box; the browser tier checks it loads, settles, draws while the box moves and stops after |

A new scene builds its geometry with `makeLitMaterial()`, adds `addSky`, `addClouds` and `addSun`, creates the engine with a camera and `hooks`, and calls `engine.resize(w, h)`. See `render/demo.js` for the smallest working example. The canyon's own `canyon/scene.js` is untouched and still deploys at `/canyon/`.

## Pipeline

The passes run in this order, through three.js `EffectComposer`:

1. **RenderPass:** the scene.
2. **Atmosphere pass.** It works from each pixel's depth:
   - haze thickens with distance and shifts from warm dust to blue-grey;
   - extra dust pools low down;
   - **light shafts:** the first stretch of each view ray is tested against the sun's shadow map, so dust glows only where sunlight actually crosses it.
3. **TAA:** smooths edges while the camera moves (below).
4. **Bloom:** UnrealBloomPass, with a high threshold so only real highlights glow.
5. **Radial blur** for speed. Canyon only; Ordnance replaces it with motion blur for the shell camera.
6. **OutputPass**, then a **lens pass:** vignette, grain, colour grade, heat shimmer.

**Tone mapping:** AgX, exposure about 0.7, set on the renderer.

**Materials:** standard three.js materials, patched through `onBeforeCompile` (see `patchCommon` in the canyon). The patches add:
- world position;
- baked light (sky occlusion and bounce, stored per vertex);
- cloud shadows;
- a blend of two shadow maps.

To add a material that matches the canyon's look, patch it the same way, or the lighting won't match.

**Noise:**
- Four tiling noise fields are computed **once** into a small 3D texture (`makeNoiseTexture`), and shaders read them back with texture lookups.
- Working noise out per pixel was about 60 evaluations per pixel, far too slow on phones.
- New procedural textures should sample this texture, or be baked once into a texture at load, rather than computed per pixel.

## Render loop: draw only when needed

- **Nothing draws on a timer.** `kick()` queues one `requestAnimationFrame(tick)`, and does nothing if one is already queued.
- **`tick()`:**
  1. Advances anything animating, using the elapsed time capped to 1–100 ms.
  2. Calls `renderWorld()` if the camera moved or something is animating.
  3. Kicks again only while something is still moving.
- **Anything that changes the picture must call `kick()`.** If you forget, the picture freezes.
- **Anything that animates must stop kicking when it stops.** If you forget, the page redraws forever and drains phone batteries.
- The browser checks fail if the page is still looping after a gesture settles (`__canyonDebug().looping`).
- **Never queue a second requestAnimationFrame directly.** It makes every frame draw twice.
- **Continuous motion belongs in `hooks.update` (return true), never on a timer of its own that calls `invalidate()`.** Between such calls the engine thinks the scene is still and draws refining frames, shadow maps included, which judders. Place it by `engine.frameTime`; `engine.frameMs` caps the pace.
- **Time anything in a scenario with `ui/clock.js`** (`now`, `later`, `cancel`), not `performance.now()` or `setTimeout`: the game's clock stands still while the page is hidden. `engine.frameTime` is the screen's clock; subtract `clock.lost`. Sound also stops when the window loses focus (`audio/blast.js`).
- **Pace animation by elapsed time, not per frame.** Easing per frame speeds up and slows down with the frame rate, which reads as judder.

## Refining the picture when still (accumulation)

When nothing moves, the engine draws `ACC_N` more frames (32 by default; `?accum=` overrides) and averages them, one per screen refresh. Each frame is:
- shifted by a fraction of a pixel (Halton sequence), for smooth edges;
- lit from a slightly different point on the sun's disc, for soft shadow edges, which means the shadow maps are redrawn;
- seen through a different point of a small lens, for depth of field.

Rules:
- **`renderWorld()` restarts refinement** (`acc.k = 0`).
- **`accRestore()` undoes the shift and the moved sun.** It must run before anything reads the camera or the sun.
- **`window.__settled`** turns true when refinement finishes. Screenshot tools wait for it.

## TAA (smoothing while moving)

- While the camera moves, each frame is shifted by a sub-pixel amount and blended with the history.
- Each pixel's position in the previous frame comes from its **depth and the previous camera matrix**, and the history colour is clamped to the range of its current neighbours.
- **Moving objects smear** under this, because depth plus camera motion doesn't describe how they moved.
  - **The canyon's fix:** a box test in the ship's local space. Pixels inside the box are reprojected with the ship's **previous world matrix** (`uShipInv`, `uShipPrev`).
  - **Ordnance has many moving objects:** the recoiling barrel, the breech block, the shell, tanks, debris. Phase 1 must generalise the fix, either with a short list of objects and their previous matrices or with a proper motion-vector buffer. Until it does, any new moving object will smear.

## Shadows

- **Two directional shadow maps:**

  | Map | Size | Coverage | Redrawn |
  |---|---|---|---|
  | **Wide sun map** | 4096² | The whole area | Only when asked |
  | **Sharp near map** (`nearSun`) | 2048² | ±40 m (`?nearshadow=`) | Follows the camera, snapped to its own texel grid so edges don't crawl; redrawn after the camera moves a few metres |

  The material patch blends the two near the near map's edge.
- **`autoUpdate = false` on both maps.** Call `markShadows(far, near)` whenever a light, or anything that casts a shadow, changes. Forgetting this leaves stale shadows; redrawing the 4096 map every frame is slow.
- **Trap:** three.js's shadow pass tests object **layers against the main camera**, not the shadow camera, so layers can't keep an object out of one shadow map.
  - **The canyon's fix:** turn `castShadow` off on the moving object around a redraw of the wide map, so it appears only in the near map (which is redrawn every frame while it moves).
  - Use the same approach for the recoiling parts and shells.
- **Plan:** Ordnance adds a third, very sharp map for close-ups of the breech (`PLAN.md` §8a).

## Baked light

- Sky occlusion and single-bounce light (scaled up to stand in for multiple bounces) are computed per vertex when the world is built, and stored in vertex attributes.
- Anything that changes the terrain shape, such as craters, must re-bake the affected area, or it will be lit wrongly.
- Cavities darken the occlusion, which also drives the wear masks planned for the gun.

## Performance and devices

- **Pixel ratio is fixed** for the session (`?dpr=`). Changing the resolution mid-drag rebuilds every screen-sized buffer, which causes a visible hitch on phones.
- **iPhone and iPad (Safari) memory is the hard limit.** Count the memory of every render target and texture:
  - a 4096² depth map is 64 MB;
  - the full-screen buffers are repeated across the passes.
- **Quality first** (`PLAN.md` §1). A manual quality setting lowers map sizes and the number of refining frames; it never switches on by itself.
- **`?stats`** shows the times of moving frames.

## Tuning parameters

Most constants can be overridden with a query parameter (`num('name', default)`), so tuning needs no code edits. The list is in the header comment of `canyon/scene.js`. Keep this pattern in `render/` and document each parameter where it's read.

## Test hooks

| Hook | Use |
|---|---|
| `window.__ready` | World built, first frame drawn |
| `window.__settled` | Refinement finished; safe to screenshot |
| `window.__canyonDebug()` | Read-only state: camera, renders, `looping`, `refining` |
| `window.__canyonView(pos, target)` | Put the camera somewhere and redraw |
| `window.__canyonFly(seconds, keep)` | Advance in fixed 1/60 s steps (a slow test machine sees the same result) |

Ordnance's versions are `window.__ord*`: `__ordDebug()`, `__ordStep(n)`, `__ordSpin(on)`, `__ordView(pos, target)` in the demo. Any action a check needs must have a fixed-step hook, never a real-time wait.

**Headless runs (browser tier, `docs/strategy.md` §6):**
- Chromium with SwiftShader (`--use-angle=swiftshader --enable-unsafe-swiftshader`). There is no GPU, so starting the canyon takes about 12.7 s (launch 0.5 s, load, build and first frame 12.2 s, light bake 1.1 s). Budget for that.
- Viewport 480×270, `?dpr=0.25&accum=3`.
- **One launch per run, one browser at a time.** `tools/browser.cjs` takes the lock `.browser.lock`; a second run waits. Reset state through hooks between checks instead of reloading the page.

**Testing without a browser:** plain Node can run three.js maths, geometry and scene-graph code through `tools/node-three.mjs` (`node --import ./tools/node-three.mjs --test ...`), so gun-part dimensions, terrain heights and layout maths belong in fast Node tests. Only rendering needs the browser.

## Gotchas

Add short notes here when a session learns something the next one needs.

- Adding a draw from the main random stream changes everything generated after it. Give each new feature its own stream (`mulberry32(SEED ^ CONST)`).
- `three.js` shadow layers: see Shadows above.
- A frozen picture after a change usually means a missing `kick()`. A page that never stops drawing means something keeps kicking.
- A shader depends on what it is drawn into: `renderer.compile()` with no render target set builds the variants for the screen, which the game never uses, and the real ones are then built in mid-game. Warm up through `ui/warmup.js`, which sets a target like the composer's own.
- three.js throws a shader away with the last material that uses it, so the next target built it again. `ui/warmup.js` pins every shader once loading is over.
- Graphics work is queued: a draw call returns at once and the stall lands on a later one. To show honest progress, wait on a fence (`done()` in `ui/warmup.js`).
- `window.__ready` is set when the loading screen goes, and the engine draws nothing before that (`createEngine({ wait: true })`, then `start()`). The browser check `loading-complete` fails if shaders are built after it.
