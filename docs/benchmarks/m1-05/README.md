# M1.5 · Adaptive resolution

**14 December 2026 · AETHER Endless Rides**

At the default 60 FPS cap, the adaptive run stayed at 1920 × 1080 for the entire recorded ride. At a 120 FPS cap, it averaged 115.5 FPS during steady play and kept the internal image at or above 1440 × 810. Both runs used the same 1080p HUD. Frame pacing still needs a physical 60 Hz check.

[Full chart](scale.svg) · [Measurements](results.json) · [Tracker](../../../REALISM_PLAN.html#phase-tracker) · [Display settings](checks/display.jpg)

![Fixed and adaptive frame rates at all seven limits, with scale histories for the 60, 90 and 120 FPS tests](scale.svg)

## What players can control

In **Settings → Display**, turn on **Adaptive resolution** and use **Minimum scale**. The default is 75%. Each five-point step changes the lower bound on width and height. At 100% the adaptive base stays locked. Turn adaptation off to use fixed resolution. The FPS meter remains in the chosen corner. Diagnostics shows internal pixel dimensions, the adaptive percentage, the selected floor and the reason for the most recent change.

The percentage applies to the chosen base resolution. The existing adaptive budget limits the base to 2,097,152 pixels, including device pixel ratio. At a base of 1920 × 1080 the default floor is 1440 × 810, or 56.25% of the pixels. The supported 50–100% range lets players choose a lower minimum on slower devices. Fixed mode and photo exports use their own size settings.

## Results

Each row links to a compressed per-frame trace. The first five seconds are excluded from steady averages, p95 and p99. Peak and minimum scale cover the whole ride, including startup. The column marked ≥80% weights time by the duration for which each buffer was on screen. All timing comes from submitted browser animation frames. The runs used headless Edge 159.0.4402.55, AMD Radeon Graphics via ANGLE D3D11, High, shadows, audio worklet and device pixel ratio 1.

| Cap | Mode and trace | Mean FPS | p95 / p99 ms | Peak ms | Minimum scale | Time ≥80% | Resizes |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 30 | [fixed](final/alpine-fixed-30.json.gz) | 30.00 | 34.8 / 34.9 | 35.0 | 100.0% | 100.0% | 0 |
| 30 | [adaptive](final/alpine-adaptive-30.json.gz) | 30.00 | 34.8 / 34.8 | 37.3 | 100.0% | 100.0% | 0 |
| 45 | [fixed](final/alpine-fixed-45.json.gz) | 45.00 | 27.8 / 27.9 | 28.2 | 100.0% | 100.0% | 0 |
| 45 | [adaptive](final/alpine-adaptive-45.json.gz) | 45.00 | 27.8 / 27.9 | 62.4 | 100.0% | 100.0% | 0 |
| 60 | [fixed](final/alpine-fixed-60.json.gz) | 60.00 | 20.9 / 21.0 | 41.5 | 100.0% | 100.0% | 0 |
| 60 | [adaptive](final/alpine-adaptive-60.json.gz) | 60.00 | 20.9 / 20.9 | 21.0 | 100.0% | 100.0% | 0 |
| 75 | [fixed](final/alpine-fixed-75.json.gz) | 74.85 | 14.0 / 20.8 | 27.8 | 100.0% | 100.0% | 0 |
| 75 | [adaptive](final/alpine-adaptive-75.json.gz) | 74.00 | 20.8 / 27.7 | 27.8 | 100.0% | 100.0% | 0 |
| 90 | [fixed](final/alpine-fixed-90.json.gz) | 73.65 | 20.9 / 27.7 | 27.9 | 100.0% | 100.0% | 0 |
| 90 | [adaptive](final/alpine-adaptive-90.json.gz) | 86.71 | 14.1 / 20.9 | 48.6 | 80.0% | 100.0% | 3 |
| 105 | [fixed](final/alpine-fixed-105.json.gz) | 71.50 | 20.8 / 27.7 | 27.9 | 100.0% | 100.0% | 0 |
| 105 | [adaptive](final/alpine-adaptive-105.json.gz) | 100.65 | 14.0 / 20.8 | 34.8 | 75.0% | 61.3% | 4 |
| 120 | [fixed](final/alpine-fixed-120.json.gz) | 80.15 | 20.8 / 27.8 | 34.7 | 100.0% | 100.0% | 0 |
| 120 | [adaptive](final/alpine-adaptive-120.json.gz) | 115.46 | 13.9 / 14.2 | 41.6 | 75.0% | 61.4% | 5 |

## What changed

- [Adaptive controller](../../../src/adaptive.ts) · Estimate the browser callback rate before frame limiting. Use the smaller of that rate and the player's cap for the quality decision. An overloaded ride cannot train the estimate down. The game still limits rendering at the selected rate.
- Measure one-second windows, or as little as 500 ms under heavy load. Discard the single longest interval only when deciding whether to resize. The HUD, traces and simulation retain the actual time. Moderate deficits must persist for two windows. Heavy deficits can cut scale earlier.
- Restore five percentage points after at least five healthy seconds. If performance immediately falls back, double the next wait up to 30 seconds. The final 120 FPS run shows a failed rise around 16 seconds and a ten-second wait recorded on the following decision. Pauses, tab hiding and missing terrain clear the active window.
- [Rendering](../../../src/main.ts) · Resize only before a valid draw. Reduced effects start below 80% and release at 85%. This tier also simplifies foliage, shadow detail and film effects. The rider's direct shadow remains live. The [static forest](../../../src/canopy.ts) can reuse its map for 48 m instead of 36 m in reduced mode. Sun changes and fresh terrain still invalidate the cache. [Water](../../../src/lake.ts) checks visibility in both tiers. Visible low-detail water is eligible for a refresh after 90 ms, hidden water after 220 ms. A busy frame can defer this by 22 ms. Camera cuts override the interval.
- Each decision stores raw and trimmed rates, frame cap, effective target, floor, scale before and after, reason and recovery delay. The controller keeps at most 32 windows. The benchmark stores every decision and each frame's buffer size. The production site has no benchmark global.

## Evidence and limits

At 60 FPS, the final adaptive run had no resizes and met the 95% time-above-80% target. The p95 interval was 20.9 ms, above the 18 ms goal. This host typically supplies 6.94 ms slots. A 60 FPS limit mixes two-slot and three-slot intervals. A physical 60 Hz panel, mobile hardware, long sessions and input-to-display latency remain unverified. The [previous longer run](../m1-04/README.md#long-rides) also had a cluster of slow frames near its end.

The longest gap in the final set was 62.4 ms, 4.055 seconds into the 45 FPS adaptive ride. The previous frame recorded 4.2 ms of CPU submission and 9.3 ms for the main GPU pass. There was no scale change or recorded long task. Its cause remains unknown. At 75 FPS, both modes stayed at full resolution, and fixed mode had better p95 timing. The faster high-cap results trade film and foliage detail for speed at the lowest scale. Visual approvals still require direct comparison with the references.

The first 120 FPS adaptive measurement on the old build reached 116.06 FPS and shrank to 1206 × 678. The new minimum of 1440 × 810 kept about 43% more pixels in the smallest frame. The old and new sessions experienced different GPU load. Fixed mode also varied across sessions, so compare paired runs within a session when judging speed. Each capture lasted 18 seconds. The original series used [M1.4](before/manifest.json). The [trial](trial/manifest.json) and [complete series](final/manifest.json) share one benchmark bundle.

<details>
<summary>Original controls and three additional adaptive runs</summary>

**Original series**

| Cap | Mode and trace | Mean FPS | p95 / p99 ms | Peak ms | Minimum scale | Time ≥80% | Resizes |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | [fixed](before/alpine-fixed-60.json.gz) | 54.13 | 27.8 / 34.8 | 55.6 | 100.0% | 100.0% | 0 |
| 60 | [adaptive](before/alpine-adaptive-60.json.gz) | 59.15 | 20.9 / 27.8 | 41.8 | 79.6% | 92.1% | 4 |
| 90 | [adaptive](before/alpine-adaptive-90.json.gz) | 88.62 | 14.0 / 20.8 | 41.6 | 67.9% | 0.0% | 6 |
| 120 | [fixed](before/alpine-fixed-120.json.gz) | 53.13 | 27.7 / 27.8 | 41.7 | 100.0% | 100.0% | 0 |
| 120 | [adaptive](before/alpine-adaptive-120.json.gz) | 116.06 | 13.9 / 14.0 | 41.7 | 62.9% | 0.0% | 4 |

**Updated trial**

| Cap | Mode and trace | Mean FPS | p95 / p99 ms | Peak ms | Minimum scale | Time ≥80% | Resizes |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | [adaptive](trial/alpine-adaptive-60.json.gz) | 59.83 | 20.9 / 21.0 | 34.9 | 100.0% | 100.0% | 0 |
| 90 | [adaptive](trial/alpine-adaptive-90.json.gz) | 87.36 | 14.0 / 20.9 | 28.6 | 80.0% | 100.0% | 4 |
| 120 | [adaptive](trial/alpine-adaptive-120.json.gz) | 115.20 | 13.9 / 20.8 | 41.8 | 75.0% | 15.5% | 2 |

</details>

The [recorded inputs](../m0-01/alpine-input.json) include launch, going off the road, steering back, braking and returning to auto-ride. Position, lateral offset, speed, heading and gear agreed at every one-second checkpoint from 0 through 17 seconds across all 22 captures. The bike moved more than 20 m from the road center and came back. No capture reported a collision, held draw or engine worklet error. Every new-build trace checks CSS bounds at the first draw and each resize.

[Controller tests](../../../tests/adaptive.test.ts) cover isolated stalls, sustained load, repeated recovery, pause, display-rate limits and the high-DPI cap. [Production checks](checks/production-check.json) use desktop and [emulated touch layouts](checks/touch-display.jpg), including display controls, photo export, sound and resuming a ride. [Test report](checks/unit-results.json)

## Repeat

```sh
npm run check:adaptive
npm test
npm run build
npm run test:production
npm run verify:phase
```

The browser tests require Edge. New measurements go to separate folders under `.source/runs`. The [archive checker](../../../tools/verify-adaptive.mjs) uses the same [frame checks](../../../tools/adaptive-report.mjs) as a new run. It recomputes all rows from the traces, checks the input tape and compares the generated chart with the saved copy. To regenerate the chart and summary from the archived inputs, run `node tools/verify-adaptive.mjs --write`.
