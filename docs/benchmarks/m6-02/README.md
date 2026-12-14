# M6.2 · Vortex R1000 and Nomad 650

14 December 2026 · Reusable assemblies complete · M6.3 cockpit and surface work in progress

[Compare before and after from six angles](compare.html) · [Motion checks](../m1-06/README.md) · [Phase tracker](../../../REALISM_PLAN.html#phase-tracker)

The red sportbike from R2 guided the Vortex silhouette, exhaust and rear assembly. R3 guided the view over the top yoke, gauges and glass. The Nomad keeps its round instrument and exposed engine for the Fjord Road ride. The four other bikes retain their existing geometry.

| Bike | Before | Updated |
| --- | --- | --- |
| Vortex | ![Earlier Vortex](before/vortex-profile.jpg) | ![New Vortex](after/vortex-profile.jpg) |
| Rider view | ![Earlier cockpit](before/vortex-cockpit.jpg) | ![New cockpit](after/vortex-cockpit.jpg) |
| Nomad | ![Earlier Nomad](before/nomad-profile.jpg) | ![New Nomad](after/nomad-profile.jpg) |
| Handlebar view | ![Earlier bars](before/nomad-bars.jpg) | ![New bars](after/nomad-bars.jpg) |

## What changed in the game

- [x] Reshape tanks, saddles, tail transitions and the Vortex fairing. Add openings, fasteners, rimmed screen, lamp details, fork caps, switch housings, brake reservoir and recessed filler hardware.
- [x] Refine wheel profiles, tire grooves, disc and caliper details, case hardware, curved headers, exhaust bands, pedals and peg assemblies. Separate the throttle and both foot controls from their fixed mounts. Retain independent steering, suspension, axles, clutch, front brake and instanced chain.
- [x] Give the Vortex a wide display and the Nomad a round gauge driven by ride state. Give each onboard mirror its own mount and viewing direction. Update both halves on entry and alternate later captures in one atlas.
- [x] Bake local occlusion separately for each rigid group. Add clear coat, brushed metal, rubber wear and wet surface detail in Three.js. Add stitched cuffs and knuckle protection to the shared rider. Fix repeated pieces sharing transformed geometry during rig export.
- [x] Regenerate all six assemblies and the 15 Vortex parts. Test file hashes, decoded geometry, independent control pivots, dimensions, weights and material channels. Keep the Sculta sources and local previews in the project.

| Standalone bike | Original bytes | New bytes | New triangles | Editable source |
| --- | ---: | ---: | ---: | --- |
| [Vortex](../../../public/assets/vortex.glb) | 563,756 | 1,141,352 | 101,374 | [vortex.pipe](../../../models/vortex.pipe) |
| [Nomad](../../../public/assets/nomad.glb) | 546,128 | 1,113,660 | 98,474 | [nomad.pipe](../../../models/nomad.pipe) |

Triangle totals sum the indexed primitives in the compressed GLB once. The review script traverses the runtime model including attached objects, so its counts differ. The shared rider has 53,775 triangles and 23 joints. These two bikes add 1,145,128 bytes to the combined bike downloads. All six bikes still load at startup.

## In-engine inspection

The [capture script](../../../tools/bike-review.mjs) freezes a repeatable pose on Alpine Pass, 10 m from the start, with the same camera settings and no HUD. It sets 28 m/s, third gear, 6,410 rpm and 16:30. The 1600 × 900 browser uses a 2000 × 1125 drawing buffer. The chase picture uses a posed lean in photo mode. See the [actual moving camera](../m1-06/motion/R2-motion.jpg) for normal framing. Grip and peg solver residuals stayed below 5 mm for the rider captures. This checks joint targets only.

[Earlier measurements](before/review.json) · [Updated measurements](after/review.json) · [Vortex tail](after/vortex-tail.jpg) · [Nomad front](after/nomad-front.jpg)

Additional surface checks use 0.92 wetness in a paused cockpit and 17:45 for backlight. They have no matching baseline and are excluded from the split viewer.

| Wet surfaces | Backlight |
| --- | --- |
| [Vortex](after/vortex-rain.jpg) | [Vortex](after/vortex-sunset.jpg) |
| [Nomad](after/nomad-rain.jpg) | [Nomad](after/nomad-sunset.jpg) |

## Rider fit and moving controls

The [pose sweep](checks/sweep.json) covers 72 combinations of speed, steering and acceleration on each of six bikes. The 432 samples passed the 2 mm limit for grip and peg targets. The separate [sole measurements](checks/poses.json) include the Vortex foot on the ground at rest. In the detailed bike tests, throttle, front brake and rear brake each rotate their own part. A shift operates both the pedal and clutch. All five controls return to rest. The stored angle order is throttle, front brake lever, rear pedal, clutch and shift pedal.

The [stopped Vortex](checks/pose-vortex-0.jpg) and [riding Vortex](checks/pose-vortex-18.jpg) reveal stiff shoulders, a flat back to the gloves and limited boot detail. The [Nomad brake pose](checks/pose-nomad-26.jpg) needs a closer inspection of fingers and tank clearance. The [wet road view](checks/wet-pass.jpg) checks the bike silhouette against a bright reflection. These stills use the build with mirror warm-up.

Run `node tools/poses.mjs --preview` after `npm run build:benchmark` for fresh measurements. The [comparison viewer](compare.html) was also [checked on three screen sizes](checks/tracker.json).

## Frame pacing

Edge 159 on the AMD Radeon adapter through D3D11. Each run uses fixed 1920 × 1080, a 60 FPS limit, five seconds of startup and 19 seconds measured. Alpine uses the Vortex in chase. Fjord uses the Nomad in rider view with live mirrors.

| Route | Startup max before mirror warm-up | Startup max after | Steady FPS after | Steady p95 / p99 | Main GPU p95 after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Alpine | 69.5 ms | 41.7 ms | 59.99 | 20.9 / 21.0 ms | 13.12 ms |
| Fjord | 69.4 ms | 21.1 ms | 60.00 | 20.9 / 21.0 ms | 12.81 ms |

The first Fjord trace linked the live mirror program during the first riding frame. The loader now exercises both atlas halves and the glass material before returning to the parked composition. The follow-up recorded zero shader links during either ride. Both timings use the detailed bikes. Only startup changed between these builds. The comparison is a single pair, sensitive to browser cache, GPU load and display cadence. The 18 ms p95 goal and consistent cold starts remain open.

[First report](timing/report.json) · [Rerun](timing-warm/report.json) · [Alpine raw](timing-warm/alpine-fixed.json.gz) · [Fjord raw](timing-warm/fjord-fixed.json.gz) · [Unit tests](checks/unit-results.json) · [Production checks](checks/production-check.json)

## Next work for M6.3 and M6.4

- [ ] Inspect the cable routes through full steering lock and suspension travel. Give hoses flexible ends, add visible welds and refine the junctions between painted panels and the engine.
- [ ] Rework the glove silhouette, finger bends against the levers, shoulder deformation, knees and boot contact. Check each bike at maximum lean, braking and idle.
- [ ] Validate left and right mirror timing against a passing post. Both cameras currently omit the rider and bike, so shoulder and stem occlusion still need work. Check reduced quality separately.
- [ ] Add drainage, merging and drying to the pinned wet beads. Check the screen against the wet R3 bend and compare the whole bike in the R2 coastal light. Both reference approvals remain open.
- [ ] Profile startup again, then consider loading only the selected bike. Measure the other four bikes before extending the geometry pass.

## Reproduce

Run `npm run models` to rebuild from [the parametric designs](../../../tools/motorcycle.mjs) with Sculta. Run `npm test`, `npm run build` and `npm run test:production`. Run `npm run check:bikes` to capture new stills and motion data, then `node tools/benchmark.mjs alpine-fixed fjord-fixed` for the paired timing run. Fresh captures go into separate folders in `.source/runs`. The matched renders and motion checks here precede the loading-screen warm-up change. The second timing report includes it.
