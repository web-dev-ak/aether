# Western Ghats · Agumbe Ghat

[Compare all eight views](compare.html#shelf) · [Elevation importer](../../../tools/agumbe-relief.mjs) · [Roadside profile](../../../src/agumbe.ts) · [Source credits](../../../public/notices/terrain.txt)

Select Western Ghats in the world menu. Endless Journey uses the same terrain during its Western Ghats section. The road and scenery are fictional.

## Reference and data

[Karnataka Tourism](https://karnatakatourism.org/en/experiences/someshwara-wildlife-sanctuary/) describes exceptionally high rainfall and evergreen and semi-evergreen forest around Agumbe. The [Agumbe Rainforest Research Station](https://agumberainforest.org/arrs/) describes the lowland forest. Those references guided the sheltered planting, darker gullies, humid distance and broadleaf canopy. The trees reuse the game's existing assets. They are not a surveyed species inventory.

The [Mapzen Terrain Tiles dataset](https://registry.opendata.aws/terrain-tiles/) supplies nine zoom 12 Terrarium tiles, x 2901–2903 and y 1892–1894. See the [attribution guide](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Run `npm run relief:agumbe` to rebuild the 224,890-byte lossless elevation and horizon texture, 512 profiles and asset manifest. Raw tiles are cached in .source/terrarium. No elevation server is needed during a ride.

The importer takes a 512 × 512 window with approximately 37 m ground spacing. Southward travel puts the plateau on the left. Each transect stores 17 heights, smoothed over three neighbouring rows, with values from 87 to 817 m. The game maps survey rows to 16 m of route station and rescales the cross section. Each seed picks a starting row. The rows mirror at the ends, giving a 16.384 km repeat for the elevation sequence. The road and planting have their own variation.

The difference between east and west determines the uphill side. Lower sections between neighbouring spurs deepen the verge drain and increase shelter for shrubs. Rain and the same drainage weight darken rock and reduce material roughness. Runoff is a terrain and material approximation. The wheel solver samples the rendered terrain triangles.

## Checks

Run `npm run check:ghats` to reproduce the 1600 × 900 comparison and moving check. The [baseline](before/report.json) and [updated](after/report.json) use seed 8347291, Atlas 1250 and identical camera positions. Seven views are dry and the last uses rain. In these views the new scene submits 119,982–211,090 additional triangles. Draw counts range from 21 fewer to 8 more.

The 657–837 m ride at a cruise setting of 102 km/h crossed one origin change in 969 samples. No terrain misses, collisions or tree buffer overflows occurred. Peak near-tree count was 272. Run `npm test -- tests/agumbe.test.ts` for survey wrapping, 20 seeds, shoulder heights, wheel contacts, low quality and a Journey transition.

Run `node tools/benchmark.mjs ghats-fixed` after `npm run build:benchmark` for a separate 24 s fixed 1080p dry replay. Headless Edge used AMD Radeon Graphics with a 60 FPS cap. The table excludes five seconds of warmup.

| Run | FPS | p95 ms | p99 ms | Max ms | Over 33.4 ms | Main GPU p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Baseline](before/timing.json) | 60.0 | 20.9 | 21.0 | 21.2 | 0 | 12.90 |
| [Updated](after/timing.json) | 59.3 | 20.9 | 27.7 | 34.9 | 5 | 16.52 |
| [Repeat](after/repeat.json) | 60.0 | 20.9 | 21.0 | 21.1 | 0 | 13.31 |

The first updated run also included a 55.6 ms interval during warmup. The brief tests do not establish sustained performance.

## Remaining work

Vary the repeated tree silhouettes and understory, soften the transition from individual crowns into distant forest, and check longer wet cockpit rides with live mirrors. Compare the steepest downhill banks across more seeds at riding height. The eight stills and short ride leave those checks open.
