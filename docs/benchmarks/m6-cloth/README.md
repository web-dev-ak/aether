# M6.4 · Clothing and full-lock fit

[Watch the Atlas on Alpine Pass](motion/rider.mp4) · [Compare 14 pairs of views](../m6-02/compare.html#cloth) · [Return to the tracker](../../../REALISM_PLAN.html#phase-tracker)

Start with **Vortex R1000 → Right lock**. Move the divider across the red tank. In the earlier pose, the wrist disappears into the bodywork. In the update, the inside elbow opens and the wrist bends as the grip swings back. The palm keeps its orientation on the grip. The left-lock comparison shows the same correction at the clutch. The lock pairs compare the fit immediately before and after the wrist change. The other pairs compare against the [previous rider build](../m6-rider/README.md).

## What moves

The [rider model](../../../public/assets/rider.glb) has 31 joints, 79,144 triangles and 35 sections including optional equipment. The jacket body, yoke, upper arms, cuffs, waist and Atlas hood use four sets of position and normal offsets. Pressure tightens the garment at speed, two phases move the folds, and a damped spring reacts to acceleration, roll and suspension movement. The collar stays pinned. Reduced motion keeps only pressure. This is a driven deformation model with no fabric collision solver.

The 9.22 s silent clip uses the live game simulation, auto-ride and a scripted inspection camera at 1280 × 720. The camera moves from the front wheel past the right arm to the back of the jacket. [553 render samples](motion/motion.json) record simulation time relative to the recording start, station in metres, speed in m/s and the four fabric weights. All four weights varied. The bike travelled about 163 m with zero reported collisions. The recording requests 30 FPS independently of the simulation. Frame pacing is measured separately.

| Inspection | Atlas 1250 | Vortex R1000 |
| --- | --- | --- |
| Wet surfaces | [Hood and jacket](review/atlas-rain-gear.jpg) · [Visor](review/atlas-rain-visor.jpg) | [Jacket](review/vortex-rain-gear.jpg) · [Visor](review/vortex-rain-visor.jpg) |
| Steering | [Clutch](review/atlas-full-left.jpg) · [Brake](review/atlas-full-right.jpg) | [Clutch](review/vortex-full-left.jpg) · [Brake](review/vortex-full-right.jpg) |
| Rider posture | [Cornering](review/atlas-turn.jpg) · [Reach](review/atlas-reach.jpg) | [Cornering](review/vortex-turn.jpg) · [Reach](review/vortex-reach.jpg) |

Wet stills force surface wetness for inspection under the same lighting. The [canyon](field/canyon-rider.jpg) and [winter](field/winter-rider.jpg) rides exercise the actual environment. [Both field runs](field/field.json) completed with zero reported collisions.

## Contact checks

The [fit test](../../../tests/rider-fit.test.ts) skins actual glove vertices against the lever paths reconstructed from the drawings. It checks five steering angles through ±0.47 rad, three low speeds, nine control combinations and all six bikes. Each of the 810 poses yields four minimum distances, one per index and middle finger. Negative values indicate overlap. Positive values indicate a gap.

| Bike | Closest overlap | Largest gap |
| --- | ---: | ---: |
| Atlas, Vortex, Nomad | 0.559 mm | 0.501 mm |
| Spectre, Phantom, Monarch | 0.386 mm | 0.365 mm |

The test allows 0.8 mm either way. At both Vortex locks the nearest inside cuff vertex stayed at least 206.58 mm from the centreline, beyond the 204 mm tank half-width. This covers the cuff fabric at the sampled poses. Other hardware, elbow, knee and seat contacts still need scrutiny between poses. The separate [432-pose browser sweep](checks/sweep.json) checks the existing rig and control limits. [77 tests passed](checks/unit-results.json), including pinned seams, cockpit visibility, paused time, reduced motion and spring settling at 30, 60 and 144 Hz.

## Frame pacing

Local headless Edge on AMD Radeon Graphics, Alpine Pass, 1920 × 1080 fixed resolution with a 60 FPS cap. Each run lasted 24 seconds including 5 seconds of warm-up. Frame intervals and main GPU times below are in milliseconds.

| Run | View | Mean FPS | Frame p95 | Frame p99 | Main GPU p95 | Frames over 33 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Previous rider](../m6-rider/timing/report.json) | Chase | 60.0 | 20.9 | 21.0 | 13.99 | 0 |
| Previous rider | Cockpit | 60.0 | 20.9 | 20.9 | 12.51 | 0 |
| [Updated](timing/report.json) | Chase | 59.3 | 20.9 | 27.7 | 15.83 | 5 |
| Updated | Cockpit | 59.9 | 21.0 | 21.1 | 15.22 | 2 |
| [Repeat](repeat/report.json) | Chase | 60.0 | 20.9 | 21.1 | 13.95 | 0 |
| Repeat | Cockpit | 59.8 | 20.9 | 21.0 | 13.97 | 1 |

The repeat still had a 48.5 ms cockpit frame. Both runs missed the 18 ms p95 goal. These short measurements cannot isolate the cost of the clothing. Profile the cockpit with separate toggles for mirrors and fabric before increasing visual complexity.

## Reproduce

- Run `node tools/rig.mjs` and `node tools/manifest.mjs` after editing garment geometry.
- Run `npm test` and `npm run build`. Set `RIDER_FIT_REPORT=1` in the environment for per-bike distances.
- Run `npm run check:cloth` for 20 stills, the pose sweep, two field rides and a new movie. Each tool writes its own folder under `.source/runs`.
- Run `npm run benchmark -- atlas-fixed atlasCockpit-fixed` twice without recording.
