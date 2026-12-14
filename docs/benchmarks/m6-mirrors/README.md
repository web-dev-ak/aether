# M6.3 · Cockpit mirrors

[Atlas cockpit](after/atlas.jpg) · [Tracker](../../../REALISM_PLAN.html#phase-tracker) · [Review script](../../../tools/mirror-review.mjs)

![Atlas cockpit with live rear views](after/atlas.jpg)

## What the rider sees

The shoulder armour and sleeve on the inside edge of each mirror follow the actual skeleton. Turning the Atlas bars brings the near elbow across much of the glass. The opposite side opens up. The mirror layer includes the stem and housing materials and excludes the live glass to prevent feedback. The views use fixed angles relative to the mounts. Moving the rider’s head independently still needs an optical check.

The strips below show both 256 × 144 render targets in buffer order, before the glass flips each image. The same display transform is applied to both sets. The test uses a paused pose on Alpine Pass with a fixed time of day.

| Pose | Previous | Updated |
| --- | --- | --- |
| [Atlas](after/atlas.jpg) | ![Before](before/atlas.png) | ![After](after/atlas.png) |
| [Atlas at left lock](after/atlas-left.jpg) | ![Before](before/atlas-left.png) | ![After](after/atlas-left.png) |
| [Atlas at right lock](after/atlas-right.jpg) | ![Before](before/atlas-right.png) | ![After](after/atlas-right.png) |
| [Vortex](after/vortex.jpg) | ![Before](before/vortex.png) | ![After](after/vortex.png) |
| [Nomad](after/nomad.jpg) | ![Before](before/nomad.png) | ![After](after/nomad.png) |
| [Spectre](after/spectre.jpg) | ![Before](before/spectre.png) | ![After](after/spectre.png) |
| [Phantom](after/phantom.jpg) | ![Before](before/phantom.png) | ![After](after/phantom.png) |
| [Monarch](after/monarch.jpg) | ![Before](before/monarch.png) | ![After](after/monarch.png) |

Across the two straight Atlas views the renderer submitted [1,380,500 triangles before](before/review.json) and [497,896 after](after/review.json), a 63.9% reduction. The road and nearby verges retain full detail. The hills use fewer terrain rows and a coarser mountain grid. Tree cards replace close branches in the rear views. Small stones, studs and grass blades remain in the main camera only. Geometry savings do not translate directly to a frame rate gain.

## Timing and scene checks

Two test posts stand beside the road while the Atlas advances 0.4 m per 60 Hz tick. The test reads the updated half of the texture on each capture and checks the horizontal centre of the visible post against the camera projection. [Ten observations on each side](after/posts.json) had a maximum error of 0.46 px on the left and 0.32 px on the right. This checks the render targets on a controlled clock. Display latency and the final curved glass are outside this measurement. The markers only exist in the test.

The game alternates one mirror at a time after the first pair. A running deadline prevents small delays from accumulating. With full effects each side targets 15 updates per second. The first fixed run averaged 68.5 ms between updates on each side. Lowering effects under pressure can extend that interval to 160 ms. The main view still draws between reflection updates.

## 1080p cockpit replay

Headless Edge, AMD Radeon Graphics, Atlas, High, 60 FPS cap, clear weather, live worklet, 24 seconds including 5 seconds of warm-up. The controls are identical across runs. The cloth comparison freezes fabric weights and keeps the rider geometry and shaders. The mirror comparison disables the live captures. Adaptive mode starts at 1920 × 1080.

| Variant | First FPS | Repeat FPS | Frame p95 in ms, first / repeat | Frames over 33.4 ms, first / repeat |
| --- | ---: | ---: | ---: | ---: |
| Fixed | 57.9 | 46.8 | 20.9 / 27.9 | 7 / 39 |
| Fixed, mirrors off | 60.0 | 46.5 | 20.9 / 34.6 | 0 / 47 |
| Fixed, cloth frozen | 60.0 | 40.0 | 20.9 / 34.7 | 0 / 54 |
| Adaptive | 59.6 | 57.2 | 20.9 / 21.0 | 3 / 10 |

[First timing report](timing/report.json) · [First mirror intervals](timing/cadence.json) · [Repeat](repeat/report.json) · [Repeat mirror intervals](repeat/cadence.json) · [Earlier high-load run](baseline/report.json)

The first adaptive run stayed at 1080p. The repeat reached 1440 × 810 and recovered to 1632 × 918. Neither met the 18 ms p95 goal. Main-view GPU p95 rose from 15.52 to 21.11 ms between fixed runs. Active mirror GPU p95 rose from 1.66 to 3.47 ms. In the earlier pre-change session the main-view GPU p95 reached 126.60 ms with mirrors off. GPU load varied too much to attribute all stalls to one feature.

**Follow-up.** In the first fixed run, the longest steady interval was 298.5 ms at 15.72 s, after two terrain builds and canopy, water and mirror draws around the first origin change. The [streaming replay](../m6-stream/README.md) isolated and reduced a grass upload. The longer stall did not recur in the matched baseline, so its cause remains open.

## Reproduce

- Run `npm run check:mirrors` with Edge available. The stills and marker checks run separately from the timed replays. New runs go to `.source/runs/`.
- Run `npm test` for mesh topology, deadline, layer and visibility checks. The full suite passed 82 tests. `npm run build` and `npm run verify:phase` passed.
- The repeat includes compressed per-frame traces for [fixed](repeat/atlasCockpit-fixed.json.gz), [mirrors off](repeat/atlasCockpit-fixed-mirrors.json.gz), [cloth frozen](repeat/atlasCockpit-fixed-cloth.json.gz) and [adaptive](repeat/atlasCockpit-adaptive.json.gz).
