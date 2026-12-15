# Cliffs and outcrops · 15 December 2026

[Inspect eight matching views](compare.html#scree) · [Pacific Coast](coast.json) · [Himalayan Ridge](spiti.json) · [Frame times](timing.json)

### What changed

- [The rock generator](../../../src/pacific.ts) builds broad slabs, tapered spurs and split buttresses with four variations each. Each 256 m chunk selects one per family, then groups instances by shape and aspect. Each variant has a closed base and shares its crown and main outline with a simpler distant version. The near mesh uses 196 triangles and the distant mesh uses 84. The older meshes used 266 and 126.
- [Terrain generation](../../../src/terrain.ts) samples the slope from the shoulder uphill. It places the largest outcrop at the first substantial rise and scatters smaller debris toward the road. The coastal waterline has an independent random sequence. Changes to inland rock placement no longer reshuffle the sea stacks.
- [Rock materials](../../../src/materials.ts) project the color and normal textures onto each face in metres. A coarse layer takes over on distant cliffs. The normal map follows the same projection as the visible grain.
- [Off-road contacts](../../../src/contact.ts) use a rounded footprint aligned to the long axis of each rock. This leaves space beside narrow slabs. The collision shape still approximates the foot, without individual notches, height tests or rideable overhangs.

### Ride checks

The [Spiti](../m5-spiti/after/report.json) and [Big Sur](../m5-coast/after/report.json) baselines have the same camera positions as the new captures. The review page uses four views from each region. Both 1600 × 900 Atlas 1250 rides used seed 8347291, clear weather and quality 2. The moving check covered 657–837 m at a 102 km/h cruise setting with one origin shift. Neither ride recorded missing terrain, collisions or instance overflow.

| Region | Samples | Draw call change across eight views | Triangle change across eight views |
| --- | ---: | ---: | ---: |
| Pacific Coast | 810 | +10 to +15 | −105,578 to −16,366 |
| Himalayan Ridge | 981 | +1 to +13 | −9,754 to +64,378 |

The [automated tests](../../../tests/crags.test.ts) check triangle validity, closed edges, matching detail levels, deterministic batches, shoulder clearance on straight sections and contact on both axes after rebasing. Run `npm run check:coast` and `npm run check:spiti` to repeat the visual checks. Run `node tools/benchmark.mjs coast-fixed spiti-fixed` after either benchmark build.

### Remaining work

The [coastal bridge](compare.html#bridge) still meets the rock wall abruptly. Some distant cuts show stretched bands, and several offshore stacks have angular peaks. Refine the bridge banks and vary those silhouettes. Check manual off-road passes on tighter bends. The [1080p measurements](../../../PERFORMANCE.md) leave frame pacing open on Himalayan Ridge.
