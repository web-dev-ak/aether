# Endless Journey · Vegetation and terrain

[Compare all 12 scenes](compare.html) · [Phase tracker](../../../REALISM_PLAN.html#phase-tracker) · 15 December 2026

Choose **Worlds → Endless Journey · 12 landscapes → Use this world**. Fresh profiles open in Journey. Saved environment choices remain intact. Use the Environment list to spend an entire ride in one landscape, including the new Golden Plains, Old Growth Forest and Highland Moor. An existing Journey save retains its station but the terrain around it has changed.

## What to look for

The previous itinerary changed scenery every 3,800 m in a fixed sequence. Each new 8,960 m block visits all twelve landscapes once. The opening four stay in order, with the seed changing road geometry, transition locations and later pair order. A 336 m blend changes grades, short bends, ground relief and the distant mountains. The route still follows one endless road. The repeated pairs and the finite tree and house library can become familiar.

| Station on seed 8347291 | Landscape | Visual cue |
| ---: | --- | --- |
| 0 | Alpine Pass | Lake turnout and mountain tree line |
| 655 | Old Growth Forest | Deep conifer stands, young broadleaves, fern clusters |
| 1,370 | Golden Plains | Shallow grades, field patches, turning turbines |
| 2,110 | Red Canyon | Sandstone shelves and dry rock-strewn verges |
| 2,720 | Pacific Coast | Road cut above open water |
| 3,420 | Autumn Forest | Mixed-height copper and ochre crowns |
| 4,390 | Himalayan Ridge | Steeper slopes and dispersed firs |
| 5,040 | Nordic Winter | Snow cover, frosted branches and packed tracks |
| 5,800 | Sakura Hills | Short flowering trees on rolling grass |
| 6,640 | Flower Valley | Meadow clearings, scattered groves and houses |
| 7,370 | Western Ghats | Dense green broadleaf canopy |
| 8,120 | Highland Moor | Open grassland, low channels and distant wind farm |

Stations are longitudinal map coordinates in metres. Odometer distance varies with the line taken. The [before](before/report.json) and [after](after/report.json) frames use the same seed, stations, Atlas 1250, chase settings and per-pair time of day at 1600 × 900. Changes to the road move the actual camera. The stills are staged independently, including the winter snow cover. They do not depict one continuous time of day.

## Performance

Headless Edge on AMD Radeon Graphics, high quality, 60 FPS cap, 24 seconds per ride including 5 seconds of warm-up. Each performance run covered about 537 m. The separate moving transition tests check terrain availability and mountain scaling.

| Final run | Mean FPS | Frame p95 | Frame p99 | Longest frame | Frames above 33 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Journey, fixed 1080p | 60.0 | 20.9 ms | 21.0 ms | 27.8 ms | 0 |
| Old Growth Forest, adaptive | 59.5 | 20.9 ms | 21.0 ms | 27.9 ms | 0 |

The [initial run](initial-timing.json) recorded a 97.2 ms Journey frame and a 986.1 ms forest frame. The [repeat](timing.json) after warming the turbine shader, thinning overlapping mature trees and shortening the close mesh range under canopy stayed at 1920 × 1080. Both runs used automatic riding. The exact cause of the original stall remains unconfirmed. The 18 ms frame p95 target is open.

## Reproduce

- Run `npm test` for the 9.1 km simulated ride, route repeatability, analytic grade, curvature, shelter placement, planting and geometry checks.
- Run `npm run check:landscapes` for 12 staged views, moving rides through the seeded boundaries and saved Worlds choices. Results go to a new directory under `.source/runs`.
- After building the benchmark, run `node tools/benchmark.mjs journey-fixed forest-adaptive` for the frame timings.

Remaining visual work includes regional shrubs and reeds, greater crown variety, less uniform cliff surfaces and a moving inspection of foliage shimmer and shadows. The comparisons are evidence for M5.3, which remains in progress.
