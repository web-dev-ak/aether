# M1.4 · Camera continuity and world shifts

**14 December 2026 · AETHER Endless Rides**

The camera passed the 0.5 px continuity test in chase view. The long rides also exposed a separate problem. Every 256 m of road station, the forest shadow grid slid relative to the landscape, and both offscreen passes redrew together. The camera itself was already tracking the change of coordinates correctly in the original run.

[Open the plot at full size](motion.svg) · [Production check](checks/production-check.json) · [61 tests](unit-results.json) · [Phase tracker](../../../REALISM_PLAN.html#phase-tracker)

![Projected axle, tank and horizon paths over twenty consecutive world shifts, with the original and updated forest shadow offset](motion.svg)

## Reading the plot

The line follows an identical camera in one continuous coordinate system. The circles show the rendered scene's projected landmarks at the first frame in each new section. Positions are measured down from the top of the drawing buffer. A high horizon in the image has a smaller pixel value. The lines use every sixth frame for display. The numerical checks use both axes on **every submitted frame**.

The forest chart measures the largest of the two absolute offsets from the nearest shadow grid line. The unit is one shadow texture sample, or texel. A texel covers about 20.3 cm in the forest light's projection. The original peak of 0.488 texel corresponds to nearly 10 cm along one light-space axis. The updated projection stays within a millionth of a texel. This value describes the sampling grid in the forest shadow map.

The bottom strip shows the slowest frame in each 5 m bin on the final winding route. Gold circles mark each interval above 33.4 ms. Several fall so close together that the circles overlap. A spike here can cause a visible hitch even when the four projected paths match.

## Long rides

Each row comes from a fresh headless Edge process at High, 1920 × 1080, 60 FPS cap, fixed scale 1, real terrain worker and live engine worklet. A run starts near station zero and ends beyond station 5,132. Road station is the longitudinal world coordinate. A winding road covers more distance than the station difference.

| Ride and raw trace | Frames | Mean FPS | p95 / p99 ms | Worst ms | Over 33.4 ms | Worst crossing window ms | Joint redraws at shifts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original Alpine](original/ride.json.gz) | 11,129 | 59.99 | 20.9 / 21.0 | 41.7 | 1 | 21.0 | 20 / 20 |
| [Updated Alpine](curved/ride.json.gz) | 11,129 | 59.99 | 20.9 / 21.0 | 41.7 | 1 | 21.0 | 0 / 20 |
| [Updated straight](straight/ride.json.gz) | 6,833 | 59.90 | 20.9 / 21.0 | 41.7 | 3 | 21.3 | 0 / 20 |
| [Final Alpine](final/curved/ride.json.gz) | 11,087 | 59.76 | 20.9 / 21.0 | 62.5 | 12 | 21.0 | 0 / 20 |
| [Final straight](final/straight/ride.json.gz) | 6,837 | 59.94 | 20.9 / 20.9 | 55.5 | 3 | 21.0 | 0 / 20 |

In the final Alpine run the longest interval was 62.5 ms at 0.104 s, during the first metre. Eleven further gaps above 33.4 ms occurred from station 4,641 to 5,128, with no outstanding terrain request on those sampled frames. The log provides no evidence that a particular CPU, GPU or compositor task caused them. The final curved ride exceeds the M1 threshold of fewer than 0.1% of intervals above 33.4 ms. The final straight run peaked at 55.5 ms in the first four metres. Preserve both as stress cases for M1.5, alongside the faster first pair.

