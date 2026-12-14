# Alpine Pass · Pavement and rain

[Compare eight views](compare.html) · [Original captures](before/report.json) · [Updated captures and crossings](after/report.json) · [Frame timings](timing.json)

## What to look for

Start at [the shoulder](compare.html#edge). Follow the white paint from the rear tire into the curve. The asphalt now meets the stones at a shared edge. At [252 m](compare.html#seam), the tile join is four metres ahead. Look along both sides of the road for changes in height, paint phase or lighting.

Switch between [dry](compare.html#bend) and [after rain](compare.html#glare) at 360 m. Both have the same low sun and camera. The road should hold isolated reflections in dips while leaving rougher asphalt visible between them. The [cockpit](compare.html#noon) shows how the smaller marks fade with distance. The [winter view](compare.html#snow) checks that snow covers the repairs. The bright green winter tree crowns still need a separate vegetation pass.

All eight views use the Atlas 1250, Alpine seed 8347291, fixed 1600 × 900 and matching camera positions to the nearest centimetre. Draw counts match for every pair. The frames are paused to isolate the material change. Motion checks are separate.

## M5.1 pavement

- The terrain worker supplies a continuous road coordinate, a pair of worn wheel channels per lane and a drainage estimate. The line moves with curvature. These channels approximate accumulated traffic wear. The existing rear tire trail handles the player's recent slip.
- The material blends two orientations of asphalt aggregate. Polished paths, worn paint, sealed cracks and saw-cut repairs change color, roughness and normal response. Small features fade as the area covered by a pixel grows.
- Asphalt and gravel now share edge positions and stone coordinates. The gravel apron varies in width. The material breaks up the paint and stone boundary without changing the collision mesh.
- A reproducible 65,976-byte lossless mask covers 12 × 48 m in road coordinates. Curvature, a longer repair mask and local variation break up repeats. Individual crack patterns can still recur. The broad water field repeats every 192 m before slope and banking are applied.

## M5.6 local water · in progress

A 128 × 128 field of depressions supplies the shader and both tire contacts. Each axle samples the field at its own route position. Local water modulates grip around the weather estimate, changes the spray from that wheel and contributes to tire hiss. The cruise planner keeps the weather average. Shelter fades the water contribution over 12 m at both tunnel portals.

This is an approximation. The shader interpolates drainage across road triangles and adds small glints from aggregate and wear. The tire model samples the broad field and the grade near each axle. It does not react to individual cracks. Persistent water flow, long-lived tracks for both wheels, airborne spray inertia and deformation are still open.

## Live crossings

Each run started at 242 m and ended past 270 m with cruise enabled. The ride crossed the 256 m origin shift with road coverage and zero collisions in all six runs. The table reports speed at the first sampled frame after the shift. Water is a normalized response between 0 and 1.

| Target km/h | Dry km/h | After rain km/h | Wet front | Wet rear |
| ---: | ---: | ---: | ---: | ---: |
| 30 | 30.4 | 30.4 | 0.619 | 0.678 |
| 70 | 69.5 | 69.5 | 0.620 | 0.688 |
| 100 | 97.8 | 97.8 | 0.611 | 0.695 |

Both axle readings were zero on all three dry runs. The checks verify speed, surface state and continuity of coverage. They do not measure braking distance or establish rider feel.

## Frame pacing

Edge, AMD Radeon Graphics, 1920 × 1080 with live audio. Each automated ride measured 19 seconds after five seconds of warmup.

| Route | Mean FPS | Frame p95 | Frame p99 | Main GPU p95 | Frames over 33 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Alpine fixed | 60.0 | 20.9 ms | 20.9 ms | 14.03 ms | 0 / 1140 |
| Fjord adaptive | 60.0 | 20.9 ms | 21.0 ms | 15.15 ms | 0 / 1140 |
| [Fjord repeat](fjord-repeat.json) | 60.0 | 20.9 ms | 20.9 ms | 13.93 ms | 0 / 1140 |

The 18 ms p95 target remains open. The [lighting pass](../m4-light/README.md) measured a main GPU p95 of 14.91 ms on Alpine and 13.60 ms on Fjord. The two new Fjord measurements differed by 1.22 ms, so these short runs cannot isolate the shader cost. All runs used the same machine.

## Reproduce

1. Run `npm run assets:pavement` to rebuild the original data mask. Two consecutive generations produced identical SHA-256 hashes.
2. Run `npm test` and `npm run build`. The pavement tests cover edge coordinates, normals, sampling across negative and large stations, portal cover and independent axle response.
3. Run `npm run check:pavement` to build the benchmark and capture the eight views and six crossings in Edge. The script prints its output folder under `.source/runs`.
4. Run `node tools/benchmark.mjs alpine-fixed fjord-adaptive` for the timing comparison.
