# Wet roads, guardrails and wheel motion

[Compare eight views](compare.html) · [Baseline](before/report.json) · [Revised](after/report.json) · [Ride timing](timing.json)

## Results · 15 December 2026

Alpine Pass, Atlas 1250, seed 8347291, 1600 × 900, quality 2, fixed resolution. Drag the divider or use **Inspect detail** for a close view. The JPEGs illustrate the comparison. Measurements use pixels from the render buffer before JPEG compression.

| View | Before RMS | After RMS | Decrease |
| --- | ---: | ---: | ---: |
| [Puddle at 360 m](compare.html#wet) | 0.447 | 0.378 | 15.4% |
| [Glare at 212 m](compare.html#glare) | 1.367 | 0.996 | 27.1% |
| [Paint at 252 m](compare.html#paint) | 0.699 | 0.553 | 20.8% |
| [Guardrail at 94 m](compare.html#rail) | 6.555 | 6.212 | 5.2% |
| [Posts at 125 m](compare.html#posts) | 6.955 | 6.843 | 1.6% |
| [Front at 100 km/h](compare.html#front) | 26.768 | 14.288 | 46.6% |
| [Rear only at 76 km/h](compare.html#rear) | 22.026 | 12.838 | 41.7% |
| [Parked](compare.html#parked) | 0 | 0 | Unchanged |

### Reading the measurements

For the first five rows we freeze the scene and shift the projection horizontally by ¼, ½, ¾ and 1 pixel. We measure root mean square (RMS) brightness error against linear interpolation of the original frame. The road samples cover the lower centre. The rail samples include the surrounding scenery. The reports record the crop and contrast. The small improvement around the posts still leaves visible shimmer.

For the last three rows we hold the bike and camera still, rotating the wheels through 13 positions a sixtieth of a second apart. We measure RMS change between consecutive frames in the green channel of a 400 × 400 crop. This includes real motion. A lower value means smaller changes between frames, and cannot establish perceptual quality on its own. Compare the stationary brake hardware, spoke gaps and tire edges at full size. Check the rear-only case for independent rotation during burnouts.

### What changed

Wet highlights now follow the road slope and use a refined screen-space intersection. Reflections still depend on visible scenery and fall back to the environment when the reflected object leaves the frame. Thin rail highlights are filtered separately. Each wheel uses its own speed, hub and steering axis for a bounded rotational blur. The effect leaves fixed bike parts sharp and respects the motion blur slider and reduced motion. Some banding remains in close views of fast spokes.

### Reproduction

1. Run `npm run check:surfaces` to build and capture the revised views and reports under `.source/runs`. The test also rides each of the six bikes from 94 m to 117 m in rain, checking loaded terrain, collisions and the two wheel speed inputs.
2. Run `node tools/benchmark.mjs atlas-fixed atlas-adaptive-rain` on the benchmark build for timing. Both 1080p runs averaged 60 FPS in headless Edge on AMD Radeon Graphics. Each recorded 1,140 measured intervals, p95 of 20.9 ms and none over 33 ms. The target remains 18 ms.
3. Run `npm run check:tracker` to verify the comparison controls and images at desktop, tablet and mobile sizes.

Keep the baseline captures unchanged for future checks. A comparison against a temporal resolve and a longer ride under varied lighting remain open.
