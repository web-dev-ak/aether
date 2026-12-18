# On Road obstacle impacts

The old scenery solver rotated the bike toward a tangent on contact; a centered
hit could rotate it about 97 degrees in one 120 Hz tick. Wall and rail contacts
also replaced heading with the nearest road tangent. The revised solver keeps
the existing collision footprints and the original side of a barrier, removes
only the inward normal component of bike velocity, and scales the remaining
tangent velocity down instead of turning the chassis to face it.

At a blocked standstill, the player can explicitly steer away at walking pace.
The steering response is bounded to at most 0.382 degrees per physics tick;
holding straight never requests this rotation. A thin scenery contact skin
prevents repeated throttle surges through the separation gap. Free Roam's
decoration remains visual-only; this change applies to On Road, including its
rideable verges. Water and manual recovery remain separate.

## Reproduce

```sh
npm run typecheck
npm test -- --testTimeout 120000 tests/contact.test.ts tests/offroad.test.ts tests/verge.test.ts tests/crags.test.ts tests/foliage.test.ts tests/replay.test.ts
```

The 25 checks passed in the isolated collision build. They include direct
tree/stone/building/lamp hits, a wall stop, both glancing signs, same-side rail
and wall recovery, world rebase, repeated held throttle, deliberate steering
escape, and collision-free replay under six render cadences.

## Streamed-world browser verification

Chromium opened an actual On Road ride with seed 8347291. QA positioned the
bike for repeatable hits without replacing the colliders or the game tick.
The same streamed scenery obstacle produced a 93.41° one-tick rotation on
the previous build and 0° on the fix. The real bridge guardrail at 1,232 m
went from a 53.41° snap to 0°, retaining tangential speed. Both builds
reported zero page, console, and HTTP errors. Deliberate steering escape
passed in the fixed-step stone test, not a live hardware playtest.

## M3.2 impact study

The comparison starts at the verified remote aether-realism-pass tip
`a4c0458ce9a9af30d428c70afb72f62804dc8391`. Values below are game telemetry.
A centered normal strike already stopped forward travel. Keep that stop, the
original approach side, zero restitution and no contact-driven heading edits.
[Adamson et al., SAE 2002-01-0551](https://doi.org/10.4271/2002-01-0551)
measured motorcycle crush and wheelbase changes in crashes including a barrier.
The game represents energy loss without deformation. Those tests do not establish
a friction coefficient for these props or validate the 32 m/s simulation.
Rider separation, injury and survival are outside this model.

### Reproduction and measurements

From the isolated worktree in PowerShell with Node and Edge installed, run

```powershell
npm ci --prefer-offline --no-audit --no-fund
$env:STUDY='1'
npm test -- --reporter=verbose --silent=false tests/impact-study.test.ts
npm test -- --testTimeout 120000 --maxWorkers=4
npm run build
npm run build:benchmark
node tools/impact-study.mjs
npm run check:offroad-mode
npm run tracker
```

To compare the old solver, copy the new study test into a clean checkout of
the above revision and run the verbose command. The new assertions should
fail there. Soft assertions keep collecting measurements. Browser numbers
below were taken before adding the new yaw and first-wheel assertions.

At 120 Hz, defaults bike 0 plus rider = 278 kg, straight level road, zero
initial lateral speed and yaw. Synthetic tree at station 48 and tunnel wall
at 1936, with both signs, 4 and 32 m/s, 90°, 30°, 5° and 0.1° from tangent.
The table shows outgoing speed, magnitude of normal impulse, tangential loss
of momentum, absolute yaw rate and loss of translational plus yaw energy.
Arrows compare baseline to revised. Wheel spin, roll, engine and damage
energy are excluded. The logged normal impulse assumes zero outgoing normal
speed, independently checked by the velocity dot product.

| Target | m/s in | Angle | m/s out | Normal N·s | Tangent N·s | rad/s | kJ lost |
|---|---:|---:|---:|---:|---:|---:|---:|
| Either | 4 | 90° | 0 → 0 | 1112 | 0 | 0 | 2.224 → 2.224 |
| Either | 32 | 90° | 0 → 0 | 8896 | 0 | 0 | 142.336 → 142.336 |
| Tree | 4 | 5° | 3.108 → 3.880 | 96.9 | 243.7 → 29.1 | 0 → .064 | .881 → .131 |
| Wall | 4 | 5° | 3.507 → 3.929 | 96.9 | 132.9 → 15.5 | 0 → .027 | .515 → .078 |
| Tree | 32 | 5° | 24.865 → 31.042 | 775.3 | 1949.7 → 232.6 | 0 → .514 | 56.397 → 8.380 |
| Wall | 32 | 5° | 28.053 → 31.432 | 775.3 | 1063.5 → 124.1 | 0 → .214 | 32.948 → 5.005 |
| Tree | 32 | 30° | 21.616 → 22.913 | 4448 | 1694.9 → 1334.4 | 0 → 1.450 | 77.388 → 69.209 |
| Wall | 32 | 30° | 24.387 → 25.153 | 4448 | 924.5 → 711.7 | 0 → 1.228 | 59.667 → 54.286 |

The old fixed 22% scenery loss cost 55.74 kJ even at 0.1° and 32 m/s.
The revised loss there is 0.149 kJ. Following the [Box2D friction model](https://box2d.org/documentation/md_simulation.html)
and [contact solver](https://github.com/erincatto/box2d/blob/main/src/contact_solver.c),
`src/contact.ts` limits the tangential impulse by normal impulse times a
gameplay coefficient (0.30 scenery, 0.16 barriers), the old drag ceiling,
and contact slip divided by inverse effective mass. A circular footprint has
no normal yaw arm. Friction at 0.32 or 0.25 m changes yaw rate by signed
arm × impulse / inertia, capped at the tire solver's 1.45 rad/s. Existing
yaw damping and the walking pivot remain. A reverse projection still stops.

At 32 m/s with 0.35 m lateral offset the old endpoint check missed the
0.36 m tree skin when entry occurred a quarter tick in. Main and world now
pass the previous pose to a swept disk query. All three entry phases
(25%, 50%, 90%) produce one hit and the same forward component 28.062 m/s.
At 90 m/s all three centered passes stop. Sub-skin moves retain resting
contact and steering escape. Crags and fallen trunks retain endpoint capsule
checks. Overlapping props still resolve in cell order. Horizontal footprints
ignore height. On Road also indexes larger stones (size ≥ 0.62), ledges,
riprap, chalets, lamps, chevrons and windmills. Smaller stones and Free Roam
decoration are visual. Rail and tunnel queries remain separate. No prop
supplies vertical launch speed. Water and manual recovery are unchanged.

### Browser evidence

Windows Edge, fresh Playwright contexts, benchmark preview, normal On Road
picker, seed 8347291, Alpine Pass, bike 0, straight level road, assists off
for lane steering, handling 1, clear weather, 1000×650, quality 0, scale 0.5.
The script sets a repeatable approach and input, observes the live fixed
tick before and after the normal collision pass and uses streamed geometry.
A scenery disk near s=61.864 and d=−8.890 and a 90° bridge rail strike at
s=1232 both stopped from 32 m/s on both builds. The 5° rail brush changed
from 3.502 to 3.924 m/s at 4 and 28.041 to 31.419 m/s at 32. Each recorded
one hit, no heading jump and no lift. The two runs logged no page, console
or HTTP errors. The streamed disk's asset identity was not verified.
Steering escape is a deterministic test with and without sweeping.
See [ramp and landing measurements](../m3-airtime/README.md).
