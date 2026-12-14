# Lighting and contact shadows · 15 December 2026

[Compare 11 views](compare.html) · [Original data](before/report.json) · [Updated data](after/report.json) · [Frame timings](timing.json)

Start at the [nearest guardrail post](compare.html#rail), then inspect the [side view](compare.html#side) and [lean](compare.html#lean). The rail now reaches the ground. Both tires cast contact shadows onto the actual receiving surface. The eight gameplay comparisons use the Atlas 1250 on Alpine seed 8347291 at 1600 × 900 with the same camera poses. Each revised capture uses three fewer draws.

## M4.3 · Light calibration

A benchmark-only scene uses the ride's directional and hemisphere lights, environment, exposure adaptation and film output. From left to right the spheres show chrome, neutral matte gray, clear-coated red paint and dark fabric. The flat cards use linear reflectances of 3%, 9%, 18%, 36% and 80%. The asphalt sample uses the ride's color, normal and roughness maps.

The asphalt color texture decodes from sRGB. Normal, roughness and repair textures are data. Lighting goes to the linear half-float buffer. The film pass applies the highlight curve and converts to display color once. Reducing midday fill and environment intensity along with exposure increases separation between the brightest cards. The low-sun setting keeps a warm key and cool ambient light.

| Study | 18% card before → after, RGB | 80% card before → after, RGB |
| --- | --- | --- |
| [Noon](compare.html#noon) | 184, 184, 185 → 169, 168, 168 | 241, 240, 241 → 236, 235, 235 |
| [Overcast](compare.html#cloud) | 171, 173, 178 → 156, 158, 162 | 236, 237, 238 → 230, 231, 233 |
| [Low sun](compare.html#sunset) | 121, 127, 145 → 117, 124, 142 | 212, 216, 226 → 210, 214, 225 |

Values are rounded means over the middle 10 × 10 display pixels of each card. The script checks texture color spaces and that the five steps remain distinct in all channels. Some cards lie in cast shadow at sunset. Use the low-sun study for direction and color contrast. These are artistic reference levels for the film path. The fallback renderer and physical monitors still need separate review.

## M4.5 · Contact and stability

- The ground shader uses front and rear axle positions, chassis roll and a rounded tread approximation. It follows steering and suspension over asphalt, gravel and terrain. Three transparent planes have been removed.
- The revised Sculta guardrail extends each post by 190 mm below its previous base while retaining beam and bolt heights. Rebuild with `node tools/export.mjs guardrail` and `node tools/manifest.mjs`.
- A 512 × 512 single-channel texture holds soft occlusion around posts, signs, lamps, trees and rocks. It covers 64 m and refreshes after 10 m of travel or a scenery revision. It fades between 14 and 20 m from the bike. The samples remain aligned to absolute world coordinates across origin changes.
- Opaque bike and rider materials now receive the cached forest shadow. The live sun shadow still handles moving parts. With a 2048 map and 34 m coverage, depth bias corresponds to 4.0 mm and normal bias to 6.3 mm, down from 25.5 mm and 19 mm. The offsets scale with texel size on other settings.

### Moving checks

Each ride used an 80 km/h cruise target from 238 m to beyond 287 m. The test projects a fixed world point into the live sun shadow map each animation callback. Movement by whole texels is expected. Fractional movement indicates a change of sampling phase. The test also monitors horizontal distance between the two tire shadows and counts contact texture versions, including the initial sample.

| Bike | Samples | Wheel spacing (m) | Cache versions | Maximum phase drift (texels) |
| --- | ---: | ---: | ---: | ---: |
| Atlas 1250 | 323 | 1.543–1.546 | 5 | 5.00e-12 |
| Vortex R1000 | 320 | 1.434–1.436 | 5 | 5.46e-12 |
| Spectre V4 | 320 | 1.464–1.466 | 5 | 6.82e-12 |
| Nomad 650 | 328 | 1.433–1.435 | 5 | 9.09e-12 |
| Phantom 900 | 323 | 1.429–1.431 | 5 | 1.64e-11 |
| Monarch 1800 | 328 | 1.658–1.660 | 5 | 5.46e-12 |

All six motorcycles crossed the 256 m origin change without collisions. Sampling phase stayed within the 0.01 texel tolerance.

This checks projection stability, coverage and contact positions. It cannot detect every visible artifact. Inspect moving branches, halos around boots and brake components, and gallery entrances from both directions before closing M4.5. Ground darkening approximates ambient occlusion. It does not simulate bounced light.

### Frame pacing

Edge on AMD Radeon Graphics, 1920 × 1080, live audio, 19 seconds measured per route after five seconds of warmup.

| Route | Mean FPS | Frame p95 | Frame p99 | Main GPU p95 | Frames above 33 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Alpine fixed | 60.0 | 20.9 ms | 21.0 ms | 14.10 ms | 0 / 1140 |
| Fjord adaptive | 60.0 | 20.9 ms | 21.0 ms | 13.55 ms | 0 / 1139 |

Both runs missed the 18 ms p95 target. No terrain gaps or clamped simulation time were recorded. These are short tests on one GPU.

### Reproduce

Run `npm run check:shadows` to build the instrumented game, capture the comparison views and check the motorcycle crossings. Run `node tools/benchmark.mjs alpine-fixed fjord-adaptive` for frame timings. Both scripts print their output directory under `.source/runs`. Run `npm test` for the cache, rebase, roll and material tests.
