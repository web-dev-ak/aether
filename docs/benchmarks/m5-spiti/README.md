# Himalayan Ridge · Spiti Valley

[Compare the eight views](compare.html#valley) · [Before](before/report.json) · [After and moving check](after/report.json)

The [valley overlook](compare.html#valley) shows the change in scale. The road crosses a dry shelf above a river. Where the valley opens up, the water divides around bars of gravel. The [ride up the pass](compare.html#pass) shows the spacing between rock outcrops, sparse grasses and snow on the higher ridges. The visual direction follows the [Himachal Tourism description of Spiti](https://himachaltourism.gov.in/destination/spiti-valley/).

## What comes from the survey

The [importer](../../../tools/spiti-relief.mjs) uses a 5 × 5 mosaic near Kaza, India, from [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). The [source credits](../../../public/notices/terrain.txt) record coverage and attribution. At zoom 12 the 1,280 × 1,280 pixels are roughly 32 m apart here.

1. Trace the low point of 512 diagonal cross sections along the valley. Smooth the lateral position over 17 sections so that a second low channel cannot abruptly shift the whole valley.
2. Measure how much of the valley floor lies within 35 m of each low point. Store that count and 16 relative heights per bank in [the near profiles](../../../src/spiti-sections.json). The [ground sampler](../../../src/spiti.ts) smooths the width and spur strength over seven rows. They control the roadside cut, width of the shelf, main river position and formation of a second channel.
3. Store the wider valley in a [512 × 512 lossless texture](../../../public/assets/spiti.webp) of 377,646 bytes. Two channels encode height above the low point in quarter metres. The third approximates visible sky from eight directions. The mountain shader and rideable mesh share a seed offset and sample a row every 16 game metres. The profiles reflect at both ends and repeat after 16.384 km.

The road, scale, snow, river course, bridge, loose rock and vegetation are designed for riding. The survey describes landforms, not a navigable route. The two terrain layers compress lateral distances differently. Beyond the near mesh, the floor rises with rider distance and a transverse spur from the rotated heightfield closes the view. That distant transition still needs world-fixed terrain. The bridge meets the cut abruptly and groups of crags reuse recognizable shapes.

## Checks

- Eight captures at 1600 × 900, seed 8347291, Atlas 1250, quality 2 and clear weather. The before and after cameras occupy identical positions. The new views use zero to four fewer draw calls and submit 57,320 to 192,516 more triangles than the previous landscape.
- The moving test at a cruise setting of 102 km/h covered 657–837 m. There was one origin change, with no missing terrain samples, collisions or buffer overflows in 981 samples.
- [Automated checks](../../../tests/spiti.test.ts) sample the first 1,024 m on 20 seeds for distinct river profiles and open shoulders. Separate checks cover reflected endpoints, normals at chunk joins and wheel heights across region transitions and origin shifts.
- [Endless Journey at 4,390 m](journey.jpg) shows the approach to winter. All [12 transition rides](journey.json) finished without missing terrain or collisions. World selection persisted across switches.
- The [initial timing](timing.json), [revised renderer](optimized.json) and [isolated repeat](repeat.json) show occasional hitches up to 138.9 ms. See [timing notes](../../../PERFORMANCE.md) for the 1080p runs. These short, automated rides leave extended travel, other devices and manual off-road riding to test.

## Reproduce

Run `npm run relief:spiti` to rebuild from the cached tiles or fetch missing inputs. Use `npm run check:spiti` for the eight views and ride, then `node tools/benchmark.mjs spiti-fixed spiti-adaptive` for timing. Use `npm run check:landscapes` for Endless Journey. Browser results go to `.source/runs`.
