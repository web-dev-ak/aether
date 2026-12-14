# M0.6 · Comparison shot register

All eight finished locations are **missing**. These are current visual controls, each linked to the supplied target through the [viewer](../../../REALISM_PLAN.html#eight-visual-benchmarks). Preserve them when replacing the generator. No new scene has passed review.

## How to reproduce the controls

Use seed 8347291, a fresh profile, 1536 × 864 and the original station coordinates from [highlands.mjs](../../../tools/highlands.mjs). Start the Vite dev server and run `npm.cmd run test:highlands`. The runner sets the view instantly and waits for worker sections to arrive. Compare composition using the archived frames, allowing for weather motion and resolution differences. The [source identities](controls.json) include every protected preview hash.

For live comparisons use the [approach input](approach.json) at 120 simulation ticks per second with automatic gears. Record camera, biome, hour and weather before playback. Start at least 100 station units before a legacy anchor where possible, or start at zero for early anchors. Continue through the bend for at least 20 seconds. At the final landmark add a return pass, stop and look back. Keep the full-sized reference and gameplay take separately labelled. The current benchmark runner drives the default Alpine and Fjord starts. Region-specific moving captures need the corresponding authored route and camera before acceptance.

| Study | Existing frame | Legacy starting view and settings | Live input and camera to register on the finished route | Missing evidence |
| --- | --- | --- | --- | --- |
| R1 | [Winter](../../../previews/range-winter.jpg) | Winter 8, s 0, 16.5 h, chase 0 | Atlas close chase, approach, then manual packed-to-loose strip, stop and return | Plow ridges, headlight and coupled tire paths |
| R2 | [Coast](../../../previews/range-coast.jpg) | Coast 4, s 50, 13.5 h, chase 0, yaw −0.39 | Vortex close chase, two bends and a right glance, sun low over water | Road on layered cliff spurs and low-sun response |
| R3 | [Cockpit](../../../previews/range-bend.jpg) | Alpine 0, s 148, 17.7 h, rider 2 | Vortex rider view, approach, change gear and pass a post as rain clears | Independent rear views, wet glass and falls |
| R4 | [Bridge](../../../previews/range-bridge.jpg) | Alpine 0, s 1230, 17.3 h, chase 0, yaw −0.75 | Vortex chase entering at a constant speed, reverse view beyond deck | Open arch, actual tire events and supports |
| R5 | [Mesa](../../../previews/range-mesa.jpg) | Canyon 7, s 60, 17.4 h, chase 0 | Atlas front three-quarter replay, use the loose shoulder and return to asphalt | Layered geology and local dust response |
| R6 | [Mist](../../../previews/range-mist.jpg) | Alpine 0, s 2660, 16 h, mist 7, chase 0 | Nomad centered chase, two bends into the canopy, stop near a root and orbit | Old-growth canopy, undergrowth and occluded light |
| R7 | [Lake](../../../previews/range-lake.jpg) | Alpine 0, s 0, 17.7 h, chase 0, yaw −0.92, pitch −0.053 | Nomad high wide chase, follow three marked bends downhill and look back | Treeless valley, connected channels and road |
| R8 | [Shore](../../../previews/range-shore.jpg) | Fjord 11, s 265, 16.55 h, chase 0, yaw −1.19, pitch 0.02 | Vortex high oblique camera, follow the shelf and return to chase through a cloud gap | Elevated road, marine layer and sea stacks |

The [source register](../../realism/references.json) identifies all eight PNGs and 32 inspection points. The [visual review](../../../REALISM_PLAN.md#visual-review) defines the final verdict. This setup records the starting gap only.
