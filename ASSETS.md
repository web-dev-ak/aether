# Asset library

## Surveyed terrain

[Red Canyon](docs/benchmarks/m5-canyon/README.md) uses USGS elevation data distributed by Mapzen. The [terrain credits](public/notices/terrain.txt) identify the survey areas. Run `npm run relief:canyon` for the Colorado River elevation texture and bank profiles, or `npm run relief` for the existing Mont Blanc relief. The game ships derived assets, and regeneration downloads only uncached input tiles. See the [location studies](docs/GEOGRAPHY.md) for other planned regions.

[Pacific Coast](docs/benchmarks/m5-coast/README.md) uses the same [Mapzen source](https://registry.opendata.aws/terrain-tiles/) and offline [tile reader](tools/terrarium.mjs). Run `npm run relief:coast` to regenerate `public/assets/big-sur.webp` and `src/coast-sections.json` from 20 Big Sur tiles. The bundled files provide the distant ridge elevations and near terrain profiles. The island rocks, surf and fictional road are generated in the game. See the [terrain credits](public/notices/terrain.txt).

[Himalayan Ridge](docs/benchmarks/m5-spiti/README.md) uses 25 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) near Kaza in the Spiti Valley. Run `npm run relief:spiti` to generate `public/assets/spiti.webp`, `src/spiti-sections.json` and the asset manifest. Both terrain layers use the same diagonal transects. The riding line and water channels are fictional. See the [terrain credits](public/notices/terrain.txt).

The [viaduct](public/assets/viaduct.glb) is an original 160 m Sculta model with 12,768 triangles. Run `npm run assets:viaduct` to regenerate the [Pipe source](models/viaduct.pipe), [model preview](previews/viaduct.png), GLB and asset manifest. [Design dimensions and geometry](tools/viaduct.mjs) use millimetres. The [terrain worker](src/viaduct.ts) fits the decoded model to a banked road at runtime. [Compare the crossings](docs/benchmarks/m5-bridge/compare.html).

## Landscape and vegetation pass

