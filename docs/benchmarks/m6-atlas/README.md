# Atlas 1250 · M6.3

[Compare eight views](../m6-02/compare.html) · [Sculta generator](../../../tools/atlas.mjs) · [Model script](../../../models/atlas.pipe) · [Game GLB](../../../public/assets/atlas.glb)

The R5 front view guided the beak, screen, lighting, cylinders, crash bars and cases. The R1 rear view guided the rack silhouette, exposed exhaust, rear light and tread. These are in-game bike studies. Both scene approvals remain open.

| Red Canyon with cases | Nordic Winter with bare racks |
| --- | --- |
| ![Atlas off the road in Red Canyon](field/canyon-detail.jpg) | ![Atlas on snow in Nordic Winter](field/winter-detail.jpg) |
| [Garage](field/canyon-garage.jpg) · [Rider](field/canyon-rider.jpg) · [Chase](field/canyon-chase.jpg) | [Garage](field/winter-garage.jpg) · [Rider](field/winter-rider.jpg) · [Chase](field/winter-chase.jpg) |

## Inspection list

- [x] Reshape the tank and seat, add a raised twin projector mask, curved screen and wraparound handguards. Inspect the front [before](before/atlas-front.jpg) and [after](after/atlas-front.jpg).
- [x] Fit opposed cylinder heads, bent headers, a high silencer, tubular protection and vented skid plate. Check the [profile](after/atlas-profile.jpg) and [rear](after/atlas-tail.jpg) with the cases fitted.
- [x] Keep the original 314 mm wheel radii. Add 40 crossed spokes and 192 tread blocks per wheel. Inspect the [winter tire and empty rack](field/winter-detail.jpg).
- [x] Give the throttle, levers and pedals independent pivots. Mount the TFT on the body so it stays put as the bars turn. Compare the cockpit [before](before/atlas-cockpit.jpg), [after](after/atlas-cockpit.jpg) and [during steering](after/atlas-bars.jpg).
- [x] Make both cases removable together in **Garage → Atlas 1250 → Side panniers**. Keep the [rack](after/atlas-rack.jpg) and save the setting. Check that other bikes hide this option.
- [x] Follow surface state with the Road / Trail readout. Vary tire residue with movement and weather. Inspect [rain](after/atlas-rain.jpg) and [sunset](after/atlas-sunset.jpg).
- [ ] Check hose movement and clearances at full lock, glove and lever contact, shoulder articulation and mirror occlusion. Refine welds, rubber, leather and heat tint under changing light.
- [ ] Decide how fitted luggage should affect clearance and handling. The current cases, tire residue and surface readout are cosmetic. The shared rider rig and physics are unchanged.
- [ ] Repeat the R1 and R5 approaches in their intended lighting and terrain with matching camera paths. Check the headlight sweep on snow and dust persistence as the rear tire rejoins pavement.

## Checks

[Field results](field/field.json) cover two short rides. In Red Canyon the loaded bike reached 8.31 m from the route center on dirt. In Nordic Winter the cases stayed off across a reload. Both runs registered tire residue, a body-mounted display, zero collisions and no browser errors. These checks do not measure impact behavior.

[74 unit tests](checks/unit-results.json) · [432 pose samples across the bikes](checks/sweep.json) · [Atlas pose](checks/pose-atlas-25.jpg) · [Desktop and touch production checks](checks/production-check.json)

The GLB grew from 582,908 to 1,386,316 bytes, an increase of 803,408 bytes. It contains 108,670 triangles. The [scene review](after/review.json) also counts runtime geometry such as the display.

## Frame pacing

Single local Edge runs on the Alpine route using a 60 FPS limit, 1920 × 1080 and fixed scale 1. Each 24 s run includes 5 s of warm-up. The table reports the remaining 19 s. Compare the [original report](original-timing/report.json) and [updated report](timing/report.json).

| View | Mean FPS before → after | Frame interval p95 before → after | Main GPU p95 before → after | Worst updated interval |
| --- | ---: | ---: | ---: | ---: |
| Chase | 59.94 → 60.00 | 20.9 → 20.9 ms | 12.69 → 13.88 ms | 21.0 ms |
| Cockpit | 60.00 → 60.00 | 20.9 → 20.9 ms | 12.43 → 13.28 ms | 29.6 ms |

Neither updated run exceeded 33 ms after warm-up. Chase had a 34.8 ms startup frame. The p95 goal is 18 ms and remains open. Recheck on a physical 60 Hz display and on longer rides before drawing conclusions about smoothness.

## Reproduce

Run `node tools/design.mjs`, `node tools/export.mjs atlas` and `node tools/manifest.mjs` after changing the generator. The design step regenerates all top-level model scripts. To preserve a hand-edited Atlas script, skip the design step. Run `npm run check:atlas` for fresh review images, field checks, poses and timings under `.source/runs/`. The archived comparisons stay unchanged.
