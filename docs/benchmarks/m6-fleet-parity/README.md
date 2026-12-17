# Six-bike detail pass · M6.3 / M6.4

Atlas 1250 is the reference for the level of close-up work, not a parts donor
for the sport, roadster, naked or cruiser bikes. Preserve each bike's
silhouette, controls, wheelbase, engine and rider contact. The benchmark
for parity is comparable clarity and coherent motion in game; the triangle
count is a cost, not a target or visual quality score.

## Per-bike evidence

[Matched before/after studio board](../m6-fleet-models/before-after.jpg) · [Six-bike lineup](../m6-fleet-models/lineup.jpg) · [Measurement method and digests](../m6-fleet-models/README.md)

Baseline is the committed asset set at `6320127`. Cost is **triangles /
glTF primitives / packed bytes** decoded from each GLB. An arrow records the
candidate integrated for the original fleet pass at `8cc2624`. The subsequent
[Atlas rear-shock mount correction](../m6-atlas-rear-shock/README.md) tracks its
own model cost and checks. Primitives are not live draw calls. Earlier
comparisons predate this fleet pass.

| Bike | Editable source | Baseline → integrated cost | Comparison / checks | Status or next specific check |
| --- | --- | ---: | --- | --- |
| Atlas 1250 | [Sculta](../../../models/atlas.pipe), [Atlas generator](../../../tools/atlas.mjs) | 108,110 / 104 / 1,469,240 (unchanged) | [Atlas bodywork comparison](../m6-atlas-bodywork/compare.html#front); [270-pose clearance](../m6-atlas-clearance/README.md) | Reference. Retains removable cases, boxer detail, projector housings and moving guards. Review the rider at both locks in motion. |
| Vortex R1000 | [Sculta](../../../models/vortex.pipe), [Vortex generator](../../../tools/vortex-detail.mjs) | 99,498 / 83 / 1,180,644 → 103,440 / 83 / 1,229,900 | [Street detail checks](../../../tests/street-details.test.ts); [hose checks](../../../tests/hydraulics.test.ts) | Integrated: tapered four-beam cowl, open ram-air duct, split winglets, brake detail, reservoir and TFT surround. Check rider view through full fork travel. |
| Nomad 650 | [Sculta](../../../models/nomad.pipe), [Nomad generator](../../../tools/nomad-detail.mjs) | 96,854 / 82 / 1,158,644 → 108,602 / 83 / 1,269,804 | [Street detail checks](../../../tests/street-details.test.ts); [hose checks](../../../tests/hydraulics.test.ts) | Integrated: round headlamp with stacked projectors, bullet signal hardware, instrument bezel, finned cover, contoured knee pads and vented exhaust guards. Review polished edges and lever motion in wet light. |
| Spectre V4 | [Sculta](../../../models/spectre.pipe), [Spectre generator](../../../tools/spectre.mjs) | 66,890 / 65 / 593,768 → 102,322 / 83 / 1,194,132 | [Packed detail checks](../../../tests/spectre-details.test.ts); [V4 dashboard](../../../tests/spectre-instrument.test.ts); [hose checks](../../../tests/hydraulics.test.ts) | Integrated: projector nose, ram-air throat, screen, winglets, stepped radiator exits, two-bank headers and V4-specific live dash. Synthetic chassis checks found no new affected rider contact poses; review the pre-existing heel/peg contact and moving sleeve and boot clearance in-game. |
| Phantom 900 | [Sculta](../../../models/phantom.pipe), [Phantom generator](../../../tools/phantom.mjs) | 63,906 / 65 / 562,016 → 90,674 / 87 / 1,150,716 | [Model, lights and fork clearance](../../../tests/phantom-model.test.ts); [onboard visibility](../../../tests/fleet-visibility.test.ts) | Integrated: stepped tank and tail, exposed three-primary exhaust, inset projectors and indicators, instrument housing and moving controls. The sampled wheel/fork gap passed; wet and dry chase and cockpit views remain open. |
| Monarch 1800 | [Sculta](../../../models/monarch.pipe), [Monarch generator](../../../tools/monarch.mjs) | 64,718 / 62 / 566,228 → 83,974 / 69 / 801,836 | [Onboard visibility](../../../tests/fleet-visibility.test.ts); [hose checks](../../../tests/hydraulics.test.ts) | Integrated: twin-projector cruiser nose, detailed V-twin, recessed silencers, stitched seat, fenders and shaped dashboard bezel. Baseline knee contacts still need live review. |

### Packed cost and checks

All six pass the [packed asset inspector](../../../tools/fleet-studio/inspect.mjs)
against the final manifest. Each is below 110,000 triangles and 2 MiB. The
six files together grew from 5,530,540 to 7,115,628 packed bytes, a 1.51 MiB
increase before transfer or decode. The loader fetches all six today, so defer
unselected bike packs when addressing the startup budget. This table does
not measure frame time, GPU memory, or first-ride latency.

### Visibility and rider contact

The [studio report](../m6-fleet-models/README.md) includes nine matched dry
views per bike and checks the loaded, packed files against the original
rig transforms. The [cockpit test](../../../tests/fleet-visibility.test.ts)
checked 23 synthetic poses per bike in both onboard camera modes. None of
the five updated bikes blocked a sampled instrument or near-camera ray.
The Atlas reference still has its prior right-edge display occlusion at
full left lock, with the centre visible. The fixed-body audit found no
new shoulder, knee, wrist or ankle contact pose on the five updates in
those samples. Existing contacts, moving instruments in gameplay, rain
and on-road rider motion are outside the studio comparison.

### Shared finishes

The [model loader](../../../src/assets.ts) applies the close-up paint, brushed
metal and rubber treatments to all six bikes, while Atlas retains its separate
trail-residue controls. The [test](../../../tests/fleet-finishes.test.ts)
passed for all six model IDs and checks that non-bike scenery does not pick up
that treatment. This is a loader test with mocked assets, not a measurement
of wet or dry lighting in-game.

### Repeatable sign-off

1. Compare the exact base and candidate assets with matched camera, lighting,
   settings and scale: front and rear three-quarter, side, cockpit and chase.
   Inspect lights, hoses, controls, material breaks, shock, brakes and panels.
2. Run [packed-model checks](../../../tests/models.test.ts),
   [hose checks](../../../tests/hydraulics.test.ts) and
   [rider fit](../../../tests/rider-fit.test.ts) with the locked dependencies.
   The Atlas, Vortex and Nomad packed line tests currently sample 121 combined
   steering/fork positions for each of four routes and check fittings, bend
   and length. These are sampled paths, not a collision solver.
3. Review the actual rides from cockpit and chase in sun and wet light,
   including both steering locks, full fork travel and a turn under load.
   Record actual platform, settings and missed captures. Keep under the
   established 110,000-triangle and 2 MiB per-bike targets where possible.
   Validate physical-device timing separately.

Close-up studio render comparisons, pose tests, and packed assets do not pass
a scene review. All eight environment studies still have their own gates.
