# Atlas cockpit • Alpine Pass terrain streaming

At the first 256 m crossing, the old renderer submitted **4,892,352 bytes of grass for a section with zero triangles in its draw range**. This happened in both fixed and adaptive quality. Three.js had already uploaded the geometry by the time it checked the range. Section 2 starts at 512 m. Its grass should only become eligible near 407 m at this quality.

The worker now splits the same deterministic rows into 16 m strips, with local indices and one shared transferable allocation per section. The scene hides strips with no selected triangles before WebGL traversal. Draw ranges trim the edges. The first section 2 upload arrived near 408 m in both new runs. The placement pattern, viewing radius, collision grid and road are unchanged.

## Matched 24-second rides

Headless Edge, AMD Radeon Graphics via ANGLE D3D11, 1920 × 1080 viewport, Atlas 1250 cockpit, auto-ride with mirrors and live audio. All shared one-second physics samples matched for each pair. The screen captures are end views taken after the timed run. [Before](before/atlasCockpit-fixed.jpg) · [After](after/atlasCockpit-fixed.jpg)

| WebGL buffer submissions in bytes | Fixed before | Fixed after | Adaptive before | Adaptive after |
| --- | ---: | ---: | ---: | ---: |
| First frame with 256 m origin | 5,012,364 | 120,012 | 5,012,364 | 120,012 |
| Tracked empty ranges, entire ride | 4,892,352 | 0 | 4,892,352 | 0 |
| Largest grass upload in one frame | 4,892,352 | 283,298 | 4,892,352 | 283,298 |
| Largest total upload in one frame | 5,012,364 | 818,772 | 5,012,364 | 872,148 |

The first crossing fell **97.6%**. The largest remaining uploads were terrain surfaces. The cost of independent strips was about 9–10 extra draw calls per frame. The trace counts bytes passed to WebGL buffer functions, excluding textures. It cannot measure driver transfer time directly.

| After five seconds of warm-up | Mean FPS | p95 ms | p99 ms | Max ms | Frames over 33.4 ms | Mean draws |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fixed before | 59.2 | 20.9 | 27.8 | 41.7 | 5 | 296 |
| Fixed after | 60.0 | 20.9 | 21.0 | 21.2 | 0 | 305 |
| Adaptive before | 59.5 | 20.9 | 21.2 | 34.7 | 2 | 295 |
| Adaptive after | 60.0 | 20.9 | 21.0 | 21.0 | 0 | 305 |
| Adaptive after, 60 seconds | 59.8 | 20.9 | 21.0 | 34.8 | 3 | 316 |

The **18 ms p95 goal remains open**. The [earlier 298.5 ms pause](../m6-mirrors/README.md) did not recur in this baseline. These runs demonstrate a repeatable reduction in buffer submissions. A single pair per mode cannot establish the cause of that pause or guarantee smoother timing under different GPU loads.

## Longer ride and delayed replies

The [60-second ride](extended/report.json) reached 1,354 m of route progress. Every frame submitted, with no collisions or empty-range uploads. The three intervals above 33.4 ms occurred near 1,199, 1,239 and 1,337 m. No buffer submissions were recorded on those three frames. Check the preceding main-view and offscreen GPU work when investigating these intervals. [End view](extended/atlasCockpit-adaptive.jpg)

| Origin in metres | 256 | 512 | 768 | 1,024 | 1,280 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Crossing bytes | 120,012 | 126,384 | 114,072 | 99,464 | 152,076 |
| Interval in ms | 13.8 | 14.0 | 14.0 | 20.8 | 13.9 |

With [100 and 250 ms worker delays](delays/streaming.json), live width changes kept the old road and contacts together until activation. No mixed settings or collisions were recorded. Relocation held physics while loading, with zero hidden movement. The largest draw gap in these separate stress tests was 50.4 ms during a width change.

## Repeat the checks

- `npm test` compares positions, colors, UVs and rebased triangle indices with the original generator, including empty snow. Streaming tests cross seams in both directions and verify each visible index range and disposal on eviction.
- `node tools/verify-stream-uploads.mjs` rechecks the archived captures. This also runs in `npm run verify:phase`. It gates byte counts and replay correctness. Frame timing is reported separately.
- For a new pair, run `npm run build:benchmark` and then `node tools/benchmark.mjs atlasCockpit-fixed atlasCockpit-adaptive`. Pass the output directory to `node tools/verify-stream-uploads.mjs docs/benchmarks/m6-stream/before <new-directory>`. Optionally append the output directory of a 60-second adaptive run made with `SECONDS_PER_RUN=60`. Use `npm run check:streaming` for the delay checks.

[Baseline report](before/report.json) · [Updated report](after/report.json) · Compressed frame traces for [fixed before](before/atlasCockpit-fixed.json.gz), [fixed after](after/atlasCockpit-fixed.json.gz), [adaptive before](before/atlasCockpit-adaptive.json.gz), [adaptive after](after/atlasCockpit-adaptive.json.gz) and [extended](extended/atlasCockpit-adaptive.json.gz).

