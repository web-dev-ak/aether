# Atlas 1250 • Braided lines, frame and lever fit

[Updated Atlas GLB](../../../public/assets/atlas.glb) · [Sculta drawing](../../../models/atlas.pipe) · [Cockpit](after/bars.jpg) · [Left lock](after/left.jpg) · [Right lock](after/right.jpg)

## In-game inspection

| Before | After |
| --- | --- |
| ![Rigid polygonal hoses](before/lines.jpg) | ![Braided control line and crimp collars](after/lines.jpg) |
| ![Open horizontal tube below the saddle](before/frame.jpg) | ![Connected seat stay with welds at three joints](after/frame.jpg) |
| ![Fork extended with old slider hose](before/rebound.jpg) | ![New brake line at full rebound](after/rebound.jpg) |
| ![Fork compressed with old slider hose](before/dive.jpg) | ![Slack taken up in the bend below the guide](after/dive.jpg) |

The [inspection tool](../../../tools/line-review.mjs) uses the running game with close cameras attached to the chassis. These views expose parts that the rider, controls and camera distance would normally hide. The bars view uses the riding camera. The [original](before/review.json) and [updated](after/review.json) records include asset hashes. The updated record also checks the selected steering and fork shapes at both extremes.

The Sculta drawing includes ferrules, crimps, unions, boots, wire retainers and guides. The [seat stays](../../../tools/atlas.mjs) meet the rails along six weld beads shaped from the intersections of the cylinders. Reducing redundant tube rings and simplifying small chamfers and fasteners kept the exported assembly at **109,950 triangles** and **1,475,184 bytes**, inside the 110,000 triangle and 2 MiB limits.

The [exporter](../../../tools/atlas-lines.mjs) adds the flexible portions to the GLB under the steering pivot, with a repeating woven normal map and eight shape targets in one primitive. The brake and clutch lines return to frame-mounted sockets. The lower pair runs from the moving calipers to fixed fork guides. At full compression the lines bow outward to take up slack. The first inspection exposed a folded lower line and a brace protruding through the side cover. Both were rerouted before these captures.

## Checks

- [Decoded hose geometry](../../../tests/hydraulics.test.ts) covers four lines at 121 combinations through ±0.47 rad of steering and −43 to +78 mm of fork travel. The maximum end offset was 0.068 mm rounded up. The largest centerline length error was 0.191% rounded up. The bend check catches a folded segment. These are animated shapes with no runtime hose collision solver.
- [Rider fit](../../../tests/rider-fit.test.ts) covers 135 static poses plus 241 successive samples of a four-second steering sweep per bike. The sweep varies brake, throttle and clutch independently of steering. Across six bikes that gives 2,256 poses and 9,024 minimum distances from skinned index and middle finger vertices to lever tubes reconstructed from the drawings. Negative numbers mean overlap. This check covers the lever contact region. Elbow, shoulder, knee and surrounding bodywork clearance still need inspection.

| Bikes | Closest overlap | Largest gap | Allowed in either direction |
| --- | ---: | ---: | ---: |
| Atlas, Vortex, Nomad | 0.56 mm | 0.51 mm | 0.8 mm |
| Spectre, Phantom, Monarch | 0.39 mm | 0.63 mm | 0.8 mm |

## Playback

Two [24-second Alpine Pass cockpit runs](timing/report.json) in headless Edge at 1920 × 1080 on AMD Radeon Graphics used the same auto-ride input as the [terrain checks](../m6-stream/README.md). Both [fixed](timing/atlasCockpit-fixed.json.gz) and [adaptive](timing/atlasCockpit-adaptive.json.gz) averaged 60.0 fps after a five-second warm-up, with 20.9 ms p95 and 21.0 ms p99. Mean draw calls rose from 305 to 309 across render passes. The 256 m crossing still submitted 120,012 bytes. **The 18 ms p95 goal remains open.**

## Reproduce

1. Run `node tools/design.mjs`, `node tools/export.mjs atlas` and `node tools/manifest.mjs` to rebuild the model, previews and digest. The Sculta previews show the rigid parts. The GLB and game include the deforming lines.
2. Run `npm run check:lines` for model, hose and rider checks followed by seven fresh browser views. Set `RIDER_FIT_REPORT=1` in the environment for numeric contact results.
3. Run `node tools/benchmark.mjs atlasCockpit-fixed atlasCockpit-adaptive` after the benchmark build. Check a new run using `node tools/verify-stream-uploads.mjs docs/benchmarks/m6-stream/before <capture-directory>`.

