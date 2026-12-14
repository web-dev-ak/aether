# Terrain changes and camera stability

**14 December 2026 · M1.2 complete · M1.3 and M1.4 in progress**

[Phase tracker](../../../PROGRESS.md) · [Earlier measurements](../m0-01/README.md) · [51 unit tests](unit-results.json) · [Production checks](production-check.json)

## Terrain handoff

The previous rebuild cleared the usable road as soon as a setting changed. [Landscape](../../../src/world.ts) now keeps the existing road and its contact grids active while a replacement loads outside the scene. The menu shows the latest selection. The running ride still uses the old surface, width, road sampler and scenery. Five sections of ground and collision data and three sections of grass must be ready around the rider. Full ground geometry arrives before the decorative mesh work, so the fallback needs no separate low-resolution road.

Before the next physics tick, [the game loop](../../../src/main.ts) installs the new settings, scene groups, contact grids, origin and road sampler. A later edit discards unfinished work. A restored trip can start at a different station. In that case the game holds the simulation until the correct terrain is present. This avoids riding an invisible stretch of road. A deliberate change of route, width or landscape can still visibly change the scene.

The [first run](streaming.json) and [final run](streaming-final.json) withheld worker replies in Edge at 1280 × 720. The final run used the Worlds panel to change road width, then resumed immediately. The last two cases forced the cold path with no valid old road.

| Requested delay | Available ground | Draws while waiting | Distance while waiting | Hidden ticks | Mismatched frames |
| --- | --- | ---: | ---: | ---: | ---: |
| 100 ms | Current road | 2 | 0.71 m | 0 | 0 |
| 250 ms | Current road | 16 | 4.37 m | 0 | 0 |
| 100 ms | None | 0 | 0 m | 0 | 0 |
| 250 ms | None | 0 | 0 m | 0 | 0 |

The live cases skipped zero draws for missing terrain. The mismatch check compares active road width, material width, chunk presence and render origin. The [scene tests](../../../tests/streaming.test.ts) also inspect collider identity, stale replies, disposal, negative coordinates and forward and reverse boundary crossings at 55 m/s. The first live edit still had a **95.8 ms draw gap**. A complete terrain swap can also briefly retain two sets of geometry. Frame timing and peak memory remain open.

## Frame pacing

Headless Edge on AMD Radeon Graphics, High settings, 60 FPS cap, live audio, identical controls and 24 seconds per run. Steady intervals exclude the first five seconds. The fixed runs used 1920 × 1080. Intervals measure submitted animation callbacks. The host showed roughly 6.94 ms display slots, and other GPU load and temperature were uncontrolled.

| Build and route | Mean FPS | p95 ms | p99 ms | Over 33.4 ms | Worst including startup |
| --- | ---: | ---: | ---: | ---: | ---: |
| Terrain handoff, Alpine | 59.13 | 21.0 | 27.8 | 6 / 1123 | 111.1 ms |
| Reflection scheduling, Alpine | 57.36 | 27.8 | 34.8 | 23 / 1091 | 131.7 ms |
| Camera controls and landmark traces, Alpine | 50.26 | 34.7 | 41.7 | 101 / 955 | 173.7 ms |
| Terrain handoff, Fjord | 60.00 | 20.9 | 21.0 | 0 / 1140 | 41.7 ms |
| Reflection scheduling, Fjord | 60.00 | 20.9 | 21.0 | 0 / 1140 | 62.5 ms |
| Camera controls and landmark traces, Fjord | 57.34 | 27.8 | 34.8 | 26 / 1089 | 62.5 ms |
| Adaptive, Alpine | 59.65 | 20.9 | 27.6 | 6 / 1133 | 277.8 ms |

The [water pass](../../../src/lake.ts) checks visibility using a deferred depth query on the main camera. Obscured water gets fewer updates. A cut, substantial turn or origin change forces a fresh projection. [Mirror refreshes](../../../src/mirrors.ts) can briefly wait for lake or canopy work. Concurrent lake and mirror refreshes on Fjord went from 77 to 0 in the first repeat and 3 in the final repeat. Timing varied substantially. The initial shader warm-up still leaves cold stalls.

In a separate [matched pair](visibility-pair/manifest.json), turning off visibility queries yielded 46.69 FPS with 334 lake refreshes. Enabling them yielded 47.70 FPS with 246 refreshes. One pair supports a reduction in redundant work. The larger changes in frame time remain unexplained. The [adaptive run](adaptive/manifest.json) ranged from 1920 × 1080 down to 1152 × 648 and finished at 1459 × 820. **The fixed 1080p High target is still open.**

## Camera and sound

In **Settings → Riding**, Reduced camera motion skips the opening sweep and scales the normal riding views' roll, anticipatory steering offset and head movement from acceleration to 20%. The bike's physical lean stays unchanged. Speed FOV boost ranges from 0 to 10 degrees. Set it to 0 for a constant field of view at speed. Both choices persist across reloads. The authored cinematic orbit and photo controls remain independent.

[The camera test](../../../tests/origin-camera.test.ts) compares the same motion in two coordinate systems over 20 crossings in each of five views. The [Alpine chase](final/alpine-fixed.jpg) and [Fjord cockpit](final/fjord-fixed.jpg) traces record screen coordinates for both axle pivots, the design position of the tank crown and a horizontal sight line. Points behind the near plane are omitted. Each live run covered one origin change. Reviewing twenty rendered crossings and comparing expected and actual paths remain open. Neither still has visual approval.

The verifier checked common simulation checkpoints and one shift sequence increment per accepted gear change at the expected 120 Hz tick. The production check verified the audio worklet stayed running. Listening quality and output latency need separate evaluation.

## Reproduce

Run `npm run verify:phase` to recompute the saved measurements from the compressed traces. For fresh measurements run `npm run check:streaming`, then `node tools/benchmark.mjs alpine-fixed fjord-fixed`, `node tools/benchmark.mjs alpine-fixed-visibility alpine-fixed` and `node tools/benchmark.mjs alpine-adaptive`. The suffix `-visibility` disables the query for that comparison. Each command writes a new directory under `.source/runs`. Run `npm test`, `npm run build` and `npm run test:production` to repeat the game checks.

Next, measure the first ride transition separately from the steady ride. Check shader compilation, shadow and texture uploads and frame submission at a known refresh rate. Repeat in alternating order and log both frame times and the achieved drawing resolution.
