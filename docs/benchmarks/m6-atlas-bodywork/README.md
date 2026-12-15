# Atlas 1250 · Fairing, protection and luggage

[Compare eight gameplay views](compare.html#front) · [Canyon, loaded](canyon-detail.jpg) · [Winter, cases removed](winter-detail.jpg)

## Reference study

I inspected the two supplied bikes in side and opposing three-quarter views under common lighting and checked the transformed bounds, material splits, mesh hierarchy and alternate exports. The measurements below describe those files. Triangle counts are sums of mesh definitions. The supplied models, textures and brand graphics stay outside the project.

| Model | Width × height × length in metres | Triangles | Materials | What stood out |
| --- | --- | ---: | ---: | --- |
| Africa Twin, supplied GLB | 0.913 × 1.383 × 2.228 | 253,901 | 55 | Tall nose with short lower overhang, dark recesses, blade-like fork shrouds, folded aluminium cases |
| Streetfighter V4 S, supplied GLB | 0.894 × 1.203 × 2.134 | 101,989 | 42 | Compact headlight tucked under a brow, distinct brake carrier and rim markings, negative space between cast spokes |
| Atlas before, including cases | 0.963 × 1.396 × 2.201 | 109,950 | 26 | Closely matched outer envelope, exposed gap beneath screen, long beak, isolated paint panels, flat case flanks |

**Front silhouette.** On the adventure reference, the visual line of the tank rises toward the screen and returns sharply down the outside of the radiator. Its dark openings keep the broad front from looking solid. The old Atlas had a rectangular light block, a horizontal shelf beneath it and a gap between the shell and glazing. The new Sculta sections carry the shoulders into raised brows, with a dark centre tower and separate projector surrounds. The lower tip ends 67 mm farther back. The narrow rail crosses above the beak, loops past the intake lips and returns to the existing boxer protection. The Atlas keeps its opposed heads, twin auxiliary lights, crest, seat, steering pivot and wheelbase.

**Side and rear.** The reference carries a colour break across multiple surfaces and exposes small strips of different finishes around larger shapes. The Atlas uses a swept player-colour shoulder, a configurable pale stripe, a red pin line and a second return at the radiator duct. The first build put the luggage badge too close to the upper reinforcement. The second centred it between tapered pressings and added a dark insert on each moving fork guard to retain contrast in sun. Each case owns its returns and corner protection. Removing the cases leaves the carrier, exhaust and grab rails in place.

**Wheels.** The road bike study suggested using the narrow edges of the castings to catch light. Five cast-wheel bikes now have an exposed metal facet following each spoke. The Atlas keeps crossed wire wheels. All six bikes gained paired rim marks, seven carrier fasteners per disc, open bobbins and recessed spindle ends. The marks rotate with the wheel. The axle cups, lower armour and mudguard move with the slider. Contact radius and grip, lever and foot positions are unchanged.

## Checks

- The packed Atlas is **109,446 triangles and 1,487,088 bytes**, down 504 triangles and up 11,904 bytes. Runtime counts in the review camera changed from 111,168 to 110,664 triangles and 130 to 129 meshes. Shorter internal grip geometry, a simpler hidden hub flange and an eight-sided spring wire kept the model within its existing limits. Material batching, clear coat, surface wetness, wheel deposits and flexible hoses use the existing Three.js path.
- [Packed model checks](../../../tests/models.test.ts) sample the painted slider vertices against fixed nose, rail and body triangles at 13 steering angles over ±0.47 radians and four fork positions from −43 to +78 mm. The closest recorded sample was about 38 mm beneath the nose. The test requires 20 mm. These samples do not rule out every edge crossing or rider contact.
- Headless Edge passed 432 steering and control poses across six bikes. The canyon and winter tests exercised case removal, the fixed TFT and dirt and snow accumulation. The matched views include the cockpit and lowered sun. Shoulder and knee clearance at extreme poses remains open.
- Fixed 1920 × 1080, AMD Radeon Graphics, headless Edge, Alpine Pass, panniers fitted, 24 seconds per run with the first five seconds excluded. The [first run](report.json) averaged 53.7 fps in chase and 60.0 fps in cockpit, with 27.9 and 20.9 ms p95 respectively. An [isolated chase repeat](repeat.json) averaged 60.0 fps with 20.9 ms p95. Both miss the 18 ms target. There is no matched timing baseline for attributing a performance change to this model.

## Regenerate

Run these commands from the repository root. The editable sources are [Atlas](../../../tools/atlas.mjs), [shared details](../../../tools/motorcycle.mjs) and [bike assembly](../../../tools/design.mjs). Neither a reference file nor Blender is needed.

```sh
node tools/design.mjs --bikes
node tools/export.mjs atlas vortex spectre phantom monarch nomad
node tools/parts.mjs
node tools/sheet.mjs
node tools/manifest.mjs
npm run build:benchmark
node tools/bike-review.mjs --atlas
node tools/bike-review.mjs
node tools/atlas-check.mjs
node tools/poses.mjs --preview
node tools/benchmark.mjs atlas-fixed atlasCockpit-fixed
```