The worst crossing window includes the frame before the shift, the shift itself and the next frame. Whole-ride statistics include startup. Intervals come from the animation timestamps of submitted frames. Physical display timing and input latency require a separate test. The 60 FPS cap on this host typically produces alternating 13.9 and 20.9 ms intervals. **The 18 ms p95 goal remains open** pending a 60 Hz display test. The [earlier performance study](../m1-03/README.md#unresolved-timing) also records a much slower run.

- *Alpine* uses normal auto-ride, physics and suspension, with cruise set to 152 km/h. Speed varies in turns. Both updated runs use the same route and settings as the original.
- *Straight* prescribes a flat road, fixed lane, heading and longitudinal motion of 45 m/s on the 120 Hz clock. The normal wheel and suspension update still runs. Use this control to judge visual continuity only.
- The first updated pair predates the separate correction for manual cockpit pitch and the panel style change. The final pair and [side view](final/stability-v2.5-high.json) were captured after those edits. Both members of each pair have identical bundle hashes.

[Alpine chase](final/curved/finish.jpg) · [Straight control](final/straight/finish.jpg)

Both screenshots are taken after exporting the traces. The ride continues while the test collects data, so the on-screen FPS meter shows a recent sample and can include that work. In the Alpine shot, the nearly identical conifer silhouettes, sparse ground cover and smooth, rounded rocks still fall short of the supplied references. Revisit those in the landscape phases. All eight visual approvals stay open.

## What the measurements establish

| Maximum 2D difference in px | Front axle | Rear axle | Tank crown | Horizon |
| --- | ---: | ---: | ---: | ---: |
| Final Alpine | 2.28e-10 | 3.17e-10 | 2.41e-10 | 1.83e-11 |
| Final straight | 7.24e-11 | 1.49e-10 | 5.74e-11 | 5.74e-12 |

- The test keeps a separate previous simulation snapshot. It checks longitudinal position, lateral offset, fork, shock and clock against the interpolated render state. The camera control receives that same motion with the bike in absolute coordinates. The live camera and its aim are compared after subtracting the floating origin.
- The control recomposes the bike root and the local pivot chain. The live side projects the submitted world matrices of the axle pivots, a chassis point 1.01 m up and 0.182 m forward at the tank crown, and a horizontal sight line 1 km ahead. These are matrix projections. They cannot detect shader trails, monitor judder, mesh deformation or a camera error shared by both paths.
- All runs crossed all 20 consecutive boundaries with zero held draws, collisions or mixed interpolation samples. At most one terrain request was outstanding. The audio context clock and shift sequence remained monotonic, and the engine input matched the simulation RPM including idle and rev overrides. These checks cover control continuity. They cannot establish the quality of the output waveform.
- The final [legacy side-view test](final/stability-v2.5-high.json) tracked 390 samples with less than 0.001 px horizontal spread and a minimum eye height of 1.83 m in a 1920 × 911 viewport. It requires less than 2 px horizontal spread and a camera more than 1.2 m above the root. The [first check](checks/stability-v2.5-high.json) is retained for comparison.

## Changes in the game

1. [Camera](../../../src/machine.ts) · Integrate the changing target between presentation samples for heading, body movement, road preview and roll. Use the shortest heading arc and handle a held look command separately. The physics solver, suspension travel and rider contact points stay unchanged. The [camera tests](../../../tests/origin-camera.test.ts) compare a controlled turn at 30, 60, 144 and alternating frame rates through both a heading wrap and a world shift. The [look-input test](../../../tests/presentation.test.ts) checks sudden changes at 30 and 120 FPS.
2. [Forest shadows](../../../src/canopy.ts) · Keep a cached light view across a change of local coordinates and snap new renders to the same absolute grid. A change of terrain revision, lighting or coverage can still request a fresh pass.
3. [Water](../../../src/lake.ts) · Translate the cached reflection matrix when the local coordinates change and the physical eye stays nearby. Preserve refresh timing and outstanding visibility queries. Camera cuts and relocations still refresh. [Water test](../../../tests/reflection.test.ts) · [Shadow, tire mark and dust tests](../../../tests/origin-effects.test.ts)
4. [Comfort settings](../m1-02/README.md#camera-and-sound) · Reduced camera motion and Speed FOV boost remain independent in Settings → Riding. The production check confirms they survive a reload. The all-view synthetic test and the chase runs leave close chase, cockpit and elevated footage review to M1.6.

## First live terrain edit

The 1280 × 720 test opens Worlds during a ride, changes road width and immediately resumes while worker replies are held. Timing is the maximum gap **between completed draws after resuming**, measured with the browser clock. It excludes the time before the first resumed draw. The slowest interval in the instrumented control ended before the terrain swap. CPU submission for that frame took 4.4 ms.

| Test | First edit with 100 ms hold | Second edit with 250 ms hold |
| --- | ---: | ---: |
| [Original panel](edit-before/streaming.json) | 114.3 ms | 32.0 ms |
| [Instrumented original](edit-control/streaming.json) | 96.8 ms | 37.2 ms |
| [Blur disabled in test](edit-no-blur/streaming.json) | 42.3 ms | 33.4 ms |
| [Updated panel](edit-after/streaming.json) | 43.1 ms | 27.7 ms |
| [Updated repeat](edit-repeat/streaming.json) | 47.0 ms | 32.6 ms |

Removing the live backdrop blur reduced the measured gap in both fresh launches. This comparison cannot isolate every compositor or driver cost. The [updated panel](checks/worlds.jpg) uses a more opaque dark fill. A separate run captured that screenshot so the capture itself could not affect the timing comparison. All cases switched the terrain and its contacts together. Deliberate cold relocations held the bike with zero hidden ticks or distance until valid ground arrived.

## Repeat the checks

Run from the project root with Edge installed. Fresh captures go to unique folders under `.source/runs`. Existing evidence stays intact.

```sh
npm run check:crossings
node tools/stream-check.mjs --legacy-panel
node tools/stream-check.mjs
npm test
npm run build
npm run test:production
npm run verify:phase
```

The [ride recorder](../../../tools/crossings.mjs) and [archive verifier](../../../tools/verify-crossings.mjs) share [the numerical checks](../../../tools/crossing-report.mjs). Each ride folder contains a compressed per-frame trace, error log and source, asset and bundle hashes. The normal verifier checks the saved plot. To redraw it from those same traces, run `node tools/verify-crossings.mjs --write`. The special benchmark hooks stay out of the production build.
