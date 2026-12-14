# AETHER · M1.3 frame pacing

**14 December 2026 · The rendering and profiling work is complete. The M1 performance target remains open.** Two fresh launches of the updated Alpine ride had worst intervals of 34.5 and 41.7 ms in the first second. The same route in the original build took 138.8 and 118.1 ms. No final ride linked a shader during gameplay or dropped simulation time to the catch-up limit.

## Fixed 1080p results

Headless Edge 159.0.4402.55, AMD Radeon Graphics via ANGLE D3D11, High, 1920 × 1080 drawing buffer, scale 1, 60 FPS limit, live AudioWorklet and shadows. Each run covers 24 seconds. Steady results exclude intervals that start in the first five seconds. The first-second maximum is measured separately. Each set used a new browser process, with Alpine first, then rain and Fjord in new pages. The final Alpine repeat used another fresh process.

| Build and route | Steady FPS | p95 / p99 ms | Steady intervals over 33.4 ms | First second worst ms | Whole ride worst ms | Shader links during ride |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original Alpine | 54.1 | 34.7 / 34.9 | 61 | 138.8 | 138.8 | 6 |
| Original Alpine rerun | 58.3 | 21.0 / 34.7 | 20 | 118.1 | 118.1 | 6 |
| [Final Alpine](final/alpine-fixed.jpg) | 60.0 | 20.9 / 21.0 | 0 | 34.5 | 34.5 | 0 |
| Final Alpine repeat | 60.0 | 20.9 / 21.0 | 0 | 41.7 | 41.7 | 0 |
| Original rain rerun | 59.9 | 20.9 / 21.0 | 1 | 41.8 | 41.8 | 2 |
| [Final rain and tunnel](final/alpine-fixed-rain.jpg) | 60.0 | 20.9 / 21.0 | 0 | 20.9 | 21.1 | 0 |
| Original Fjord rerun | 60.0 | 20.9 / 21.0 | 0 | 34.7 | 34.7 | 7 |
| [Final Fjord cockpit](final/fjord-fixed.jpg) | 60.0 | 20.9 / 21.0 | 0 | 20.9 | 21.1 | 0 |

Timing covers submitted animation callbacks. The roughly 6.94 ms display slots on this machine give a mix of 13.9 and 20.9 ms intervals under the 60 cap. **The 18 ms p95 target is still unverified on a 60 Hz display.** Callback timing cannot establish physical presentation or input-to-photon latency. The captures show the three running views. All eight visual studies still need review against their references.

## Where the time went

| Route | CPU p95 ms | Main GPU pass p95 ms | Mean draws per frame | Mean buffer bytes per frame | Largest steady upload |
| --- | ---: | ---: | ---: | ---: | ---: |
| Alpine | 6.9 → 4.3 | 14.9 → 12.1 | 334 → 260 | 38,044 → 5,927 | 7.40 → 5.01 MB |
| Rain and tunnel | 5.4 → 4.9 | 13.3 → 11.7 | 326 → 254 | 64,793 → 10,767 | 7.46 → 5.04 MB |
| Fjord | 4.4 → 3.4 | 11.1 → 9.2 | 293 → 198 | 5,913 → 3,012 | 3.05 → 2.07 MB |

Each row compares the second original run with the final build. CPU measures submission inside the ride loop. GPU timers for the main pass include the scene and film resolve. Lake, mirrors and canopy have separate timers. Buffer counts cover WebGL buffer submissions, excluding textures and uniforms. Shader links count calls to WebGL linkProgram, without assuming a driver compilation duration.

- **Opening the ride.** Browser tracing showed delay in the input handler and first HUD rasterization. The loader prepares a silent, suspended audio context and renders an inert instrument layout while the terrain worker runs. A gesture still starts audio. Two views exercise the rider, rain, spray and nearby shadow casters. Separate depth materials keep the rider and scenery from repeatedly changing the shared shadow program. Time from navigation to the recording hook was 6.38 and 6.20 seconds originally, then 5.47 and 5.45 seconds. These figures include test setup and waiting for the initial terrain queue.
- **During the ride.** The mountain renderer packs the visible survey patches into a single instanced draw per view. Lake and main camera use independent frusta. The height field, fine grid spacing, material and resolution are retained. Chain transforms are baked for each of the eight original phases. A bounded shader offset moves the rain particles. Close firs upload only populated ranges. The minimap samples lateral road position directly.
- **Streaming.** A worker sends one allocation for blade positions, colors, UVs and indices. Position and triangle data stay exact. Atlas flags are signed bytes and linear colors use 16-bit channels across 0–4 with absolute error under 0.000031 in the tested biomes. Velocity, yaw rate and two successive view footprints select the longer end of the terrain ring. Three sections remain on either side. The queue stays at one request and rejects stale versions and tiles that have left the ring.

## First-use checks

The rain case stages terrain at station 1,670 m, enters with the usual start speed and switches from clear to heavy rain on physics tick 360. First visible rain, entering the tunnel at 1,864 m and returning to rain at 2,008 m each had a maximum interval of 21.0 ms within a quarter second on either side. The worst interval around any final gear change was 21.1 ms. Gear and worklet shift timestamps agree to the physics tick. Dry-route checkpoints match over the common simulation ticks. The rain test compares weather commands and events because wetness builds per rendered frame.

## Unresolved timing

An [intermediate build](slow-run/manifest.json) ran at 8.8 FPS on Alpine, 8.2 in rain and 11.0 on Fjord. Main GPU p95 reached 102–127 ms while CPU submission p95 was 6.4 ms. The cause remains unknown. Both the subsequent original-build rerun and the final build recovered. The slow traces are retained. Repeat a longer thermal and background-load test before promising sustained performance on other machines.

In the separate [streaming stress test](streaming.json), four 100 and 250 ms worker-delay cases passed with no mixed terrain, hidden movement or collisions. The first live width change had a 99.7 ms draw gap. Track settings changes separately from ordinary travel. Recheck that gap during the M1 camera and timing work. A relocation intentionally holds the last frame until the new collision surface is ready.

## Reproduce

Run `npm run verify:phase` to recompute the archived traces with the [M1.3 verifier](../../../tools/verify-hitches.mjs). The [original](original/manifest.json) and [second control](control/manifest.json) have identical bundle hashes. The [final](final/manifest.json) and [repeat](repeat/manifest.json) also match each other. Each manifest sits next to the compressed input, frame and event traces. Each trace's controls and initial state describe its scenario.

For a new run use `npm run build:benchmark`, then `node tools/benchmark.mjs alpine-fixed alpine-fixed-rain fjord-fixed`, then `node tools/benchmark.mjs alpine-fixed` in a fresh process. Each invocation creates a directory under `.source/runs`. The optional `--control` switch uses the local pre-change snapshot in `.source/m1-03-control` and its source snapshot in `.source/m1-03-control-src`. The archived evidence can be checked without these local directories.

Run `npm test` for the [56 tests](unit-results.json), `npm run check:streaming` for the delayed worker, and `npm run build` followed by `npm run test:production` for the [desktop and touch checks](production-check.json).
