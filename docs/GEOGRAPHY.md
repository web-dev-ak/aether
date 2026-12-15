# AETHER landscape references

## Approach for every world

Build the large landforms from measured topography wherever suitable elevation data is available. Design the riding line and the short-range terrain together, then plant the landscape in response to those landforms. Preserve recognizable features through a turn, a camera switch, an origin change and a return visit. Keep the game playable offline after the assets load.

For every region, record the original coverage, source URL, resolution, author, redistribution terms and transformations. Keep the input tiles in the local source cache and ship the compact derived data and credits. Use photos and field studies for visual review. Never paste a mountain image into the horizon. Label the result as fictional wherever distances or alignments change.

1. Choose contrasting samples within the region. Keep a broad section, a narrow section and an unusual landmark. Check source voids, water heights and tile seams.
2. Preserve drainage, ridgelines and the relative height of adjacent features. Choose the route corridor from those constraints. Allow real stretches of open ground and irregular distances between reveals.
3. Let the seed select a connected sequence of profiles, aspect and scale. Add smaller erosion, weathering and vegetation only after the main slopes work. Share the ground triangles between physics and rendering. Check 20 seeds for repetition, implausible grades and unreachable shoulders before signing off.
4. Capture front, chase, cockpit and elevated views. Compare matching cameras, drive the transitions with the mirrors on and repeat on low quality. Record frame times, transfer size and GPU memory. Flag visual repetition and collisions separately.
5. Use the same survey for distant and rideable terrain with compatible projections. The first canyon pass derives both from one mosaic at different scales. Exact alignment across their handoff is still open.

## Region studies and proposed work

Mont Blanc, Grand Canyon, Big Sur, Spiti Valley and Agumbe Ghat have working elevation imports. Other locations are proposed study areas. Each needs its own source review and a reproducible import before shipping data.

| Game world | Study location | What the generator should preserve |
| --- | --- | --- |
| Alpine Pass | Mont Blanc massif, existing elevation mosaic | Follow a glacial trough, use ridges to hide and reveal peaks, align the near slopes to the distant drainage. |
| Himalayan Ridge | Spiti Valley, India | [First implementation](benchmarks/m5-spiti/README.md) uses both valley walls and the width of the low ground near Kaza. Follow the [cold desert landscape](https://himachaltourism.gov.in/destination/spiti-valley/) with dry shelves, exposed rock and sparse vegetation. Refine tributary mouths, pockets of irrigated green and switchbacks. |
| Western Ghats | Agumbe Ghat, India | [First implementation](benchmarks/m5-ghats/README.md) uses escarpment transects to shape cut faces, drainage hollows and forest shelter. Refine roadside plant species and canopy continuity. |
| Flower Valley | Uttarakhand alpine meadows | Follow drainage across an open valley and keep flower bands out of rock and active streams. |
| Pacific Coast | Big Sur, California | [First implementation](benchmarks/m5-coast/README.md) uses the measured cliff toe and inland transects. Compare road cuts, slide paths and debris fans with the [USGS coastal landslide study](https://www.usgs.gov/centers/pacific-coastal-and-marine-science-center/science/big-sur-coastal-landslides). Refine the inlets beneath bridge spans. |
| Autumn Forest | Kancamagus corridor, New Hampshire | Alternate river terraces and enclosed hardwood slopes. Pick vegetation by elevation and light. |
| Sakura Hills | Yoshino, Japan | Cluster flowering trees on selected slopes and around settlements. Leave contrasting evergreen stands. |
| Red Canyon | Grand Canyon, Arizona | [First implementation](benchmarks/m5-canyon/README.md) uses the two banks of the Colorado corridor. Compare cliff and ramp proportions against the [National Park Service formation guide](https://home.nps.gov/grca/learn/nature/geologicformations.htm). |
| Nordic Winter | Jotunheimen, Norway | Sample high passes and lake basins, then allocate snow by wind, slope and shelter. |
| Night Highway | Tokyo Bay approaches | Study reclaimed shoreline and the spacing of urban infrastructure. Use engineered road grades as well as land elevations. |
| Fjord Road | Aurlandsfjord, Norway | Preserve the opposing walls, shoreline benches and side valleys, then fit cuts, tunnels and water to them. |
| Golden Plains | Flint Hills, Kansas | Use long low ridges, watershed divides, creek lines and farm boundaries to interrupt the horizon. |
| Old Growth Forest | Redwood Creek, California | Place mature trees in sheltered pockets and younger cohorts in gaps. Associate fallen trunks with the adjacent stand. |
| Highland Moor | Southern Iceland | Preserve broad outwash plains, braided channels, dark escarpments and patches of thin vegetation. |
| Endless Journey | Connected regional studies | Blend relief, ground materials and sightlines before changing vegetation. Keep the shared route and collision surface continuous. |
| Proposed Sahara landscape | Grand Erg Oriental, Algeria | Study [linear dunes](https://science.nasa.gov/earth/earth-observatory/dunes-of-the-grand-erg-oriental-87798/) and [star dunes](https://science.nasa.gov/earth/earth-observatory/grand-erg-oriental-algeria-92232/) as separate wind regimes. Use measured dune orientation and spacing, then build slip faces and firm interdune flats. Keep this distinct from the canyon terrain. |
