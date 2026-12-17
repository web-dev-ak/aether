# AETHER fleet detail pass · M6.3 / M6.4

[View the lineup](lineup.jpg) · [Compare before and after](before-after.jpg) · [Measured results and GLB digests](results.json)

![The six motorcycles rendered at the same studio scale](lineup.jpg)

Original packed geometry from commit `6320127`, compared with the final packed
files. Costs are indexed triangles / glTF primitives / bytes.

| Motorcycle | Original | Updated | Close-up work |
| --- | ---: | ---: | --- |
| Vortex R1000 | 99,498 / 83 / 1,180,644 | 103,440 / 83 / 1,229,900 | Recessed twin projectors, open intake, textured vents, fasteners and brake-side controls. |
| Spectre V4 | 66,890 / 65 / 593,768 | 102,322 / 83 / 1,194,132 | Clear fairing surfaces, winglets and windscreen, recessed lights, tank pads and a fitted V4 exhaust shield. |
| Atlas 1250 | 108,110 / 104 / 1,469,240 | 108,110 / 104 / 1,469,240 | Unchanged reference: removable cases, layered boxer heads and stacked optics. |
| Nomad 650 | 96,854 / 82 / 1,158,644 | 108,602 / 83 / 1,269,804 | Layered round lamp, tailored radiator surround, tank and shock-side details, stitched saddle. |
| Phantom 900 | 63,906 / 65 / 562,016 | 90,674 / 87 / 1,150,716 | Naked-bike twin optics, inline-three headers, shaped tail, layered radiator and rearset details. |
| Monarch 1800 | 64,718 / 62 / 566,228 | 83,974 / 69 / 801,836 | Twin-projector round lamp, exposed V-twin, layered exhaust, cruiser trim and deforming fork lines. |

Atlas is the unchanged visual reference. The five other assemblies get details
specific to their design rather than copies of Atlas equipment. All six share the
game's paint, brushed-metal and rubber finish path; the studio comparison below
uses identical dry lighting to show the difference in the actual packed geometry.

## Studio and geometry checks

Nine matched views per model: front and rear three-quarter, side profile, nose,
engine, tail, controls and both steering locks. Lighting, fill, paint color and
camera scale are held fixed in each pair. The fork and steering equipment move
in the lock poses. Chromium with SwiftShader rendered the game's GLBs directly
through Three.js and Meshopt. The gallery is not a road scene or a performance
benchmark; it does not include live instruments, mirrors, weather or rider.

The GLBs load with valid indexed triangles and finite normals; the check compares
anchors to the original translations, orientation, scale and parentage. Results
record packed bytes, triangles and glTF material primitives. A packed primitive
is not a measured in-game draw call. Every bike stays below 110,000 triangles and
2 MiB. Triangle count is a cost, not a quality score.

The [cockpit test](../../../tests/fleet-visibility.test.ts) uses the actual in-game
rig and rider/handlebar camera definitions in 23 synthetic poses per bike, with
both full locks, braking, launch, fork travel and moving lean. In each camera
mode, it sends 207 rays to each display and 207 through the first slice of the
camera view. The five updated bikes had no blocked display sample or near-plane
hit. The Atlas reference retains its existing partial right-edge display
occlusion at full left lock (24/207 rays per camera); its display centre and all
near-plane samples were clear. The test checks that this known issue does not get
worse. This is a sampled visibility test, not a continuous rider or camera
collision guarantee. A separate skinned-surface audit checked the fixed
body against shoulders, knees, wrists and ankles across the same 23 sampled
poses. None of the five updated models added a pose that contacted the fixed
body at a previously clear site. Existing intersections and intended contact
surfaces still need the broader rider-fit and motion review; this is a
contact/no-contact comparison, not a measure of penetration depth.

## Reproduce

From the repository root, with locked dependencies and a Playwright Chromium
browser installed:

```sh
npm test -- tests/models.test.ts tests/fleet-visibility.test.ts tests/hydraulics.test.ts tests/rider-fit.test.ts
node tools/fleet-studio/inspect.mjs
node tools/fleet-studio/capture.mjs
```

To reproduce the earlier captures, run the capture script with the
`public/assets` directory from commit `6320127` as its first argument. The
inspector can compare its pivots against those same baseline files when
`AETHER_FLEET_BASELINE` points there. Captures go in unique `.source/runs/`
directories. Use `PW_SOFTWARE_WEBGL=1` for software fallback only. Continue
reviewing actual cockpit and chase motion in dry and wet light on physical
hardware; this pass does not close those gates.
