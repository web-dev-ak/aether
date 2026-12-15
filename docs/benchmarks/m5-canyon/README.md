# Red Canyon · Colorado River relief

[Compare eight views](compare.html) · [Previous captures](before/report.json) · [Revised captures and bend check](after/report.json) · [Timing](timing.json) · [Map studies](../../GEOGRAPHY.md)

## Which features come from the survey

The [Mapzen elevation tiles on AWS](https://registry.opendata.aws/terrain-tiles/) supply 16 contiguous tiles near the Colorado River in Arizona. USGS 3DEP data credit and tile coordinates are in the [terrain notice](../../../public/notices/terrain.txt). The [offline converter](../../../tools/canyon-relief.mjs) assembles a 1,024 × 1,024 height field. It finds the lowest point in each sampled column and records relative heights on each side. This approximates the river corridor. A tributary or a bend can shift that minimum.

- **Far terrain** uses a 512 × 512 lossless texture with quarter-metre height encoding and a horizon visibility estimate. The original elevation sample spacing is roughly 31 m, so the height encoding does not imply centimetre survey accuracy. The canyon mesh uses a world-fixed corridor and samples the forward and reflected views on the same grid.
- **Rideable terrain** uses 256 cross-sections with 16 measurements per bank. The seed chooses the starting section, then varies the width, erosion and spacing of the valley. The generator reflects the profiles at the limits of the survey. It keeps the first six metres beyond the road edge clear of the new cliff displacement. The wheel queries use the same terrain triangles as the renderer.
- **Art direction** follows the [National Park Service account of differential erosion](https://home.nps.gov/grca/learn/nature/geologicformations.htm). Harder beds form ledges between softer slopes. The material bands, outcrops and fallen debris are authored additions. The road, scale and geology are fictionalized. The nearby and distant projections use different scales and do not reproduce a real route.

## What to look for

The Atlas 1250 views use seed 8347291 in Red Canyon at quality 2, clear weather and a fixed 1600 × 900 viewport. The camera coordinates match across all pairs. Five are chase views. The bank, shelf and elevated valley views are inspection cameras.

[Start](compare.html#start) and [first bend](compare.html#bend) show different left and right rim shapes. Inspect the rock bases in the [side view](compare.html#east), the opening in the [wash](compare.html#wash) and the [shelf](compare.html#shelf). Follow the layered ridges through the [turnout](compare.html#turnout), [elevated valley](compare.html#valley) and [bridge approach](compare.html#rim).

## Checks and remaining work

The terrain boundary ride covered 657–837 m at a 102 km/h cruise setting with one origin change, no collisions and no missing terrain samples. The new formations added 5–9 draw calls across the eight views. Distant outcrops use a simpler mesh. The horizon texture is 440,362 bytes, down from 1,480,076 in the initial build. The survey is packaged locally. No tile server is contacted during play.

Twenty seeds produced 20 distinct bank profiles sampled over the first 1,024 m. In the first six metres beyond either edge, adjacent one-metre samples differed by less than 0.30 m at each 16 m station on that approach. This check excludes bridge cuts and portals.

A [fixed 1080p run](before-warmup.json) had a 69.5 ms hitch when the first guardrail shader compiled at 256.4 m. Moving shader preparation to loading brought the maximum interval down to 21.1 ms in the [two repeat runs](timing.json). Both averaged 60 FPS with no intervals over 33 ms. See [performance notes](../../../PERFORMANCE.md) for conditions and limits.

Some close cliff surfaces still look rounded. The layered rock model repeats in exposed areas and uses a circular collision footprint. Improve those shapes and the handoff between survey scales before approving the visual benchmark.

Run `npm run relief:canyon` to rebuild derived data from the local cache or download missing tiles. Run `npm run check:canyon` for the paired camera settings and moving check, then `node tools/benchmark.mjs canyon-fixed canyon-adaptive` for the 1080p rides. Generated test captures go to `.source/runs`.
