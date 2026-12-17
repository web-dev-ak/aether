# Atlas rear-shock mounts · M6.3

The Atlas 1250's upper rear-shock eye looked like it was floating. The
packed model had both eye rings, but no clevis tying either eye to the frame
or swingarm. The old visual animation also changed shock length at a fixed
angle, so the lower eye did not follow the swingarm's arc.

The corrected Atlas has a frame crossmember and a pinned upper clevis, plus a
pinned lower clevis that moves with the swingarm. The visible damper aligns
between the two pins while the mounts and fasteners stay rigid. No simulated
spring, damping or wheel behavior changed. The other five bikes are unchanged.

## Matched close-ups

[Before-and-after comparison board](before-after.jpg). The top pair shows the
original open eyes and the corrected pinned mounts. The lower row shows the
updated shock at −38, +23 and +68 mm of rear suspension state. These are
matched Three.js renders of the packed assets, not a live road ride.
[Recorded measurements and exact asset hashes](results.json).

## Production Garage smoke

In a separate [production browser check](production-garage.json), native
pointer input switched from Vortex to Atlas in Garage. The selected bike
persisted, WebGL 2 was active, and the served Atlas asset matched the corrected
GLB hash with no browser errors. The software-rendered screenshot timed out;
the close-ups above come from the separate studio run.

## Packed asset

| Atlas asset | Triangles | glTF primitives | Packed bytes |
| --- | ---: | ---: | ---: |
| Baseline (`1f0145c`) | 108,110 | 104 | 1,469,240 |
| With both mounts | 109,802 | 115 | 1,499,424 |

The Atlas remains below the original 110,000-triangle and 2 MiB limits.
Primitives are not a live draw-call or performance measurement. The exact
updated GLB SHA-256 is
`52b6cc7e881bb48f1cea151c43af6bb142bb009e6a741d6305e04ebbc7adc170`.

## Motion and fit checks

The [packed-model test](../../../tests/atlas-shock.test.ts) checks real
triangle joins to the frame and swingarm on both sides and ray-tests for bolt
heads and continuous pins through each eye. It then updates the runtime bike
at 107 samples over the game's −38 to +68 mm rear suspension state range,
plus parked and bike reselection checks. The upper and lower pin centres
matched their damper endpoints to numerical precision. The distance between
the pin centres varied from 258.731 to 294.680 mm, with the mounts staying rigid.

At rest the pins are 282 mm apart. In packed-model metres (X across, Y up,
Z rearward), the upper attachment is `[0, 0.682800, 0.252650]` and the
lower attachment is `[0, 0.425180, 0.367350]`.

```sh
npm test -- tests/atlas-shock.test.ts
```

The selected regression suite also passed 20 tests covering model hierarchy,
rider clearance, Atlas light details, hydraulic lines, wheel-surface response
and Atlas mount motion.

This is a targeted visual mount and motion fix. The test samples geometry
and runtime transforms; it does not establish mechanical strength, continuous
collision clearance, dry/wet visibility at riding speed, or whole-M6
acceptance. The prior [rider clearance](../m6-atlas-clearance/README.md)
and [six-bike detailing evidence](../m6-fleet-parity/README.md) are separate.
