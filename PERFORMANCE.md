# Performance and validation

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

The 32 files at the top of `public/assets/` total 19,124,560 bytes. The helmet, armour and cuffs are included in the rider GLB and their standalone files are skipped at runtime. The 15 separate mechanical parts add 420,252 bytes to deployment. The six bike GLBs are about 525–569 KiB each with 62,954–65,874 triangles. One instanced chain link and a 50,439-triangle skinned rider are shared between bikes. The production JavaScript bundle weighs approximately 5.09 MB before gzip and 1.88 MB gzipped. Splitting engine dependencies and preloading only the selected bike and primary sky could improve startup time.