[Roadside vegetation](docs/benchmarks/m5-verge/compare.html) uses original terrain-fitted geometry from `src/forest-floor.ts` and `src/verge.ts`. The two bark maps come from the existing CC0 [Island Tree 01](https://polyhaven.com/a/island_tree_01) colour and OpenGL normal sources. To rebuild, place the original `island_tree_01_diff_1k.jpg` and `island_tree_01_nor_gl_1k.jpg` under `.source/textures`, then run `node tools/bark-maps.mjs` and `node tools/manifest.mjs`. The packaged WebP files ship with the game.

The branched broadleaf mesh, fir variations, fern fans and animated wind turbines are original procedural geometry in `src/broadleaf.ts`, `src/fir.ts`, `src/terrain.ts` and `src/turbine.ts`. The foliage reuses the shipped Poly Haven Island Tree 01 and Fir Tree 01 atlases under CC0. No new external image or model downloads are required. [Landscape inspection](docs/benchmarks/m5-landscapes/compare.html)

## M0 acquisition register

Use the [eight scene studies](REALISM_PLAN.md#eight-visual-benchmarks) for inspection. The supplied stills are reference material only. The [file manifest](public/asset-manifest.json) identifies the files already shipped. The table below tracks the missing work. Transfer targets are provisional compressed MiB per active pack. Higher mips and optional voices can stream after the first playable view. These sizes are planning limits, with the 12 MiB initial load goal covering the entire first ride.

| Needed by | Asset and reference | Current source or fallback | Acquisition, rights and cost status | Target |
| --- | --- | --- | --- | --- |
| M2 | Rock shelf, deck, abutments and rails for R2, R4 and R8 | Original Sculta designs in models, extend the bridge with exposed supports | Author in project, no purchase. Inspect landings, clearance and deck joints. | 0.6 MiB |
| M3 | Nomad hard points, tire section and fork travel | Existing motorcycle GLBs and geometry table | Measure the existing designs first. Track fictional estimates separately. Original work, no purchase. | 0.1 MiB data |
| M4 | World-fixed basin and erosion masks for R3 and R7 | Existing heightfield and [terrain credits](public/notices/terrain.txt) | Recheck dataset terms for any new tile set. Keep current credited survey as fallback. No additional cost approved. | 3 MiB regional |
| M5 | Rock, asphalt, shoulder aggregate and snow for R1–R5 | Current licensed PBR maps and original procedural material layers | Extend clearable scans with new roughness and wear masks. Check redistribution for each new scan before use. Seek CC0 first. | 3 MiB shared |
| M5 | Bark, moss, roots, ferns, birch and fir for R6 and R1 | Existing conifer textures and generated branches | Old-growth scans and understory still needed. Seek CC0 or game redistribution rights including transformed geometry and textures. Price unknown. | 4 MiB regional |
| M5 | Wet road, waterfall, marine cloud and river for R3, R7 and R8 | Current lake, spray and sky shaders | Develop original masks and flow fields. No external purchase. Inspect beams, banks and reflections in motion. | 0.8 MiB regional |
| M6 | Cockpit, controls, luggage, wheel and body detail for R1–R5 | Original Nomad, Atlas and Vortex scripts with separately pivoted parts | Prefer authored detail. Any professional replacement requires documented redistribution rights for its GLB and maps. Price unknown. | 2 MiB per selected bike |
| M6 | Hands, articulated jacket, boots, helmet and rider | CC0 Innerscene lower body, custom suit and Sculta equipment | Refit in progress. Two articulating fingers per hand. Review extreme positions and secondary motion. Original additions, no purchase. | 2.5 MiB shared |
| M7 | Parallel-twin intake, exhaust, shifts, wind, tires and deck joints | Current synthesis and procedural ambience | Missing isolated stems with game reuse rights. No recording from the supplied videos enters the game. Price unknown. Continue with synthesis while sourcing. | 3 MiB optional audio |

Before importing any replacement, record its author, origin, license proof, attribution, conversion settings, exact cost, hash, compressed size and decoded budget. Confirm motion, pivot or deformation and inspect it under two light conditions. No purchases or external publishing are authorized by this register.

![Rendered components](previews/library.jpg)

## Editable Sculta assets

The build uses the [official Sculta repository](https://github.com/wrong-nebula/sculta), its npm package `sculta-3d` and the [Sculta-Pipe modeling language](https://github.com/wrong-nebula/sculta/blob/main/docs/reference/language-and-formats.md). The lockfile pins the version used. The engine runs locally through WebAssembly during modeling. No Blender installation is required.

| Edit or inspect | Location |
| --- | --- |
| Parametric designs for six bikes, guardrail, chevron, bridge, tunnel gallery, lamp, chalet, helmet, sleeves, armour and chain link | [tools/design.mjs](tools/design.mjs) |
| Vortex and Nomad bodywork, controls and exhaust | [Sculta geometry](tools/motorcycle.mjs) · [Component occlusion](tools/component-occlusion.mjs) · [Three.js finishes](src/finishes.ts) |
| Atlas 1250 bodywork, boxer engine, controls, wheels and luggage | [Sculta geometry](tools/atlas.mjs) · [Generated script](models/atlas.pipe) · [GLB](public/assets/atlas.glb) · [Inspection](docs/benchmarks/m6-atlas/README.md) |
| Paired renders in the Alpine scene | [Compare both bikes](docs/benchmarks/m6-02/compare.html) · [Rebuild and checks](docs/benchmarks/m6-02/README.md) |
| Rider source and skinning pipeline | [CC0 source](models/rider-source.glb) · [rig generator](tools/rig.mjs) · [garment patterns](tools/garments.mjs) · [runtime animation](src/rider.ts) |
| Independent assembly sources | [models](models/) |
| Vortex part scripts and numeric mounting offsets | [models/parts](models/parts/) |
| Runtime models, rider and textures | [public/assets](public/assets/) |
| 15 separately loadable mechanical GLBs | [public/assets/parts](public/assets/parts/) |
| Studio previews, in-game views and component sheet | [previews](previews/) |
| File hashes, provenance, licences and attribution | [public/asset-manifest.json](public/asset-manifest.json) |

Edit the parametric designs and run `npm run models` for a complete rebuild. To directly edit a top-level `.pipe` file and retain those edits, run `npm run export`. Running `models` again overwrites the top-level scripts from the generator. The 15 component scripts are extracted afresh from `vortex.pipe` during export. Make a separate copy to customize a standalone component.

To check an individual design, run `npx sculta-3d eval --scene --out sample.glb --render sample.png` with the contents of a script on standard input. For example on PowerShell, use `Get-Content -Raw models/parts/frame.pipe | npx.cmd sculta-3d eval --scene --out sample.glb --render sample.png`. Studio exports use the design's global coordinates. The project exporter additionally sets pivots, batches primitives and applies compression.

Sculta sources use millimetres, X across the bike, Y forward and Z up. GLB uses metres, X across, Y up and negative Z forward. The exporter expands reused mesh transforms before joining by material inside each moving group. `steer → slider → front` and `swing → rear` preserve steering, front compression and swingarm movement. The wheel axles rotate on local X. The stand, clutch lever, front brake lever and damper pivot independently. A separate Sculta chain link is instanced along each bike's drive path at runtime. Standalone parts use local pivots with original placements in the root node's `mountMetres` extras and [pivots.json](models/parts/pivots.json).

The Atlas, Vortex and Nomad have independent throttle, rear brake and shift pivots. On the Atlas, `leftCase` and `rightCase` have separate mount origins. The Garage hides or shows the pair while leaving the racks fitted. The standalone Vortex handlebars retain the levers and throttle. The frame retains both pedals. Reassemble a part by applying its mount offset once to its root. The child pivots are already relative to the mount. For all three bikes the exporter bakes 64 visibility samples into normalized vertex colors within each rigid group, excluding optics and lights.

The models are original game designs. Their dimensions and mechanical clearances are visual approximations. The six bikes share some running gear and design elements. The rear damper uses a fixed motion ratio. Chain travel follows rear wheel angle with an approximate link pitch. Individual rollers and chain slack are outside the simulation.

## Rider and equipment

![Rider wearing the new equipment](docs/benchmarks/m6-rider/poses/pose-atlas-25.jpg)

Run `node tools/rig.mjs` followed by `node tools/manifest.mjs` for a rider-only rebuild. A full model build also exports [the helmet](models/helmet.pipe), [the forearm guards](models/cuffs.pipe) and [the armour](models/armour.pipe) as independent GLBs. The [skinned rider](public/assets/rider.glb) includes these components. Sculta runs offline during the build.

The rig generator retains the licensed lower body and footwear and replaces the welded glove, knee and sleeve areas. The jacket, hands, gloves, trouser panels, boot shafts and buckles use custom weighted geometry. It binds the equipment and clothing to 31 joints using normalized weights with up to four influences per vertex. The resulting meshopt GLB contains 79,144 triangles, inverse bind matrices and a four-second breathing clip. The fabric mesh carries four position and normal morph targets on six sections. The folded hood is visible only on the Atlas. [Cloth motion](src/rider-cloth.ts) controls air pressure, two ripple phases and inertia. The browser synthesizes riding poses from the simulation. The riding motions require the runtime controller. The GLB by itself plays only the idle take.

The [gear shader](src/rider-materials.ts) uses pattern coordinates and bind-space positions to keep the suit panels and pinstripes attached to the fabric. Paint selection also changes the rider's accent colour. The helmet visor, fasteners, leather, fabric and rubber have separate material responses. In the two onboard views, the arms and gloves keep the live skeleton while the rest of the rider is hidden to keep the camera clear.

[Compare the rider](docs/benchmarks/m6-02/compare.html#rider) or [inspect the 432 poses and timing data](docs/benchmarks/m6-rider/README.md). The Atlas uses the peaked helmet and lighter jacket. The index and middle fingers on each hand move with the levers. The other fingers follow the palm.

## External assets

- [Innerscene's helmeted motorcyclist](https://www.innerscene.com/tools/library/3d-parts/motorcyclist-in-sport-crouch-helmet-and-jacket-8e483cf6) is a CC0 posed model. The unmodified source lives in `models/rider-source.glb` so the rig can be rebuilt without another download.
- [Rubberduck's photographed conifers](https://opengameart.org/content/high-res-tree-textures) are CC0. The runtime uses the 1K tree collection converted to WebP and crops several trees in the vertex shader.
- [Poly Haven's CC0 library](https://polyhaven.com/license) supplies both Qwantani skies, asphalt colour/roughness/normal, grass, gravel and cliff maps. The project also uses offline renders of [Grass Medium 01](https://polyhaven.com/a/grass_medium_01) and [Island Tree 01](https://polyhaven.com/a/island_tree_01). The manifest links individual originals and credits their artists.
- `public/assets/pavement.webp` is an original linear data texture generated by `npm run assets:pavement` from `tools/pavement-map.mjs`. Red holds fractures, green holds sealant and blue holds replacement asphalt. The 768 × 3072 lossless WebP covers 12 × 48 m. Keep it out of sRGB conversion.
- [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) supplied the Mont Blanc elevation field. Europe terrain data produced using Copernicus data and information funded by the European Union - EU-DEM layers. See the [terrain credit](public/notices/terrain.txt) and [provider attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). The route and lake are fictional. The build modifies drainage, scale and relief.
- The rock surfaces use [Quarry Wall 02](https://polyhaven.com/a/quarry_wall_02) by Dimitrios Savva and [Cliff Side](https://polyhaven.com/a/cliff_side) by James Ray Cock, Jenelle van Heerden and Dario Barresi. Both sets are CC0, reduced to 1K WebP diffuse and OpenGL normal maps. The CC0 branch atlas combines the twig colour and opacity maps from [Fir Tree 01](https://polyhaven.com/a/fir_tree_01) by Rob Tuytel and Rico Cilliers. The Cliff Side and Fir Tree 01 textures came from the supplied Jeep Pass folder. The old Alps Field and Lago d’Isola panoramas are retained for historical asset provenance. The renderer never loads them.
- Inter and Barlow Condensed are bundled under SIL OFL 1.1. Lucide includes ISC and MIT notices. Copies are in [public/notices](public/notices/).

The prebuilt game needs no access to third-party hosts. Optional source processing uses `node tools/materials.mjs` for the Poly Haven texture set and `node tools/foliage.mjs` with the development server running for the plant captures. They cache source files in the ignored `.source` directory. Refresh the manifest with `node tools/manifest.mjs` after replacing an asset. The asset loader expects meshopt-compressed or ordinary GLB models with matching rig names and material slots.

## Rebuilding the elevation data

The checked-in `public/assets/massif.webp` contains numeric data. Keep it lossless, with colour conversion disabled. To regenerate it from the 36 zoom-12 Terrarium tiles with Node and curl installed, run `npm run relief`. The script uses the local `.source/terrarium` cache after the first download. It enhances high-frequency detail, estimates horizon occlusion in twelve directions and checks the encoded data byte for byte. The game itself makes no tile requests.

## Development references

The four supplied clips guided sound, rider-camera framing, tire traces, dust, water and light. The game uses original scene code and includes no reference footage or soundtrack. Jeep Pass inspired the elevation treatment and Watershed informed the layers of ridges, water and forest. The game generates audio from the simulated state.

[Engine Audio](https://github.com/markeasting/engine-audio/blob/HEAD/src/Engine.ts) informed the separate throttle and RPM responses. [Engine Sim](https://github.com/ange-yaghi/engine-sim/blob/master/src/synthesizer.cpp) informed the use of filtering and acoustic response. The firing intervals of the optional 900 profile follow the [270° twin layout](https://www.triumphmotorcycles.com/motorcycles/classic/bonneville-scrambler-900/specification). This is an original approximation of that engine character. [Horizon Drive](https://github.com/vuyp/horizon-drive) and [Three.js Water Pro](https://www.threejswaterpro.com/) were visual references for roadside depth and water highlights.
