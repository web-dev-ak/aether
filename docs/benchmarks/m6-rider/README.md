# Rider refit · M6.4

[Compare the original and updated rider](../m6-02/compare.html#rider) · [Skinned model](../../../public/assets/rider.glb) · [Phase tracker](../../../REALISM_PLAN.html#phase-tracker)

The viewer has six matched views on each of the Atlas, Vortex and Nomad. Each pair was captured in the game with the same bike, camera settings, time of day and riding inputs. Field runs below are separate live rides.

| Nordic Winter · R1 | Red Canyon · R5 |
| --- | --- |
| ![Winter ride on the Atlas with a pale helmet and raised collar](field/winter-detail.jpg) | ![Atlas with panniers and touring jacket on dirt](field/canyon-detail.jpg) |
| [Chase camera](field/winter-chase.jpg) | [Cockpit](field/canyon-rider.jpg) |

## What to inspect

- **R1 and R5** · The Atlas has a more upright reach, a light shell with a peak, a raised collar and grey touring gear. Check the [rear seams and lumbar panel](after/atlas-back.jpg), [visor and chin vents](after/atlas-helmet.jpg) and [hip position](after/atlas-reach.jpg).
- **R2, R4 and R6** · The sport fit has a dark shell, narrow accents matched to the motorcycle, shoulder caps, a side pocket, flex panels and knee sliders. Compare the [Vortex profile](after/vortex-reach.jpg), [leaned Spectre](poses/pose-spectre-46.jpg) and [stopped Vortex](poses/pose-vortex-0.jpg).
- **R3** · Check the [hands in rider view](after/vortex-cockpit.jpg) and [Nomad braking](after/nomad-brake.jpg). Two fingers on each hand follow the lever as the wrist turns. The other fingers and thumb follow the palm. The pads, seams and folds are attached to the skin.

## Model and animation

The [licensed source](../../../ASSETS.md#rider-and-equipment) contributes the fitted lower body, footwear and soles. [Sculta designs](../../../tools/design.mjs) supply the shell, peak, face shield, collar, forearm and knee guards. [Garment patterns](../../../tools/garments.mjs) shape and weight the jacket, gloves, trousers and boot shafts. [The rig](../../../tools/rig.mjs) binds all layers to 31 joints. [Runtime poses](../../../src/rider.ts) and [materials](../../../src/rider-materials.ts) supply the live controls, paint and fabric detail.

| Measurement | [Original](before/review.json) | [Updated](after/review.json) |
| --- | ---: | ---: |
| Joints | 23 | 31 |
| Triangles including optional parts | 53,775 | 73,232 |
| Mesh sections | 20 | 32 |
| Compressed GLB bytes | 1,479,652 | 1,336,144 |

The rider file is 9.7% smaller. The mesh has more triangles and sections, so the size reduction alone says little about rendering cost.

## Verification

- [Pose sweep](poses/sweep.json) covers 432 combinations across six motorcycles. It checks joint rotations, wrist and ankle targets. The detailed Atlas, Vortex and Nomad also exercise brake, clutch, throttle and release one at a time. The test compares joint motion. It cannot prove fingertip contact at every angle.
- In 270 moving poses, the lowest vertices of the trouser insert overlapped the saddle surface by 3.5–23.3 mm at the deepest sampled contact. This approximates compression. The saddle itself does not deform. The [foot checks](poses/poses.json) include the planted left foot at a stop.
- Both [field rides](field/field.json) passed. The [1080p timing runs](timing/report.json) on the Atlas averaged 60 FPS after warm-up. Chase and cockpit p95 frame intervals were both 20.9 ms, above the 18 ms target. Main GPU p95 was 13.99 ms and 12.51 ms respectively. Neither run exceeded 33 ms after warm-up. These are short local Edge runs on Alpine Pass.
- Still open are secondary cloth movement, hand and sleeve clearance at full lock, extreme tuck and seat intersections, and final visual approval against the references.

Run `node tools/rig.mjs` and `node tools/manifest.mjs` after editing garment patterns. Use `npm run models` for changes to the Sculta generator. Run `npm run check:rider` to capture new views and verify poses and field rides. Run `node tools/benchmark.mjs atlas-fixed atlasCockpit-fixed` on the resulting benchmark build to repeat the timing checks.
