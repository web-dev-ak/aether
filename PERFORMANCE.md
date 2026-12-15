# Performance and validation

## M5.3 · Agumbe Ghat · 16 December 2026

[Western Ghats timings and matched views](docs/benchmarks/m5-ghats/README.md#checks) cover the new survey terrain, damp rock shading and extra broadleaf crowns. Two fixed 1080p runs averaged 59.3 and 60.0 FPS after warmup. Five intervals exceeded 33.4 ms in the first run and zero in the second. Both runs lasted 24 seconds including five seconds of warmup. Check the added geometry on a longer wet ride before increasing tree density.

## M5.4 · Sustained frame pacing · 16 December 2026

[Benchmark method](docs/benchmarks/m5-bridge/README.md#sustained-riding) · [First pair](docs/benchmarks/m5-bridge/sustained.json) · [Reversed route order](docs/benchmarks/m5-bridge/repeat.json)

Headless Edge on AMD Radeon Graphics, fixed 1920 × 1080 at a 60 FPS cap. Each 60 s replay includes the bridge, tunnel and following bend. Timing excludes the first five seconds. These are intervals between submitted game frames, measured at animation callback start. All runs crossed six origin changes without a missing draw or collision. Every shared one-second physics checkpoint matched.

| Route and run | FPS | p99 ms | Max ms | Over 33.4 ms | Main GPU p95 ms | Water capture GPU p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pacific Coast baseline | 59.0 | 27.8 | 55.1 | 25 | 16.79 | 2.53 |
| Pacific Coast updated | 60.0 | 21.0 | 21.2 | 0 | 12.25 | 1.72 |
| Pacific Coast repeat | 59.8 | 21.0 | 90.3 | 3 | 14.71 | 1.61 |
| Himalayan Ridge baseline | 57.4 | 34.7 | 49.0 | 36 | 17.06 | 2.68 |
| Himalayan Ridge updated | 60.0 | 21.0 | 21.2 | 0 | 13.88 | 2.07 |
| Himalayan Ridge repeat | 59.9 | 21.0 | 27.9 | 0 | 15.07 | 1.77 |

Median geometry per frame with a water capture fell from 1.65 M to 1.50 M triangles on the coast and from 2.13 M to 1.80 M on the ridge. The renderer draws mountain patches near to far and skips inland height lookups on fully coastal terrain. Only the reflected mountain grid loses detail. CPU submission time varied between runs, so these timings cannot isolate how much each change contributed.

The earlier coastal cluster around 2,150–2,200 m did not recur. The repeat recorded pauses at 1,650, 1,823 and 1,839 m. The 90.3 ms pause at 1,823 m followed a 7.5 ms CPU frame with 10.1 ms main GPU time, no terrain build and no buffer upload. No browser long task was recorded there. The cause is unresolved. Check browser scheduling and GPU traces around the tunnel approach during subsequent performance reviews.

## M5.4 · Arch crossings · 16 December 2026

[Timing report](docs/benchmarks/m5-bridge/timing.json) · [Matched views and ride checks](docs/benchmarks/m5-bridge/README.md)

Run `node tools/benchmark.mjs coast-fixed-bridge spiti-fixed-bridge`. Headless Edge on AMD Radeon Graphics, fixed 1920 × 1080, cruise setting 132 km/h. Each 24 s ride starts at 930 m and includes the approach, crossing and exit. Interval statistics exclude 5 s of warmup. Each run logged 447 samples on the deck.

| Region | FPS | p95 ms | p99 ms | Max ms | Frames over 33 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pacific Coast | 59.9 | 20.9 | 21.0 | 48.6 | 1 / 1,138 |
| Himalayan Ridge | 59.7 | 20.9 | 27.8 | 28.2 | 0 / 1,134 |

Both rides cleared the deck without collisions or missing samples. The coast report recorded 16.9 ms of clamped time and one 48.6 ms interval. An [earlier run before the shoulder correction](docs/benchmarks/m5-bridge/timing-before-clearance.json) recorded five intervals over 33 ms on Himalayan Ridge and none on Pacific Coast. Profile both routes over longer rides to isolate the spikes.

## M5.2 · Cliff geometry · 15 December 2026

The [two-region review](docs/benchmarks/m5-crags/README.md) reports the geometry and draw call changes across 16 views. In [two 24-second rides](docs/benchmarks/m5-crags/timing.json) in headless Edge on AMD Radeon graphics, both regions held fixed 1920 × 1080 resolution. After five seconds of warmup, Pacific Coast averaged 59.9 FPS with a 20.9 ms p95 interval, one interval over 33 ms and a 34.7 ms maximum. Himalayan Ridge averaged 56.8 FPS with a 27.7 ms p95, 11 intervals over 33 ms and a 34.9 ms maximum. The earlier long pauses did not recur in this sample. Their cause remains open.

## M4.1 and M5.2 · Himalayan Ridge · 15 December 2026

The [Spiti study](docs/benchmarks/m5-spiti/README.md) uses a tighter range of heights for culling when the entire mountain range uses the Spiti survey. In eight matched views this saved 0–24,576 submitted triangles per view compared with the first Spiti renderer. The vertex shader also bypasses three unrelated height samples per vertex. During blends the full bounds remain in use.

Each run used headless Edge on AMD Radeon graphics with a 1920 × 1080 target, a 132 km/h cruise setting and five seconds of warmup in 24 seconds. Values below exclude warmup.

| Run | Average FPS | p95 frame interval | Longest frame | Frames over 33 ms | Lowest resolution |
| --- | ---: | ---: | ---: | ---: | --- |
| [Initial fixed](docs/benchmarks/m5-spiti/timing.json) | 58.4 | 20.9 ms | 41.7 ms | 8 | 1920 × 1080 |
| [Initial adaptive](docs/benchmarks/m5-spiti/timing.json) | 59.1 | 20.9 ms | 34.8 ms | 6 | 1920 × 1080 |
| [Revised fixed](docs/benchmarks/m5-spiti/optimized.json) | 59.6 | 20.9 ms | 131.9 ms | 1 | 1920 × 1080 |
| [Revised adaptive](docs/benchmarks/m5-spiti/optimized.json) | 58.1 | 20.9 ms | 34.9 ms | 9 | 1536 × 864 |
| [Repeat fixed](docs/benchmarks/m5-spiti/repeat.json) | 56.3 | 27.7 ms | 69.5 ms | 14 | 1920 × 1080 |
| [Repeat adaptive](docs/benchmarks/m5-spiti/repeat.json) | 58.0 | 20.9 ms | 138.9 ms | 12 | 1440 × 810 |

Frame pacing remains open. The 131.9 ms interval had no terrain build or buffer upload on the preceding frame. Repeating both modes without concurrent project checks still produced a long pause. The measurements establish a reduction in submitted geometry but do not establish a consistent speedup. Profile browser scheduling and GPU time alongside water reflections before raising detail further.

## M4.1 and M5.2 · Pacific Coast · 15 December 2026

The [Big Sur study](docs/benchmarks/m5-coast/README.md) includes eight camera pairs and a moving check. Skipping the submerged eastern half of the distant grid saved between 81,920 and 311,296 submitted triangles per view compared with the first version of the coastal renderer. Journey keeps both sides during blends.

In [two 24-second runs](docs/benchmarks/m5-coast/timing.json) on AMD Radeon graphics in headless Edge, both modes held 1920 × 1080. After five seconds of warmup, fixed resolution averaged 60.0 FPS and adaptive averaged 59.9 FPS. Both had a 20.9 ms p95 interval. The fixed run peaked at 21.1 ms. The adaptive run had a single 55.3 ms interval at 21.52 s, with no recorded terrain build or buffer upload on the preceding frame. A [repeat with the same adaptive settings](docs/benchmarks/m5-coast/adaptive-repeat.json) averaged 60.0 FPS with a 21.1 ms maximum. The isolated spike remains unexplained.

## M4.1 and M5.2 · Colorado River terrain · 15 December 2026

The [Red Canyon study](docs/benchmarks/m5-canyon/README.md) includes eight matched views and a moving check. The first guardrail streamed into view at the 256 m origin change. A trace identified a new instanced guardrail shader at 256.4 m. The loader now draws the guardrail materials once and also prepares the sandstone shader for Endless Journey.

On AMD Radeon integrated graphics in headless Edge, the [fixed 1080p run before warmup](docs/benchmarks/m5-canyon/before-warmup.json) had a 69.5 ms maximum frame interval. The [repeat runs](docs/benchmarks/m5-canyon/timing.json) averaged 60 FPS in both fixed and adaptive modes. Both stayed at 1920 × 1080 with p95 20.9 ms, p99 21.0 ms and maximum 21.1 ms. These are 24-second runs with five seconds excluded. They cover the first origin change. Long rides and other devices remain open.

## M5.2 and M5.3 · Roadside vegetation · 15 December 2026

[Eight camera pairs](docs/benchmarks/m5-verge/README.md) added 1–5 draw calls per view. The [Journey and forest benchmarks](docs/benchmarks/m5-verge/timing.json) held 60 FPS at 1080p with a 20.9 ms p95 and no intervals over 33 ms, matching the previous foliage runs on those measures. Main GPU p95 was 13.00 ms and 12.94 ms respectively. Frame pacing still exceeds the 18 ms p95 goal. [Compare the roadside views](docs/benchmarks/m5-verge/compare.html).

## M4.6 · Reflections, rails and wheel motion · 15 December 2026

[Eight controlled views](docs/benchmarks/m4-motion/README.md) show 15–27% lower brightness error in wet-road crops and 2–5% lower error in rail crops under projection shifts. Frame-to-frame change in spinning wheel crops fell 42–47%. The stationary control remained stable. All six bikes passed the wet-road ride check. [Compare the captures](docs/benchmarks/m4-motion/compare.html).

[Fixed and adaptive Atlas rides](docs/benchmarks/m4-motion/timing.json) each averaged 60 FPS at 1080p with p95 intervals of 20.9 ms and no intervals over 33 ms. Main GPU p95 was 14.30 ms fixed and 12.76 ms adaptive. The 18 ms frame interval target remains open.

## M4.6 and M5.3 · Forest detail in motion · 15 December 2026

[Eight subpixel tests](docs/benchmarks/m5-foliage/README.md) recorded a combined RMS brightness error of 4.95, down from 6.60. The [fixed Journey and adaptive forest runs](docs/benchmarks/m5-foliage/timing.json) each averaged 60 FPS at 1080p with a 20.9 ms p95 and zero intervals above 33 ms. The 18 ms p95 target remains open. [Compare the foliage](docs/benchmarks/m5-foliage/compare.html).

## M5.3 · Endless Journey and forest density · 15 December 2026

At 1920 × 1080, the mixed route averaged 60.0 FPS and Old Growth Forest averaged 59.5 FPS. Adaptive scaling remained at full resolution in the final forest run. Both recorded a 20.9 ms frame p95, above the 18 ms goal. A long stall in the initial forest run did not recur after tree thinning and shader warm-up. One repeat cannot establish the cause. [Measurements and reproduction steps](docs/benchmarks/m5-landscapes/README.md) · [Compare 12 scenes](docs/benchmarks/m5-landscapes/compare.html)

## M4.3 and M4.5 · Light calibration and contact shadows · 15 December 2026

The [eight game views and three calibration scenes](docs/benchmarks/m4-shadows/compare.html) show the revised lighting. Removing the flat motorcycle shadow planes saved three draws in each game view. Both 1080p rides averaged 60 FPS with a 20.9 ms frame p95, above the 18 ms goal. No measured interval exceeded 33 ms. [Shadow stability tests](docs/benchmarks/m4-shadows/README.md) · [Frame timings](docs/benchmarks/m4-shadows/timing.json)

## M5.1 and M5.6 · Pavement and rain · 15 December 2026

All [six dry and wet crossings](docs/benchmarks/m5-pavement/README.md) passed at the 256 m shift. The eight [matched views](docs/benchmarks/m5-pavement/compare.html) kept their draw counts. Both 1080p rides averaged 60 FPS and measured 20.9 ms p95 with no frames above 33 ms after warmup. Main GPU p95 was 14.03 ms for Alpine and 15.15 ms for Fjord. A [repeat of Fjord](docs/benchmarks/m5-pavement/fjord-repeat.json) measured 13.93 ms on the main GPU with the same 20.9 ms frame interval at p95. The 18 ms target is open. [Timing data](docs/benchmarks/m5-pavement/timing.json)

## M4.4 · Light and distance · 15 December 2026

The [Alpine and Fjord lighting checks](docs/benchmarks/m4-light/README.md) each averaged 60 FPS at 1920 × 1080. Both measured 20.9 ms at the 95th percentile against the 18 ms goal. Neither recorded a frame over 33 ms in the 19 seconds measured after warmup. These short runs leave endurance and hardware coverage open. [Compare eight scenes](docs/benchmarks/m4-light/compare.html) · [Timing data](docs/benchmarks/m4-light/timing.json)

## M1.6 and M6.2 · Camera framing and detailed bikes · 14 December 2026

The [six motion runs](docs/benchmarks/m1-06/README.md) compare the submission camera to an absolute control through the 256 m shift. The revised close view kept the estimated rear tire contact in frame for all 1,635 samples. The [Vortex and Nomad report](docs/benchmarks/m6-02/README.md#frame-pacing) includes the model cost and the startup comparison. Both 1080p rides held about 60 FPS after warm-up. The 20.9 ms p95 misses the 18 ms target. The loading screen now primes the mirror shader. Alpine still reached 41.7 ms at startup.

The [Atlas 1250 comparison](docs/benchmarks/m6-atlas/README.md#frame-pacing) covers chase and cockpit at 1080p. Both averaged 60 FPS after warm-up with the same 20.9 ms p95 interval as before. Main GPU p95 increased by 1.19 ms in chase and 0.85 ms in the cockpit.

Run `npm run check:bikes` to regenerate the paired angles and motion traces, then `node tools/benchmark.mjs alpine-fixed fjord-fixed` to time the two routes. Run `npm run verify:phase` to check the archived evidence.

## M1.5 · Adaptive resolution · 14 December 2026

The [frame-cap comparison](docs/benchmarks/m1-05/scale.svg) covers paired fixed and adaptive 1080p rides at all seven frame limits. In the 60 FPS adaptive run, scale stayed at 100% and the steady p95 interval was 20.9 ms. At the 120 FPS cap the game averaged 115.46 FPS after warm-up and reached the new 75% floor. Reduced effects can simplify foliage, shadows and post-processing. See [the full report](docs/benchmarks/m1-05/README.md) for all limits, timing spikes and the open 60 Hz check.

Run `npm run check:adaptive` to replay the recorded inputs. Use Settings → Display → Minimum scale to set the lower bound relative to the adaptive base. Earlier reports describe the previous 48% emergency floor.

## M1.4 · Camera and shadow continuity · 14 December 2026

The [motion plot](docs/benchmarks/m1-04/motion.svg) compares a continuous world with the submitted scene over 20 consecutive changes of origin. The front axle, rear axle, tank and horizon aligned within 0.001 px on the straight and winding 1080p runs. The forest shadow map now keeps a fixed sampling grid. The first terrain edit took 43.1 and 47.0 ms at the longest draw interval after the panel change, down from 114.3 and 96.8 ms.

Run `npm run check:crossings` for two fresh rides and the side-view test. The [report and raw traces](docs/benchmarks/m1-04/README.md) separate projection error, frame timing and the live terrain edit. The final Alpine ride included a 62.5 ms launch interval and a cluster of late frames near the end. M1 pacing remains open.

## M1 terrain continuity and camera controls · 14 December 2026

The [terrain handoff and timing report](docs/benchmarks/m1-02/README.md) covers two rounds of delay injection, nine ride traces and the production checks. A live settings edit now keeps the previous road available until the replacement is ready. A cold relocation still holds the simulation. Fixed 1080p frame pacing remains below the target on Alpine.

## M0 baseline and first M1 fixes · 14 December 2026

See the [timing study, raw reports and reproduction steps](docs/benchmarks/m0-01/README.md). In four 24-second benchmark repeats, the limiter removed the sub-10 ms intervals found in the controls. Fixed Alpine p95 stayed at 27.8 ms. The first safety fallback prevented hidden movement while the image was held. The [phase tracker](PROGRESS.md) lists outstanding work.

## v2.5 landscape checks · 14 December 2026

The [Alpine Pass run](previews/soak-alpine-v2.5.json) used a fresh headless Edge profile, a 1920 × 1080 viewport, High quality, adaptive rendering, auto-ride and the audio worklet. Rain started at 20 seconds and began clearing at 35 seconds. The requestAnimationFrame probe counted rendered intervals, including startup, and collected 5-second windows.

| Measurement | Result |
|---|---|
| Render rate | 2,686 intervals over 45.106 seconds, 59.55 FPS |
| Render sizes at sampling times | 1152 × 648 at five seconds, rising to 1843 × 1036 at 45 seconds |
| 95th-percentile frame time per window | 20.9 to 27.8 ms |
| Longest interval | 92.5 ms in the first five seconds, 41.7 ms in subsequent windows |
| Distance and streaming | 1.02 km, three changes of local origin, at most nine resident sections |
| Browser errors and collisions | 0 |

In the [separate side-view test](previews/stability-v2.5-high.json) a fixed side camera followed the vehicle over a 256-unit origin change on flat, straight pavement. Across 391 samples the projected horizontal position varied by less than 0.001 pixel. The test uses a 1920 × 911 viewport and reduced detail. The rendered size increased from 1152 × 546 to 1228 × 583. Movement through tight bends, rider view and off-road movement have different camera behaviour.

A separate trial during high GPU contention fell to 10–14 FPS. System counters showed a 3D engine near 91% usage even with the test browser closed. In the [repeat with the final adaptive settings](previews/soak-load-v2.5.json), a 20-second run averaged 59.21 FPS. The graphics load from other applications was uncontrolled. These observations do not isolate the benefit of any one optimization. The 19.6-second vehicle recording was made at 1280 × 768 before the final adaptive changes.

[Production checks](previews/production-check.json) exercise keyboard input, controls, auto-ride, resize, the audio worklet, a 2560 × 1440 photo and touch emulation. [Off-road checks](previews/offroad.json) cover saving and resuming in a meadow, manual re-entry, and recovery on both desktop and touch. The landscape preview suite asserts that the previous panoramas make no network requests and checks the WebGL error state on each view. This includes a cold start on Low with shadows off.

Run `npm run test:highlands`, `node tools/stability.mjs --high` and `node tools/soak.mjs 45 --stability` with the development server on port 5180. Run `npm run build` before `npm run test:production`. Results are specific to this machine and browser. Physical phones and multi-hour sessions have not been measured.

## Earlier measurements

Measured on 13 December 2026. The test browser was headless Microsoft Edge using ANGLE, Direct3D 11 and AMD Radeon(TM) Graphics. Timings describe this machine and these samples. They do not guarantee the same frame rate on another GPU.

## v2.2 ride checks

Each run used a fresh Edge profile, High graphics, a 1920 × 1080 viewport, adaptive rendering and a 60 FPS target. Auto-ride was set to 132 km/h. The road and available grip determine the actual speed. Rain started at 20 seconds and began clearing at 35 seconds. Both runs used the audio worklet and had zero reported browser errors or edge collisions.

| Measurement | [Fjord Road · rider](previews/soak-fjord.json) | [Alpine Pass · chase](previews/soak-alpine.json) |
| --- | ---: | ---: |
| Time | 55 s | 45 s |
| Distance | 1.15 km | 1.02 km |
| Frames | 3,305 | 2,697 |
| Average FPS | 59.98 | 59.81 |
| Lowest five-second average | 59.74 | 58.33 |
| Worst five-second p95 interval | 20.9 ms | 20.9 ms |
| Longest interval in first five seconds | 34.7 ms | 111.1 ms |
| Longest interval thereafter | 21.7 ms | 21.1 ms |
| Lowest sampled drawing resolution | 1716 × 965 | 1649 × 927 |
| Last sampled drawing resolution | 1920 × 1080 | 1920 × 1080 |
| Sampled triangles per main render | 351,639–381,954 | 528,671–586,912 |
| Sampled draw calls | 176–200 | 254–287 |
| Largest sampled audio magnitude | 0.680 | 0.627 |

Both runs had an initial hitch. Both reached the full viewport size by the 20-second checkpoint. Results are based on animation callbacks with a new rendered game frame. They cannot measure the physical display or establish that this build will run at 60 FPS during unrelated heavy GPU use. Earlier tests below showed large variation between sessions. There was no simultaneous controlled comparison of versions.

Repeat with `node tools/soak.mjs 55 --fjord` and `node tools/soak.mjs 45 --stability` against port 5180. The [separate camera and sound check](previews/roadcheck.json) verifies the worklet path and projects the new landscape in several directions. The production check creates the worklet on both desktop and mobile emulation, exercises input, checks a 2× PNG, and verifies that no game request goes to a remote host.

`npm test` passed 22 tests. The new tests cover block-size independence of the engine output, load response, finite levels at 44.1 and 48 kHz, frame-rate consistency of the rider look filter and the gap between the lake and tunnel terrain. The downloadable WAV is a controlled engine audition. Peak absolute sample magnitude in this render was 0.747. The WebM records play with the environmental audio mix. An independent browser playback check decoded 1,145 frames and audio over 19.57 seconds at 1280 × 768.

### Adaptive resizing and camera position

The [moving orbit](previews/orbit-v2.2.json) tracked the bike for 725 frames with the adaptive buffer at three widths. The largest horizontal frame-to-frame change of a point 0.78 m above the bike origin was 0.105 CSS pixels. The greatest horizontal offset from the center was 5.13 pixels. The test saw zero frames with a drawing buffer resized after the final render. The four screenshots also passed a contrast check. See [the right side](previews/orbit-v2.2-right.jpg), [front](previews/orbit-v2.2-front.jpg), [left side](previews/orbit-v2.2-left.jpg) and [rear](previews/orbit-v2.2-back.jpg). The test crosses a 256-unit origin change.

For the original pre-fix comparison, the archived traces below use the v2.1 test harness. The current camera scripts save new files with a v2.2 suffix.

## Camera and frame timing in v2.1

At 0:02 the supplied 1920 × 910 recording shows 34.2 FPS, 29.2 ms per frame and a 2457 × 1166 drawing buffer. That is about 64% more pixels than the recorded image. The HUD also reports 295 calls and 950,650 triangles. The worker duration is the last completed section build on a separate thread. It does not measure frame time.

The previous camera filtered the absolute positions of the camera and its target. During forward travel, each change in frame interval changed the gap between the camera and the bike. Side views made this difference particularly visible. The camera now follows an interpolated bike position, smooths the orbit separately and rises before the sight line crosses a roadside barrier. The simulation still runs at 120 Hz.

Run `npm run test:camera` against the development server. Each side-view test starts near 94 km/h on flat, straight pavement at 1920 × 911, which reproduces the recorded buffer in fixed Cinematic. It tracks a point 0.75 m above the bike origin over 6.5 seconds. The offset is measured in CSS pixels. The moving orbit takes 12 seconds and also exercises turns, elevation and a local origin change. Its timings include screenshot capture.

| Test | Mean FPS | 95th percentile frame interval | Largest horizontal jump |
| --- | ---: | ---: | ---: |
| [Original fixed Cinematic](previews/stability-before.json) | 11.61 | 187.6 ms | 70.22 px |
| [Fixed Cinematic](previews/stability-fixed.json) | 9.27 | 145.7 ms | <0.01 px |
| [Adaptive Cinematic](previews/stability-adaptive.json) | 38.21 | 83.3 ms | <0.01 px |
| [Adaptive High](previews/stability-high.json) | 59.98 | 20.9 ms | <0.01 px |
| [Moving orbit, adaptive Cinematic](previews/orbit.json) | 60.00 | 20.9 ms | 0.12 px |

[The original side view](previews/side-before.jpg) and [the corrected view](previews/side-fixed.jpg) show the shift in framing. Check [the right side](previews/orbit-right.jpg), [front](previews/orbit-front.jpg), [left side](previews/orbit-left.jpg) and [elevated chase view](previews/orbit-back.jpg) for clearance. The orbit crossed the 256-unit boundary. Its maximum horizontal displacement from center was 5.63 px.

Frame rates varied substantially across runs. Short adaptive samples during development ranged from the teens to around 60 FPS. These individual results measure frame delivery using animation callbacks on this machine. Compare the projected bike position to judge camera stability. The FPS samples cannot isolate GPU time or predict sustained performance on a different system. Adaptive mode trades resolution and some lighting effects for faster drawing. An overloaded GPU can still produce visible gaps between frames.

## v2.1 sustained High test

The archived [45-second trace](previews/soak-v2.1.json) from the v2.1 build used the default High preset and a 1920 × 1080 viewport in chase view. The auto-rider covered 0.99 km through clear weather, heavy rain and wet pavement with zero collisions and zero reported browser errors.

This run averaged **15.30 FPS**. The five-second windows ranged from 10.70 to 20.20 FPS, with 95th percentile frame intervals between 104.1 and 138.9 ms. The adaptive scale had already reached its floor of 1152 × 648 at every sample. The streaming queue was empty at the nine sample points. Runtime resource availability was not controlled across launches, so the difference from the short checks cannot be attributed to any one setting. The fixed camera anchor limits visible drift during these slow frames, but scenery still advances in large steps. A sustained 60 FPS target remains unverified for this build.

In a follow-up chase-view comparison, each fresh 1920 × 1080 run used the same Alpine route and auto-ride speed, with 3.1 seconds of warmup and 6.5 seconds of measurement. High averaged 9.8 FPS, Medium 11.1 and Low 16.3. Reducing the preset helped in those conditions but still fell below 30 FPS. These settings traded off detail from 725,717 submitted triangles on High to 405,574 on Low at the final frame.

## Earlier v2 sustained browser check

The [100-second trace](previews/soak.json) was captured with `node tools/soak.mjs 100`. The default Vortex rode the Alpine route in chase view with auto-ride set to 132 km/h. The script changed from clear to heavy rain at about 20 seconds, to after-rain at 35 seconds and back to clear at 45 seconds. It crossed the first bridge and tunnel.

| Recorded statistic | Result |
| --- | --- |
| Travel | 2.477 km, zero edge collisions |
| Drawing buffer at all 20 samples | 1920 × 1080 |
| Frame rate across five-second windows | 58.80–60.03 FPS, 59.79 FPS overall |
| 95th percentile frame interval within each window | 20.9–27.7 ms |
| Longest observed frame interval | 111 ms in the first five seconds, then at most 35 ms |
| Sections and textures at sample points | 9 and 21 |
| Geometry count | 164 initially, then 172 after more landmarks were visible |
| Last worker generation time sampled | 30.7–86.9 ms off the main thread |
| Largest absolute audio sample after compression | 0.416 with nominal full scale 1.0 |
| Browser exceptions or console errors | 0 |

A requestAnimationFrame probe counts frames actually rendered by the game. It measures presentation intervals on the main thread, not GPU time. The audio measurement covers the sampled signal in the default mix. It cannot rule out artifacts in every configuration. A multi-hour soak, hardware memory profiling and a hardware comparison at 1440p are still needed.

## Earlier v2 browser acceptance

[Playwright measurements](previews/measurements.json) came from a separate run. The game used adaptive resolution with a 1440 × 900 viewport for the first part. Each FPS number below is a short sample from the game's diagnostics.

| View | Buffer | FPS | Main pass calls | Main pass triangles |
| --- | --- | --- | --- | --- |
| Chase | 1440 × 900 | 59.93 | 303 | 843,877 |
| Rider with mirrors | 1440 × 900 | 60.08 | 252 | 719,245 |
| Rain | 1440 × 900 | 59.93 | 310 | 860,245 |
| Low quality after resize | 675 × 429 | 59.93 | 164 | 437,081 |

The main-pass counts exclude shadow and rear-facing passes. After the first six motorcycles rendered, geometry and texture counts were 486 and 22 at swaps 6, 12 and 18. Every route preset and Endless Journey settled at nine sections. Changing quality reduced the steady-state window to seven. The short stability checks are evidence of resource reuse, not a general proof against memory leaks.

The acceptance script checked manual throttle, steering takeover, braking, recovery, camera switches, garage paint, PNG capture, weather, refresh and resume, resizing, and sampled stations near a bridge, a tunnel and station 1,000,000. The later station checks jump the logical position to stress streaming. They are separate from the continuously integrated distance test.

## Production smoke test history

[The latest production checks](previews/production-check.json) used the built site on its own local HTTP server. They covered keyboard rebinding, throttle, auto-ride, HUD cycling, quick camera changes, photo UI hiding, a 2× PNG verified at 2560 × 1440, save and exit, and touch auto-ride under desktop emulation at 844 × 390 and 390 × 844. The run reported zero browser errors or off-site requests. See [the production cockpit](previews/production.jpg). A cold launch initially spent about three seconds compiling the skinned rider after pressing Start. The updated loader warms the material and shadow passes before showing the menu. The v2.1 production build reached 61 km/h in the two-second throttle test after remapping the key. The acceptance results above were recorded before shader warmup and a small change to hand flex.

## Animation and handling checks

`npm run test:poses` loads the shipped GLB in a browser. The [432-pose sweep](previews/sweep.json) covers 72 combinations per motorcycle with varying speed, lean, steering, acceleration, braking and look. Every joint orientation stayed normalized and the tracked wrist and ankle targets stayed within 2 mm. This measures solver reach, not clothing clearance. [Eight rendered cases](previews/poses.json) additionally measure the deformed soles at the pegs and a planted foot at rest. The sampled moving soles were within 1 mm of the 372 mm peg tops.

For the flat-road simulation test, a Vortex with ABS in Simulation mode stops from 100 km/h in 34.97 m on dry pavement and 50.73 m under the full rain grip penalty. With only the rear brake in rain, wheel lock occurred with ABS disabled. Braking distance fell from 146.05 m to 131.14 m with ABS enabled. The numbers describe this game model and its tuning. No real motorcycle was tested.

## Deterministic checks

`npm test` runs Vitest. Four continuous 250 km simulations run the controller at 60 Hz with seeds 8347291, 123, 480001 and 883. They use different styles, bikes and bends, including a reduced-grip case. All four exceeded 250 km with zero corridor collisions. This checks the motion model and predictive controller without a renderer. The interactive runtime integrates at 120 Hz.

A second sweep covers all six bikes for 15 km each on dry pavement, wet pavement, snow and wet gravel at 120 Hz. It uses seed 123, the most aggressive riding style and 1.55 curve and elevation scales. All 24 runs finished, for 360 km with zero edge collisions. The worst lateral deviation was 1.212 m rounded up, compared with 0.155 m rounded up on the 1,000 km suite.

The other tests check seeded repetition, manual override, stopping, braking plans and the speed ceiling, relative positions after origin shifts, matching section vertices and normals, wheel pivots and model scale. Use `npm run build` for a full type check and production bundle, then `npm run test:production` to repeat the production browser run.

## Delivery budget

In v2.5 the 36 files at the top of `public/assets/` total 24,399,832 bytes, including the two unused legacy panoramas. The helmet, armour and cuffs are included in the rider GLB and their standalone files are skipped at runtime. The 15 separate mechanical parts add 420,252 bytes to deployment. The six bike GLBs are about 525–569 KiB each with 62,954–65,874 triangles. One instanced chain link and a 50,439-triangle skinned rider are shared between bikes. The production JavaScript bundle weighs approximately 5.12 MB before gzip and 1.89 MB gzipped. Splitting engine dependencies and preloading only the selected bike and primary sky could improve startup time.
