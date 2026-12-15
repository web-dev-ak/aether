# Forest floor and regional vegetation

[Compare eight views](compare.html) · [Original camera positions](before/report.json) · [Revised cameras and ride](after/report.json) · [Timing](timing.json)

## What to inspect

The pairs use Endless Journey, seed 8347291, clear weather, Atlas 1250, quality 2 and a fixed 1600 × 900 buffer. Camera positions match across all eight pairs. Seven are close inspection views. The forest at 655 m uses the chase camera.

| View | Change | Additional draw calls |
| --- | --- | ---: |
| [Old growth at 586 m](compare.html#roots) | Follow the bark down into the branching roots under the canopy. | 4 |
| [Fallen trunk at 608 m](compare.html#log) | Inspect the broken branches, shadow and ground contact down the slope. | 5 |
| [Chase at 655 m](compare.html#wood) | Look at the exposed trunks on the left and the soft edge of the gravel. | 5 |
| [Plains at 1,370 m](compare.html#plains) | Taller seed heads rise over the grass in irregular groups. | 1 |
| [Canyon at 2,110 m](compare.html#mesa) | Tapered desert leaves, broken rock at the boulder bases and a wider dusty verge. | 3 |
| [Autumn at 3,424 m](compare.html#autumn) | Look for warm litter at the tree base behind the rail. | 4 |
| [Ghats at 7,370 m](compare.html#ghats) | Folded green leaves and lower light under the crowns. | 5 |
| [Moor at 8,120 m](compare.html#moor) | Purple flowering spikes grow in patches in the open grass. | 2 |

## Placement and cost

The worker samples roots and fallen trunks against the terrain triangles. It checks standing tree clearance within the tile after planting. Fallen trunks start at least two metres outside the road edge. An elongated collision shape follows each trunk and its rounded ends. Leaves, exposed roots and loose chips have no separate collision. Large standing trunks and boulders retain their existing contacts.

Medium and high settings have the same log positions. Medium drops secondary roots and some primary roots. Low skips the new timber, its colliders, the small rock fragments and the extra plant meshes. Reduced rendering shortens the timber draw range from 115 m to 60 m and skips its cast shadows. The new bark textures total 47,622 bytes compressed.

In the 102 km/h cruise check from 657 m to 837 m, 982 animation callbacks covered one origin shift with zero missing terrain samples, collisions or saturated close-tree batches. Both 1080p timing runs in headless Edge on AMD Radeon Graphics averaged 60 FPS at the 60 FPS cap. Each recorded 1,140 measured intervals after warm-up. Frame p95 stayed at 20.9 ms, above the 18 ms target. No interval exceeded 33 ms.

## Repeat the checks

- Run `npm run check:verge` for the screenshots and ride. New output goes under `.source/runs`.
- Run `node tools/benchmark.mjs journey-fixed forest-adaptive` after building the benchmark for the two 24 s timing runs.
- Run `npm test` for placement, collision, terrain and transfer checks.
- Run `npm run check:tracker` for all comparison views and zoom controls.

The close-ups still show angular leaves and repeated bark in places. Tree clearance is local to each tile. Regional plant geometry is procedural. Further work includes leaf transmission, botanical variation, and rock faces with ledges that continue into the hillside.
