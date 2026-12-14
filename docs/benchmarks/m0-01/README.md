# First ride measurements and stability fixes

**14 December 2026 · M0 evidence and first M1 changes**

[Task tracker](../../../PROGRESS.md) · [Original controls](controls.json) · [Visual comparison register](shots.md)

M0 established a repeatable test and identified three problems. The first M1 changes remove short catch-up draws and protect the bike during a terrain rebuild. The [simulation clock](#simulation-clock) update followed these measurements. The full stability target remains open.

## Test conditions

Headless Edge 159.0.4402.55 on Windows, AMD Radeon Graphics through ANGLE D3D11. High, 1920 × 1080 viewport, device pixel ratio 1, 60 FPS cap, live audio worklet. Seed 8347291, clear weather, auto-ride at a requested 132 km/h. The Alpine Vortex and Fjord Nomad start at their existing camera and time defaults. The [approach input](approach.json) starts auto-ride on the first 120 Hz simulation tick.

These are optimized Vite **benchmark builds** with explicit trace hooks. The [production smoke test](production-check.json) runs separately on the shipping build with no debug interface. Logged intervals are the start times of animation callbacks that submitted a draw. They do not measure physical display latency. The interval pattern includes roughly 6.94 ms slots, consistent with a 144 Hz cadence. A 60 FPS cap on that cadence naturally alternates some 13.9 and 20.8 ms intervals. Physical refresh, background GPU load, thermal and power state were uncontrolled. These short runs cannot certify a 60 Hz device tier.

## Baseline and paced runs

Four 24-second rides per build. Exclude intervals that start in the first five seconds. Compute mean FPS as 1000 divided by the mean interval. Compute p95 and p99 by nearest rank within each run. The table counts intervals below 10 ms and above 33.4 ms separately. Each row uses the full steady interval sample.

| Route and profile | FPS before → after | p95 ms | p99 ms | Under 10 ms | Over 33.4 ms |
| --- | --- | --- | --- | --- | --- |
| Alpine fixed | 57.27 → 56.46 | 27.8 → 27.8 | 41.7 → 41.5 | 91 → 0 | 32 → 39 |
| Alpine adaptive | 59.21 → 59.03 | 27.7 → 21.0 | 27.9 → 34.5 | 91 → 0 | 11 → 12 |
| Fjord fixed | 57.63 → 59.79 | 21.0 → 20.9 | 41.6 → 21.2 | 25 → 0 | 25 → 3 |
| Fjord adaptive | 59.82 → 60.00 | 20.9 → 20.9 | 21.0 → 21.0 | 2 → 0 | 1 → 0 |

[Baseline report](baseline/report.json) · [Paced report](paced/report.json) · [Baseline settings and hashes](baseline/manifest.json) · [Paced settings and hashes](paced/manifest.json)

The fixed runs held a 1920 × 1080 drawing buffer throughout. Alpine adaptive reached 1407 × 791 before and 1337 × 752 after. Fjord adaptive stayed native before and reached 1242 × 698 after. All four pairs had matching controls and identical simulated checkpoints over their common ticks. There were no missing draw sections, collisions or logged browser errors in these normal runs. The delayed-worker test below intentionally breaks availability.

### Ranked findings

1. **Long frames and startup stalls remain the largest problem.** The first fixed Alpine drive had a 680.5 ms startup interval with a preceding 183.5 ms CPU submission and 120.7 ms main GPU pass. The main pass reached 15.48 ms p95 during steady play, above the entire 13.5 ms GPU budget. Film-disabled and shadow-disabled cold runs also showed startup stalls above one second. Confidence is high in the measured stalls and low in a specific startup cause. Split initial shader, audio startup, geometry and driver costs before selecting a fix. The first timing record starts at the ride callback, so the worst interval is not a measurement of total page load.
2. **Late frames could trigger an immediate catch-up.** Of the 91 short fixed Alpine intervals, 58 followed an interval above 22 ms. The [frame limiter](../../../src/presentation.ts) now rejects a callback sooner than 48% of the target interval while preserving the previous deadline tolerance. At 60 FPS this excludes the immediate 6.94 ms callback. The next draw still consumes elapsed simulation time. All 209 sub-10 ms intervals across the four baseline sessions disappeared in the four repeat sessions. Confidence is high in this specific fix. Longer Alpine stalls and slower p99 in adaptive Alpine rule out a broad performance claim.
3. **Simulation could continue behind a missing scene.** Withhold replies after a world rebuild. The [old loop](delay-before.json) travelled 1.63 m over 16 hidden physics steps in the 100 ms case and 4.19 m over 32 steps in the 250 ms case. The [new loop](delay-after.json) made zero hidden steps in both. The first resumed draws advanced 0.20 m and 0.25 m. [World readiness](../../../src/world.ts) now requires current and previous cells plus a 48 m boundary margin. [The loop](../../../src/main.ts) requests missing cells and holds the last state before running physics. Confidence is high under injected delay. This is a protective fallback. A visible hold still occurs when the necessary terrain is absent.

### Isolated changes

[One-feature experiments](isolation/report.json) used 17 seconds per run and a four-second warm-up. Every variant used fixed resolution. Hardware load varied substantially between runs.

| Alpine variant | FPS | p95 interval, ms | p95 main GPU, ms |
| --- | --- | --- | --- |
| Reduced tracing | 44.46 | 41.8 | Unavailable by design |
| Full tracing | 45.24 | 41.8 | 21.02 |
| Lake update skipped | 49.82 | 41.7 | 21.80 |
| Film disabled | 53.92 | 34.7 | 16.69 |
| Foliage and grass hidden | 53.29 | 34.7 | 19.14 |
| Key light shadows disabled | 47.31 | 41.8 | 23.22 |
| New forward prefetch suppressed | 57.37 | 27.9 | 16.07 |

The tracing pair differs by 0.78 FPS, below the observed run-to-run spread. There is no reliable overhead estimate from one pair. Inspect the main scene, film and foliage in interleaved repeats. Suppressing the next prefetch changes one worker submission and does not prevent uploads of previously resident meshes. Its high rate cannot establish that streaming cost dominates. Fjord with mirrors skipped reached 60.00 FPS versus 59.92 with mirrors enabled. These comparisons do not justify removing any visual feature.

### Recorded off-road ride

The [keyboard tape](alpine-input.json) records throttle, turn, brake, rear brake, auto-ride and weather changes against simulation ticks. The [original](record/report.json) and [two replays](replay/report.json) match at all 26 one-second checkpoints for station, lateral position, speed, heading and gear. Each changed to second gear at tick 2297. The [replay test](../../../tests/replay.test.ts) also compares suspension and contact results under 30, 60, 90, 120, 144 Hz and irregular schedules under the same clear weather.

**Open handling defect.** The keyboard ride reached a lateral offset of −23.67 m at the fourth second and re-entered manually. Auto-ride engaged at tick 807 while the bike was still aimed across the road. At tick 1080 the bike was 8.78 m to the opposite side of the centerline on an 8.2 m wide road. Repeat on both shoulders. Limit takeover speed and account for heading and available braking distance before targeting the lane. Keep the manual off-road steering path unchanged. Track under M3.5.

## Simulation clock

Keyboard, touch and gamepad changes enter a [timestamped queue](../../../src/controls.ts). Each 120 Hz physics tick consumes only changes due by its end. The [presentation step](../../../src/presentation.ts) samples the two latest physics states once per frame. It takes the short arc through a heading change and keeps the wheels turning forward across an angle wrap. The bike, rider, camera, mirrors and effects use that shared pose. The [main loop](../../../src/main.ts) sends an accepted shift at its simulation time so the audio processor can distinguish it from continuous engine updates.

The [local results](unit-results.json) contain 45 passing tests across 12 suites. The [camera test](../../../tests/origin-camera.test.ts) compares a projected landmark with and without coordinate resets over 20 crossings in each of five views. The difference stayed below 0.5 pixel at 1920 × 1080. This checks the camera math. Rendered axle and horizon motion, shadows, and the experience of riding through these crossings still need visual review.

The Edge captures above predate the final input, interpolation, shift and terrain updates. Repeat the keyboard ride during a busy frame, check touch and gamepad response, listen for a single shift sound per accepted change, and check pause and tab recovery before signing off M1.

## Terrain staging

The [terrain scheduler](../../../src/world.ts) now requests full ground and scenery for the current section, the previous one, the next one and one more behind before generating grass meshes. This covers both directions of travel. Scenery contacts and the terrain transform become active in the same callback. One job can be in flight. Changing settings invalidates its response and the next request uses the latest route. The loader waits for nearby grass before revealing the first frame.

The [streaming tests](../../../tests/streaming.test.ts) moved the sampling point at 55 m/s across a loaded boundary in both directions at 120 Hz. With all new worker replies held for 100 or 250 ms, nearby terrain, grass and collision grids remained available. The tests also discarded old grass and ground replies after changing routes. These checks use Three.js scene objects without drawing or timing frames. A full reset still discards the loaded ring and can visibly pause the ride.

The [comparison](terrain-comparison.json) ran the production worker in a Node thread with transferred buffers. All 12 sections matched the archived generator by SHA-256 over geometry arrays, placement lists and grass ranges. The first Alpine section passed 949,896 bytes of grass roots alongside its ground. Its 7,220,532 bytes of grass mesh transferred separately when needed. Sending roots back to the worker adds a transfer for nearby sections. Single-run generation times are diagnostic only. Measure the net effect in the browser, including cold starts and grass appearing near the edge of the screen.

To repeat, run `npm.cmd run build`, then `node tools/compare-terrain.mjs .source/runs/2026-12-13T22-30-11-050Z-v25-controls-phKckz/src` on the machine holding the snapshot.

## Reproduction

1. Install the locked dependencies. Run `npm.cmd run benchmark` for the four default routes. Each invocation creates a unique folder in `.source/runs`. Set `AETHER_RUNS` to choose another parent. Normal game captures now use the same protection. Asset export tools continue to write their model sheets.
2. For the isolated changes, set `$env:SECONDS_PER_RUN='17'` and `$env:WARMUP='4'` in a fresh PowerShell session. Run `node tools/benchmark.mjs alpine-fixed-light alpine-fixed alpine-fixed-lake alpine-fixed-film alpine-fixed-foliage alpine-fixed-shadows alpine-fixed-prefetch fjord-fixed-mirrors fjord-fixed` after building the benchmark.
3. In a fresh session set `$env:SECONDS_PER_RUN='25'` and `$env:TAPE='docs/benchmarks/m0-01/alpine-input.json'`. Run `node tools/benchmark.mjs alpine-fixed alpine-adaptive`. For a fresh recording, use `$env:RECORD_INPUT='1'` and run only `alpine-fixed`. Input timing will differ across new recordings.
4. Run `npm.cmd run check:streaming` to inject the two worker delays. Run `npm.cmd run verify:phase` to recompute the archived statistics and compare controls, checkpoints and shift ticks. Each compressed JSON file contains all raw frames. Per-run JSON reports include the ten longest intervals, preceding CPU and GPU timings, upload and worker activity, origin and overlapping long tasks. GPU timings use asynchronous queries. Unavailable or disjoint results remain empty.
5. Run `npm.cmd test`, `npm.cmd run build` and `npm.cmd run test:production`. The production checks cover desktop and touch emulation, audio, remapping, resume, photo export and route switching. Physical phones and multi-hour endurance remain untested.

The retrieved 147 original preview files were verified against [the control inventory](controls.json). Their full local snapshot and source copies live in `.source/runs/2026-12-13T22-30-11-050Z-v25-controls-phKckz`. The durable benchmark data here stays outside the game bundle. Comparison screenshots are captured after measurement to avoid contaminating the trace.

**Next M1 work.** Keep a compatible ground and contact set available during full rebuilds. Retest delayed replies in both directions in Edge and repeat the fixed Alpine runs. Profile cold ride transitions and expensive passes with alternating runs. Verify on a known 60 Hz display before assessing the primary performance tier.
