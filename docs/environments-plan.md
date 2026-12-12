# Scenery and environments: plan

Decisions already made (from your answers):
- **Role:** mostly looks, but walls and hedges can hide a target and stop or absorb a shell. No full terrain effects (no ridge blocking the view, no uphill-shot geometry).
- **Weather:** cheap. Mist and overcast are a haze setting in the sky and atmosphere pass (no extra draws). Rain is a light overlay refreshed about 12 times a second, like the dust.
- **Look:** clearly different at a glance, using the same engine (new ground, sky, light, props, haze).
- **Layout:** one scene per campaign. The five missions share the scene and change the target layout, time of day, weather and sun direction.

## 1. What exists today (so the work is reuse, not rewrite)

| Piece | File | Today |
|---|---|---|
| Height function and grid | `range/heightfield.js` | Pure maths. Dunes either side of a level lane, an oasis hollow, ridges at 2.3–3.3 km. Tested in Node. |
| Ground mesh and texture | `range/terrain.js` | Grid mesh, per-vertex sand colour, a tiling 512 px sand texture made on a canvas. |
| Far skyline | `range/backdrop.js` | Rock masses and dune ridges 3–12 km out, faded by the haze pass. |
| Trees | `range/oasis.js` | Palms as instanced meshes, shootable (`destroyNear`). |
| Ground clutter | `range/scatter.js` | Instanced pebbles, scrub, rocks (shootable). |
| Props and structures | `range/props.js`, `data/structures.js` | Sandbags, boards, crates, brick wall. |
| Sky, sun, clouds | `render/sky.js`, `render/lights.js` | Sun from elevation and azimuth, clouds, environment light. |
| Atmosphere | `render/passes.js` | Depth-based haze, light shafts. |
| Weather | `app.js` and the dust | Wind, temperature, dust, heat shimmer. |

## 2. The central change: an environment descriptor

Everything above is built from one data object per environment, and the desert becomes the first one. Nothing visible changes in that step.

```
environment = {
  id,
  height:   { lane width, relief, scale, seed, features[] },   // feeds heightfield.js
  ground:   { palette, texture recipe, tile size },            // feeds terrain.js
  backdrop: { recipe, seed },                                  // far skyline
  trees:    { shape, count, seed },                            // oasis.js generalised
  scatter:  { stones, grass, hedge pieces, walls },
  props:    [ ... ],
  light:    { sun elevation and azimuth by time of day, colour, haze, cloud cover },
  weather:  { defaults, rain, mist },
}
```

A campaign selects an environment id. A mission selects a time of day, a weather preset and a target layout. Ground, props and texture recipes are built once at load and cached (this joins the performance plan: precompute and store).

Step 0 (no visible change): move the desert's numbers into `data/environments/desert.js`, build the scene from it, and confirm the screenshot baselines are identical.

## 3. The three environments

### 3.1 North Africa (the desert, extended)
Already exists. Additions, all small:
- Rocky hammada variant of the ground (more stones, harder colour), used in missions 1–2.
- Gun pits and a ridgeline for Alamein (mission 3), minefield marker posts.
- A sandstorm preset for Mareth: very low visibility haze, light brown, dust particles already in the game.
- Time of day: hard midday, dusk glare for mission 3.

### 3.2 Sicily
Different feel: golden, dry, terraced and tighter.
- **Ground:** gentle rolling hills with stepped terraces (a stepped height function, a few metres high), dry dirt and pale grass vertex colours, terrace edges drawn with a darker band. Same grid and lane, so `groundAt` and the sim are untouched.
- **Backdrop:** a distant mountain with a soft slope (Etna, with a faint plume) in place of the desert ridges.
- **Trees:** olive and orange trees. Olives reuse the palm builder with a round grey-green crown.
- **Walls:** dry-stone field walls, one long instanced piece placed in rows between terraces. Can hide a target and stop a shell.
- **Buildings:** a farmhouse block (box with a tiled roof and shutters) and a bridge for missions 1 and 3.
- **Light:** warm, low sun for dawn (mission 1) and dusk (mission 5), hazy white midday.
- **Weather:** dry dust (exists), heat shimmer.

