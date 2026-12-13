# Asset library

![Rendered components](previews/library.jpg)

## Editable Sculta assets

The build uses the [official Sculta repository](https://github.com/wrong-nebula/sculta), its npm package `sculta-3d` and the [Sculta-Pipe modeling language](https://github.com/wrong-nebula/sculta/blob/main/docs/reference/language-and-formats.md). The lockfile pins the version used. The engine runs locally through WebAssembly during modeling. No Blender installation is required.

| Edit or inspect | Location |
| --- | --- |
| Parametric designs for six bikes, guardrail, chevron, bridge, tunnel gallery, lamp, chalet, helmet, sleeves, armour and chain link | [tools/design.mjs](tools/design.mjs) |
| Rider source and skinning pipeline | [CC0 source](models/rider-source.glb) · [rig generator](tools/rig.mjs) · [runtime animation](src/rider.ts) |
| Independent assembly sources | [models](models/) |
| Vortex part scripts and numeric mounting offsets | [models/parts](models/parts/) |
| Runtime models, rider and textures | [public/assets](public/assets/) |
| 15 separately loadable mechanical GLBs | [public/assets/parts](public/assets/parts/) |
| Studio previews, in-game views and component sheet | [previews](previews/) |
| File hashes, provenance, licences and attribution | [public/asset-manifest.json](public/asset-manifest.json) |

Edit the parametric designs and run `npm run models` for a complete rebuild. To directly edit a top-level `.pipe` file and retain those edits, run `npm run export`. Running `models` again overwrites the top-level scripts from the generator. The 15 component scripts are extracted afresh from `vortex.pipe` during export. Make a separate copy to customize a standalone component.

To check an individual design, run `npx sculta-3d eval --scene --out sample.glb --render sample.png` with the contents of a script on standard input. For example on PowerShell, use `Get-Content -Raw models/parts/frame.pipe | npx.cmd sculta-3d eval --scene --out sample.glb --render sample.png`. Studio exports use the design's global coordinates. The project exporter additionally sets pivots, batches primitives and applies compression.

Sculta sources use millimetres, X across the bike, Y forward and Z up. GLB uses metres, X across, Y up and negative Z forward. The exporter expands reused mesh transforms before joining by material inside each moving group. `steer → slider → front` and `swing → rear` preserve steering, front compression and swingarm movement. The wheel axles rotate on local X. The stand, clutch lever, front brake lever and damper pivot independently. A separate Sculta chain link is instanced along each bike's drive path at runtime. Standalone parts use local pivots with original placements in the root node's `mountMetres` extras and [pivots.json](models/parts/pivots.json).

The models are original game designs. Their dimensions and mechanical clearances are visual approximations. The six bikes share some running gear and design elements. The rear damper uses a fixed motion ratio. Chain travel follows rear wheel angle with an approximate link pitch. Individual rollers and chain slack are outside the simulation.

## Rider and equipment

![Rider wearing the new equipment](previews/pose-vortex-18.jpg)

Run `node tools/rig.mjs` followed by `node tools/manifest.mjs` for a rider-only rebuild. A full model build also exports [the helmet](models/helmet.pipe), [the forearm guards](models/cuffs.pipe) and [the armour](models/armour.pipe) as independent GLBs. The [skinned rider](public/assets/rider.glb) includes these components. Sculta runs offline during the build.

The rig generator simplifies the licensed model and replaces the original helmet and connected forearm surfaces. It binds the equipment and clothing to 23 joints using normalized weights with up to four influences per vertex. The resulting meshopt GLB contains 50,439 triangles, inverse bind matrices and a four-second breathing clip. The browser synthesizes riding poses from the simulation. The riding motions require the runtime controller. The GLB by itself plays only the idle take.

The shader uses bind-space positions to keep the suit panels and pinstripes attached to the fabric. Paint selection also changes the rider's accent colour. The helmet visor, fasteners, leather, fabric and rubber have separate material responses. In the two onboard views, the arms and gloves keep the live skeleton while the rest of the rider is hidden to keep the camera clear.

## External assets

- [Innerscene's helmeted motorcyclist](https://www.innerscene.com/tools/library/3d-parts/motorcyclist-in-sport-crouch-helmet-and-jacket-8e483cf6) is a CC0 posed model. The unmodified source lives in `models/rider-source.glb` so the rig can be rebuilt without another download.
- [Rubberduck's photographed conifers](https://opengameart.org/content/high-res-tree-textures) are CC0. The runtime uses the 1K tree collection converted to WebP and crops several trees in the vertex shader.
- [Poly Haven's CC0 library](https://polyhaven.com/license) supplies both Qwantani skies, asphalt colour/roughness/normal, grass, gravel and cliff maps. The project also uses offline renders of [Grass Medium 01](https://polyhaven.com/a/grass_medium_01) and [Island Tree 01](https://polyhaven.com/a/island_tree_01). The manifest links individual originals and credits their artists.
- [Lago d’Isola](https://polyhaven.com/a/lago_disola) and [Alps Field](https://polyhaven.com/a/alps_field) by Andreas Mischok supply the mountain skylines. [Quarry Wall 02](https://polyhaven.com/a/quarry_wall_02) by Dimitrios Savva supplies the additional diffuse and normal maps. These three Poly Haven assets are CC0. The game includes compressed runtime versions. To rebuild the panoramic textures, put the original 4K Radiance HDR files in `.source/lago_disola.hdr` and `.source/alps_field.hdr`, then run `node tools/skylines.mjs`. The two quarry textures use 1K diffuse and OpenGL normal maps transcoded to WebP.
- Inter and Barlow Condensed are bundled under SIL OFL 1.1. Lucide includes ISC and MIT notices. Copies are in [public/notices](public/notices/).

The prebuilt game needs no access to third-party hosts. Optional source processing uses `node tools/materials.mjs` for the Poly Haven texture set and `node tools/foliage.mjs` with the development server running for the plant captures. They cache source files in the ignored `.source` directory. Refresh the manifest with `node tools/manifest.mjs` after replacing an asset. The asset loader expects meshopt-compressed or ordinary GLB models with matching rig names and material slots.

## Development references

The four supplied clips guided sound, rider-camera framing, tire traces, dust, water and light. The footage, soundtrack and reference projects' assets are excluded from the build. The game generates audio from the simulated state.

[Engine Audio](https://github.com/markeasting/engine-audio/blob/HEAD/src/Engine.ts) informed the separate throttle and RPM responses. [Engine Sim](https://github.com/ange-yaghi/engine-sim/blob/master/src/synthesizer.cpp) informed the use of filtering and acoustic response. The firing intervals of the optional 900 profile follow the [270° twin layout](https://www.triumphmotorcycles.com/motorcycles/classic/bonneville-scrambler-900/specification). This is an original approximation of that engine character. [Horizon Drive](https://github.com/vuyp/horizon-drive) and [Three.js Water Pro](https://www.threejswaterpro.com/) were visual references for roadside depth and water highlights.
