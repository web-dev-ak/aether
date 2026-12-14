# Light and distance · M4.4

[Compare eight in-game views](compare.html) · [Original settings and poses](before/report.json) · [Updated settings and poses](after/report.json) · [Origin check](rebase-run.json) · [Frame times](timing.json)

## What changed

At the start of Alpine Pass, the evening sun was behind the chase camera. The forest read as a dark wall and distant rock retained almost the contrast of a nearby tree. In overcast weather the far side of the fjord became one solid silhouette.

The shared sun path now puts the evening light across the forward view on the two test routes. The sky and cloud shade use the same moving density field. Low mist settles between successive ridges, while high rock retains more contrast. Foliage transmits more light when backlit. The lake keeps the reflected air contribution and blends less extra haze at grazing angles. The film pass checks the sky depth before adding sun streaks. Mountain rock UVs now compensate the world shift along Z.

## Visual review

- **R2 and R8 lighting** · [Shore at sunset](compare.html#shore). The narrow strip of reflected light now lines up with the sun. Distant islands separate from the far slope. The shoreline still has a straight edge and needs the M5.5 shallow shelf.
- **R3 visibility** · [After rain](compare.html#wet) and [noon](compare.html#noon). The existing cockpit and mirrors remain clear. Repeated tire streaks and the uniform verge make the next M5.1 pass worthwhile.
- **R6 forest contrast** · [Bend](compare.html#bend). Longer shadows cross the lane and the distant trees soften. The repeated conifer silhouettes and sparse forest floor remain visible.
- **Weather controls** · [Overcast](compare.html#overcast) retains distant relief. [Night](compare.html#night) retains a visible headlight pool.

These are eight diagnostic views on two existing routes. None qualifies a final R1–R8 scene. The 1600 × 900 pairs use the same Atlas, seed, station, camera and weather settings with dynamic resolution disabled. Vegetation and cloud animation continue between frames. A paused comparison cannot establish motion quality.

## Verification

Run `npm run check:light` to render all eight views and exercise the floating origin. The test isolates the actual GPU mountain draw at a fixed eye point. Against the zero-origin image, 11–12 of 271,452 sampled terrain pixels differed by more than eight color levels at offsets of −256, +256 and +1,024 m. The mean largest channel change was below 0.003 on a 0–255 scale. This checks texture registration. The camera-relative valley shape remains a separate M4.1 task.

Run `npm run build:benchmark` then `node tools/benchmark.mjs alpine-fixed fjord-adaptive`. Each automated ride used Edge on AMD Radeon Graphics with live worklet audio, 24 seconds including five seconds of warmup. Both stayed at 1920 × 1080. These are short measurements of the changed build.

| Route | Mean FPS | Frame p95 | Frame p99 | Main GPU p95 | Frames over 33 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Alpine fixed | 60.0 | 20.9 ms | 21.0 ms | 14.91 ms | 0 / 1140 |
| Fjord adaptive | 60.0 | 20.9 ms | 20.9 ms | 13.60 ms | 0 / 1140 |

Both runs exceed the 18 ms p95 goal. Long rides, rapid weather changes and a physical display check remain open. The haze uses a height approximation and the sun streaks use screen depth. Check partial occlusion on a moving forest route before closing M4.4.

The changes are confined to the atmosphere, air, sky, range, lake and film modules. To isolate this pass, compare those files against the post-handling version and retain its portal fade and weather cover.