### 3.3 Normandy
Different feel: green, grey and enclosed. The biggest job.
- **Ground:** flat to gently rolling, green grass and brown mud vertex colours, with a field grid drawn as slightly different greens.
- **Hedgerows:** rows of dense hedge on low banks that divide the fields. One instanced hedge piece, placed along field edges with gaps for gateways. A hedge stops a shell and hides what is behind it.
- **Sunken lane:** a cut in the height function, with banks.
- **Trees:** apple orchard rows and a few tall hedge trees (reuse the tree builder with a broad deciduous crown).
- **Buildings:** a stone village (cuboid houses, slate roofs, a church tower) for mission 2, a bunker (extend the brick and sandbag structures) for mission 1.
- **Beach (mission 1 only):** a sand strip and a few dunes. It is a layout variant inside the same scene, not a separate scene.
- **Light:** overcast, soft shadows (low sun contrast), mist and drizzle.
- **Weather:** mist (haze), drizzle (overlay).

## 4. Shared systems

1. **Walls and hedges as obstacles.** A wall or hedge row is a set of plates in the sim (like the existing brick wall) with a material that stops or absorbs a shell: stone wall like masonry, hedge like soft earth bank, with a reduced chance to stop an AP round and a clear rule for HE. Targets can sit behind them. The existing structure and soft-target code is reused, so this is data plus placement, not new physics.
2. **Rain overlay.** About 200 streaks in one instanced or point draw, refreshed 12 times a second by the same timer the dust uses, switched off when the weather is dry. No effect on idle battery when it is off.
3. **Mist.** A density setting in the atmosphere pass, plus a lowering of sun contrast. No new draws.
4. **Time of day presets.** Dawn, morning, midday, dusk, overcast, set by sun elevation, azimuth and colour. Mission data picks one.
5. **Texture recipes.** Grass, mud, stone, thatch and slate are drawn on a canvas at load, as the sand is, then cached (performance plan, step A4).

## 5. Budgets (phone and battery)

- **Draw calls:** the scene should stay at or under about 400 GL calls, as now. Walls, hedges, trees and rocks are instanced: one draw per kind. Buildings are merged by material.
- **Triangles:** under about 600 k on screen, as now.
- **Memory:** the three environments are never loaded together: only the current campaign's environment is built, and it is disposed when you leave.
- **Idle cost:** a still scene draws nothing. Rain and dust refresh at the low timer only when switched on.
- **Load time:** longer is acceptable (your earlier call). Ground, trees and textures are built at load, not on the fly.

## 6. Tests

- **Height function:** a pure Node test for each environment (the sim ground matches the rendered grid, the lane stays level and the edges blend to zero), like the desert's.
- **Placement:** seeded, deterministic placement of trees, walls and hedges, and a test that nothing stands in the firing lane or on a target.
- **Obstacles:** a test that a shell through a wall or hedge is stopped or absorbed as the data says, and that a target behind one is hidden from the sight.
- **Weather:** rain draws nothing when dry; frame count at idle stays at zero.
- **Screenshots:** a baseline per campaign for a dry midday view and one weather view.
- **Budget check:** the `?perf` readout stays inside the draw-call and triangle budgets for each environment.

## 7. Order of work

1. **Environment descriptor and desert refactor** (no visible change; baselines identical).
2. **Weather and light systems:** time-of-day presets, mist, rain overlay. Usable by the desert first.
3. **Obstacles:** wall and hedge pieces, plates in the sim, hiding and stopping tests, using the desert as the test bed (a stone wall on the range).
4. **Sicily environment**, together with campaign 2.
5. **Normandy environment**, together with campaign 3 (the biggest).
6. Small desert additions (hammada, pits, minefield posts, sandstorm) with campaign 1.

Each step is pushed and tested on its own.

## 8. Open questions

1. **Trees at distance:** hedgerow and orchard rows will fill the view and look dense on a phone. Are you happy to cap how many show at a time (distance culling), as the dust and scatter already do?
2. **Normandy beach:** is a one-mission beach strip inside the Normandy scene acceptable, or should it be dropped to keep the scene simpler?
3. **Buildings:** should houses be damageable (a shell takes a chunk out of a wall) or scenery only? Damageable is much more work.
