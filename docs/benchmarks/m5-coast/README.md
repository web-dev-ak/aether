# Pacific Coast · Big Sur terrain

[Compare eight views](compare.html#bridge) · [Baseline](before/report.json) · [New views and ride check](after/report.json) · [1080p timing](timing.json) · [Map studies](../../GEOGRAPHY.md)

## Where the shapes come from

The [offline importer](../../../tools/coast-relief.mjs) reads 20 [Mapzen elevation tiles](https://registry.opendata.aws/terrain-tiles/) from the Big Sur coast. The [terrain credits](../../../public/notices/terrain.txt) list the source coordinates and providers. The [USGS study of Big Sur landslides](https://www.usgs.gov/centers/pacific-coastal-and-marine-science-center/science/big-sur-coastal-landslides) informed the treatment of exposed slopes and fallen blocks. The game does not simulate slope failure.

The importer samples 512 diagonal lines from the ocean into the Santa Lucia Range. It estimates the base of each cliff from a sustained rise above six metres. A local median suppresses isolated rocks. Departures from the surrounding coast influence the width of each headland. The first 15 inland samples determine how steeply the road cuts into the hillside. A 192 × 512 lossless height and horizon texture supplies the distant ridges and weighs 177,014 bytes. Both datasets ship with the game.

The seed chooses a starting row. Each 16 m of riding advances one row, with reflected ends and a 16,384 m repeat. The wheel mesh and distant ridges use the same row sequence. Cross-slope distances and heights are rescaled separately to frame the road. The road, water depth, stacks and cuts are fictional. The surf follows the intersection of the terrain and water, with animated rings around offshore rocks.

## How to review

All eight pairs use identical camera positions, seed 8347291, clear weather, quality 2 and an Atlas 1250 at 1600 × 900. The [start](compare.html#start), [curve](compare.html#curve), [cove](compare.html#cove) and [bend](compare.html#bend) show the view from behind the rider. The [point](compare.html#point), [bridge](compare.html#bridge), [cut](compare.html#cut) and [ridge](compare.html#ridge) use inspection cameras.

- The moving check crossed 657–837 m at a 102 km/h cruise setting with one origin change, 983 samples, zero missing terrain samples and no collisions.
- [Endless Journey at 2,720 m](journey.jpg) shows the coast between Red Canyon and Autumn Forest. The [12 moving transition checks](journey.json) included the two boundaries at 2,454 m and 3,044 m. All finished without missing terrain samples or collisions. The world menu also retained the selected region after each switch.
- [Automated coast checks](../../../tests/coast.test.ts) cover 20 seeds, offshore water clearance, the first four metres of open shoulder, mirrored ends, chunk joins, surf geometry and two levels of detail. This shoulder test covers the first 1,024 m before the bridge.
- The revised views added 4–11 draw calls relative to the original coast. The renderer skips submerged eastern range tiles only when the coast has fully replaced the neighboring landscape. During regional transitions it retains both sides.
- The [1080p rides](timing.json) averaged 59.9–60.0 FPS. One adaptive interval reached 55.3 ms. The [adaptive repeat](adaptive-repeat.json) peaked at 21.1 ms. See the [timing notes](../../../PERFORMANCE.md) for conditions and limits.
- The cliff mesh repeats in large groups and uses circular collision footprints. The inlet needs more natural transitions at the bridge abutments. Surf is a surface effect and the rocks use approximate waterline rings. Longer rides and other devices still need testing.

Run `npm run relief:coast` to regenerate the derived data. Run `npm run check:coast` to capture the views and moving check, then `node tools/benchmark.mjs coast-fixed coast-adaptive` for frame timing. Run `npm run check:landscapes` for the 12 Journey transitions. Results appear in `.source/runs`.
