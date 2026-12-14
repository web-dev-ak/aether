# M1.6 · Camera framing and motion through the bend

14 December 2026 · Vortex R1000 · Alpine Pass · 1920 × 1080

**The close camera cut off the rear tire.** With reduced motion enabled and speed FOV set to zero, the projected contact point fell below the frame in all 818 samples. With the usual motion settings, it stayed inside for 626 of 814 samples. At the default distance multiplier, the camera now sits 2.94 m back and aims at 0.69 m above the road. The rear contact marker stayed inside the frame in all 1,635 close-view samples after the change.

[Old framing with effects off](before/R2-off.jpg) · [New framing with effects off](motion/R2-off.jpg) · [First pass measurements](before/summary.json)

![Close chase exiting the bend](motion/R2-motion.jpg)

## Six passes

Each pass followed the same Auto route from the start through the 256 m origin shift. The comparison camera stays in absolute coordinates. R2, R3 and R8 identify the framing being tested. The environment in these captures is the existing Alpine road. Each image is the canvas just after 268 m, without the HTML interface.

| View | Effects | Frames | Height at crossing | Interval at crossing | Longest interval | Trace |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| [R2 close](motion/R2-motion.jpg) | On | 817 | 1.44 m | 20.8 ms | 34.6 ms | [Data](motion/R2-motion.json.gz) |
| [R2 close](motion/R2-off.jpg) | Off | 818 | 1.43 m | 14.0 ms | 21.1 ms | [Data](motion/R2-off.json.gz) |
| [R3 rider](motion/R3-motion.jpg) | On | 818 | 1.25 m | 13.9 ms | 21.0 ms | [Data](motion/R3-motion.json.gz) |
| [R3 rider](motion/R3-off.jpg) | Off | 818 | 1.25 m | 13.9 ms | 21.1 ms | [Data](motion/R3-off.json.gz) |
| [R8 elevated](motion/R8-motion.jpg) | On | 818 | 6.62 m | 13.9 ms | 21.8 ms | [Data](motion/R8-motion.json.gz) |
| [R8 elevated](motion/R8-off.jpg) | Off | 818 | 6.62 m | 13.9 ms | 21.7 ms | [Data](motion/R8-off.json.gz) |

The largest difference across all available projections was below 0.001 display pixel. The R2 interval of 34.6 ms occurred 56 ms after launch, at 0.21 m. No crossing lost a submitted frame or recorded a collision. The rider view kept the display center in frame in all 1,636 samples. The cinematic test starts the orbit early so the camera passes the crossing near the top of its sweep.

## How to interpret the evidence

- The [observer](../../../tools/observe-ride.mjs) reads the actual axle and instrument transforms, a chassis point near the tank, a level forward direction and an estimated contact point 314 mm below the axle along road up. The last marker tests framing only. Physical tire force and contact require separate measurements.
- The rear axle is behind the rider camera. The estimated front contact is below the screen there. The observer keeps coordinates outside the viewport, records clipped points as null and compares the instrument center in this view.
- Motion on uses the normal camera settings, 10 degrees of speed FOV and blur 0.37. Motion off uses reduced motion, zero speed FOV and zero blur. The tests compare a camera to its own absolute control, so the different fields of view can produce different compositions.
- [Film](../../../src/film.ts) reprojects nearby scenery using the last camera and the origin offset. Each side of the kernel extends at most four pixels. Depth discontinuities suppress samples and tagged vehicle surfaces exclude the bike and rider from the scenery blur. Cuts, long intervals and teleports invalidate the history.
- The first attempt left a visibly sharp area of pavement around the bike. The updated mask follows the opaque meshes. In the paired frames the foreground pavement softens with motion, the white line and left rail remain continuous, and the gauge stays legible. This test has no per-object wheel velocity, no temporal pixel comparison of every post and no physical 60 Hz display result.

Run `npm run check:bikes` for fresh captures. To check this archive, run `node tools/verify-bike-motion.mjs`. [Results](motion/summary.json) · [Build inventory](motion/manifest.json) · [Browser errors](motion/errors.json) · [Bike comparison](../m6-02/compare.html) · [Frame pacing](../m6-02/README.md)

M1.6 is complete. The M1 pacing target, startup hitches, long-ride checks and scene approvals remain open.
