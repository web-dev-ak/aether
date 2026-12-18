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

## Low stones and wheel contact

On Road, including the dirt beyond the pavement. Baseline
`45f44dfea49a35296904ceec005360df77151124` was identical in tree content to
the checked main merge `46e5f72`. The size cutoff in the earlier notes above
describes that baseline.

### Reproduce the stop

In a fresh Edge context, use On Road → Alpine Pass → Start. The benchmark
harness sets seed 8347291, Vortex, handling 1, lane assist off, zero bends
and hills, weather 0, quality 0, scale 0.5, shadow 0, 60 fps limit,
1000×650. From station 162.356398, lateral −19.303685, heading 0, use 25%
throttle. The streamed rock at s=165.356398 has lateral scale .954 m,
yaw 4.999 rad and burial .28 m. Its mesh cap reaches about .069 m above
the terrain sample used to place it. Local slopes can change the precise
amount visible. The old radius test stopped the bike 1.098 m before
the centre, even though the exposed part was well below axle height.

```powershell
npm ci --prefer-offline --no-audit --no-fund
npm test -- --testTimeout 120000 --maxWorkers=4
npm run build
npm run build:benchmark
node tools/stone-study.mjs
node tools/impact-study.mjs
npm run check:offroad-mode
npm run tracker
```

The stone script drives the real menu and game loop, fixing the starting
pose and control inputs. Gear 1/3/4 for 4/16/32 m/s. Observe until 2.5 m
past the rock or 7 m worth of ticks at entry speed. Copy the script to
a baseline build to reproduce the failed assertions. The figures are
minimum game speeds across the approach, including dirt drag, drive and
grade. They do not isolate energy absorbed by the stone.

| Initial m/s | Old min m/s | Revised min m/s | Old → new hard hits | Front → rear peak tick | Peak fork / shock mm |
|---:|---:|---:|---:|---:|---:|
| 4 | 0 | 3.92 | 152 → 0 | 69 → 108 | 17 / 20 |
| 16 | 0 | 15.65 | 38 → 0 | 17 → 28 | 37 / 28 |
| 32 | 0 | 31.43 | 19 → 0 | 9 → 14 | 46 / 18 |

All three crossed without triggering flight. The browser test samples the
rendered Vortex front/rear node heights against the interpolated axle chord
and rejects discrepancies above 10 mm. This checks model tracking, not
tire tread penetration against individual rock triangles. The maximum error
was 2.07 mm rounded up over 47 sampled frames. All 266 tests in 56 files
passed. Production and benchmark builds passed with a bundle size warning.
The separate browser regression preserved the direct rail stop, the
31.419 m/s exit from a 32 m/s rail brush, and the generated Iceland crest
(.691 m lift at 24 m/s, front first, no lift at 10 m/s). Production menu,
save restoration and On Road re-entry passed.

### Basis for the change

