# Forest detail and motion · 15 December 2026

[Compare eight views](compare.html) · [Phase tracker](../../../REALISM_PLAN.html#phase-tracker) · [Route guide](../m5-landscapes/README.md)

Use **Worlds → Endless Journey · 12 landscapes** with seed 8347291. The opening forest begins around station 503 m. Try the bend between stations 657 and 837 m in chase view. Choose **Old Growth Forest** for a longer forest ride.

## What changed

- Close branches and distant tree images now move in the same gusts. Branch coverage changes gradually with distance so the crown retains its width. Broadleaf crowns vary from low and wide to upright. Bark takes less colour from the leaves. Distant conifers now carry snow.
- The single-sample HDR renderer tags leaf coverage separately from road moisture and the moving bike. It reuses four neighbouring samples to smooth high-contrast leaf edges. The filter uses no previous frame. Lower settings and multisampled views follow their own coverage paths.
- Shrub clusters reuse the existing CC0 Island Tree 01 artwork and instanced broadleaf geometry. Their distribution, spread and colour change by region. They cast ground shadows but have no collision bodies. The plains stay open.

## How the comparison works

The [original](before/report.json) and [revised](after/report.json) captures use the same seed, Atlas 1250, chase camera, stations, times and clear weather. At each station the benchmark freezes the simulation and shifts the projection by 0.25, 0.50, 0.75 and 1 pixel. It compares rendered brightness to a linear interpolation of the starting frame in the top 44% of the 1600 × 900 image, excluding four border pixels. The test reads the framebuffer before JPEG compression.

| Station | Scene | Original RMS error | Revised RMS error |
| ---: | --- | ---: | ---: |
| 605 | Forest entry | 5.57 | 4.67 |
| 655 | Old Growth Forest | 6.91 | 5.25 |
| 742 | Forest bend | 6.08 | 4.86 |
| 880 | Forest clearing | 5.31 | 4.30 |
| 3,420 | Autumn Forest | 7.17 | 5.34 |
| 5,040 | Nordic Winter | 8.62 | 5.78 |
| 5,780 | Sakura Hills | 5.93 | 4.36 |
| 7,370 | Western Ghats | 6.59 | 4.83 |

Combined root mean square error fell from **6.60 to 4.95** on a 0–255 brightness scale. Samples with errors over 24 fell from 289,424 to 180,118. This measures sensitivity to subpixel shifts. The images include sky and terrain, and the lighting, geometry and contrast also changed. The score cannot isolate a single shader change or measure perceived flicker throughout a ride. Check the full frames for lost detail, especially in snow.

## Moving checks

The separate Atlas run crossed the bend at a 102 km/h cruise setting. Across 983 browser animation callbacks there was one origin change, zero missing terrain samples, zero collisions and no saturated close-tree batches. The canopy shadow projection stayed aligned to within 0.01 texel of its original grid. This checks projection alignment. Distant foliage still uses a simplified shadow silhouette.

[Performance report](timing.json) for headless Edge on AMD Radeon Graphics, 60 FPS cap, 24 s per run including 5 s warm-up. Both runs stayed at 1920 × 1080.

| Ride | Mean FPS | Frame p95 | Longest frame | Intervals over 33 ms |
| --- | ---: | ---: | ---: | ---: |
| Journey, fixed | 60.0 | 20.9 ms | 21.2 ms | 0 |
| Forest, adaptive | 60.0 | 20.9 ms | 21.1 ms | 0 |

Run `npm run check:foliage` to capture the scenes and test the bend, then `node tools/benchmark.mjs journey-fixed forest-adaptive` to repeat the timing runs. Local output goes to `.source/runs`. Remaining checks include long rides, rain, lower settings, moving specular highlights and the 18 ms p95 target. Additional regional species, reeds and deadwood are still planned.