- [SAE 2019-01-0434](https://doi.org/10.4271/2019-01-0434) distinguishes
  obstacle contours and the order of suspension compression and extension.
  Terrain generation now records burial from each placement. The collision
  index shares vertical scale with the renderer and uses measured unit mesh
  maxima (.836716 stone, .644579 chip). Buried rocks supply no contact.
  Exposed rock below the game's .314 m rolling radius is tire support.
  Taller outcrops keep the solid response. This is a game approximation,
  not a universal climbable height or a safe real-world crossing speed.
- [Project Chrono's tire documentation](https://api.projectchrono.org/9.0.0/wheeled_tire.html)
  describes envelope contact for obstacle crossing. Our reduced model
  estimates where a circular tire touches a rotated elliptical cap. It
  samples each axle separately in absolute coordinates, takes the highest
  overlapping support and includes neighbouring streamed tiles. The
  suspension receives rise and fall rates, limited to ±4 m/s per stone
  input. The axle chord follows the surface and the chassis uses the
  existing spring and damper travel. Prop support cannot initiate flight.
- [Motorcycle bump measurements, Figure 8](https://www.mdpi.com/1424-8220/23/13/6204)
  resolve front then rear disturbances. The 16 m/s case separates peaks
  by 11 ticks at 120 Hz, consistent with the 1.435 m wheelbase. The model
  charges positive climb work per kg as g times each upward displacement
  weighted by static axle share, with a smooth low-speed limit. It preserves
  wheel spin and updates slip. Compression limits, energy dissipation and
  tire deformation are not calibrated against a specific motorcycle.

### Controls and limits

The CPU survey uses tiles 0–4 of that generated world. Of 14 selected
approaches (size ≥ .62, exposed height .025–.19 m, |x| ≤ 31 m), all
reached zero speed before. Now 13 clear at 16 m/s. At s=234.738 a tree
at s=233.514 blocks the approach. The stone-only repeat clears, and the
tree-only repeat blocks. Synthetic tests separately exercise all six bikes
at 4, 16, 32 and 60 m/s over a 90 mm cap, grazing lines, a 390 mm solid,
coastal riprap, reverse direction, an origin offset of 2,560 km, rest,
interpolation, recovery, and legacy prop rows.

Quality-only scatter and Free Roam decorations still have no collider.
Rocks are fixed in place. The split between rolling and solid contact is
discrete. Narrow contacts can be undersampled at high speeds. Exact tread
compliance, movable gravel, full airborne rock clearance, rider falls and
injury effects are outside this pass.

## Reverse and uphill stalls

Baseline `ae984f6` stopped at station 60.769 in Icelandic Highlands.
After 180 ticks each of right and left input its heading remained −.00056
rad. Forward speed was clamped at zero, steering authority vanished with
speed and the pivot was only available during a prop collision.

Hold **B** from a stop, **Rev** on a touchscreen, or **LB/L1** on a
standard gamepad. Steer toward the desired path of the rear wheel. A
steep uphill stop can roll backward under gravity when the throttle and
brakes are released. Hold **S** or **Space** to stop, steer left or right
to pivot, then release the brake and apply throttle. The cluster shows
**R** while moving backward. The R key still triggers recovery.

The walking assist takes over below 0.5 m/s and stops residual forward
travel first. Backward motion is limited to 1.8 m/s (6.48 km/h). Idle
rollback starts above a 12% uphill grade. Steering at rest uses a
rate-limited rider pivot. Reverse yaw uses negative speed times the
tangent of the bar angle divided by wheelbase. These are low-speed
gameplay assists. No motorized reverse gearbox or foot animation is
implied. Existing forward gear ratios, burnout controls and ramp checks
remain in place. Old bindings keep custom keys, including a reassigned B.

### Reproduce

```powershell
npm run build
npm test -- --testTimeout 120000 --maxWorkers=4
npm run build:benchmark
node tools/reverse-check.mjs
node tools/impact-study.mjs
node tools/stone-study.mjs
npm run check:offroad-mode
```

Edge benchmark, seed 8347291, bike 0, handling 1, assist disabled,
quality 0, scale 0.5, clear skies. Open Off Road → Icelandic Highlands
→ Start. The script places the bike at station 60, lateral −48, heading
north, 3 m/s in first. It then uses actual keyboard events through the
game loop. With the brake held, left and right reached −.461 and .201
rad. Backing down reached 1.8 m/s at station 59.73. Turning across the
slope and applying throttle reached 2.01 m/s forward without recovery
or collisions. A separate 390×844 emulated touchscreen check entered
On Road, braked, held Rev and released, moving back .465 m.

Deterministic tests cover all six bikes, both turn directions, a
throttle-held steep stall, a blocked trunk and tunnel, signed wheel
interpolation, rollback, braking, forward takeover, save migration,
input cancellation and flight isolation. Gamepad input was simulated.
Physical controller and phone feel remain unverified.
