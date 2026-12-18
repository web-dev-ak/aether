# AETHER — Phase tracker

**15 of 71 tasks complete** · 18 in progress · 56 remaining · 0 of 8 visual studies passed

Counts measure checklist items. They do not estimate elapsed time or visual quality.

[Interactive tracker](REALISM_PLAN.html#phase-tracker) · [Source checklist](REALISM_PLAN.md) · [Scene results](REALISM_PLAN.md#visual-review)

Active — **M3.2 Solve wheel contact** · [Priorities by visible impact](REALISM_PLAN.md#priorities-by-visible-impact)

**Current priority · Dedicated off-road free roam.** The first playable pass adds separate On Road and Off Road choices, four regions, optional trails and two-axis travel. A desktop production candidate passed Chachuna’s live trail departure, reload and Continue, plus On Road re-entry. Visual parity and device checks remain open. [Design and verification](docs/benchmarks/m10-offroad-mode/README.md)

**Impact study.** Low exposed stones lift each wheel in turn. Solid obstacles still stop centered hits and slow glancing hits without snapping heading. [Impact verification](docs/benchmarks/m3-impact/README.md)

**Ramp study.** Fast planar ramps support longer gravity-driven flight. Wheel spin affects pitch and the first tire to touch carries load before the second. [Airtime verification](docs/benchmarks/m3-airtime/README.md)

| Phase | Done | In progress | Left |
| --- | --- | --- | --- |
| [M0 · Reproduce the problems](#m0-reproduce-the-problems) | 6 / 6 | 0 | 0 |
| [M1 · Stabilize the frame and camera](#m1-stabilize-the-frame-and-camera) | 6 / 6 | 0 | 0 |
| [M2 · Build the road and the land beyond it](#m2-build-the-road-and-the-land-beyond-it) | 0 / 7 | 0 | 7 |
| [M3 · Calibrate the motorcycle](#m3-calibrate-the-motorcycle) | 0 / 7 | 4 | 7 |
| [M4 · Light a stable landscape](#m4-light-a-stable-landscape) | 1 / 7 | 4 | 6 |
| [M5 · Finish the road, land and water](#m5-finish-the-road-land-and-water) | 1 / 7 | 4 | 6 |
| [M6 · Put a rider on a finished motorcycle](#m6-put-a-rider-on-a-finished-motorcycle) | 1 / 7 | 3 | 6 |
| [M7 · Make the engine respond to the ride](#m7-make-the-engine-respond-to-the-ride) | 0 / 6 | 2 | 6 |
| [M8 · Accept one complete ride](#m8-accept-one-complete-ride) | 0 / 5 | 1 | 5 |
| [M9 · Extend the world without losing quality](#m9-extend-the-world-without-losing-quality) | 0 / 7 | 0 | 7 |
| [M10 · Verify the release](#m10-verify-the-release) | 0 / 6 | 0 | 6 |

## M0 Reproduce the problems

- [x] [M0.1 Preserve evidence](REALISM_PLAN.md#m0-reproduce-the-problems) · Done · [Evidence](docs/benchmarks/m0-01/controls.json)
- [x] [M0.2 Trace the frame](REALISM_PLAN.md#m0-reproduce-the-problems) · Done · [Evidence](docs/benchmarks/m0-01/baseline/report.json)
- [x] [M0.3 Recreate the ride](REALISM_PLAN.md#m0-reproduce-the-problems) · Done · [Evidence](docs/benchmarks/m0-01/replay/report.json)
- [x] [M0.4 Isolate causes](REALISM_PLAN.md#m0-reproduce-the-problems) · Done · [Evidence](docs/benchmarks/m0-01/README.md)
- [x] [M0.5 Open the asset register](REALISM_PLAN.md#m0-reproduce-the-problems) · Done · [Evidence](ASSETS.md#m0-acquisition-register)
- [x] [M0.6 Set up the eight visual comparisons](REALISM_PLAN.md#m0-reproduce-the-problems) · Done · [Evidence](docs/benchmarks/m0-01/shots.md)

## M1 Stabilize the frame and camera

- [x] [M1.1 Keep one simulation clock](REALISM_PLAN.md#m1-stabilize-the-frame-and-camera) · Done · [Evidence](docs/benchmarks/m0-01/README.md#simulation-clock)
- [x] [M1.2 Protect continuity](REALISM_PLAN.md#m1-stabilize-the-frame-and-camera) · Done · [Evidence](docs/benchmarks/m1-02/README.md#terrain-handoff)
- [x] [M1.3 Remove hitch sources](REALISM_PLAN.md#m1-stabilize-the-frame-and-camera) · Done · [Evidence](docs/benchmarks/m1-03/README.md)
- [x] [M1.4 Separate physical movement from visual shake](REALISM_PLAN.md#m1-stabilize-the-frame-and-camera) · Done · [Evidence](docs/benchmarks/m1-04/README.md)
- [x] [M1.5 Tune adaptation last](REALISM_PLAN.md#m1-stabilize-the-frame-and-camera) · Done · [Evidence](docs/benchmarks/m1-05/README.md)
- [x] [M1.6 Check motion at both scales](REALISM_PLAN.md#m1-stabilize-the-frame-and-camera) · Done · [Evidence](docs/benchmarks/m1-06/README.md)

## M2 Build the road and the land beyond it

- [ ] [M2.1 Separate simulation from drawing](REALISM_PLAN.md#m2-build-the-road-and-the-land-beyond-it) · Planned
- [ ] [M2.2 Replace the forward-only constraint for new routes](REALISM_PLAN.md#m2-build-the-road-and-the-land-beyond-it) · Planned
- [ ] [M2.3 Shape the valley before dressing it](REALISM_PLAN.md#m2-build-the-road-and-the-land-beyond-it) · Planned
- [ ] [M2.4 Derive all related geometry together](REALISM_PLAN.md#m2-build-the-road-and-the-land-beyond-it) · Planned
- [ ] [M2.5 Keep exploration real](REALISM_PLAN.md#m2-build-the-road-and-the-land-beyond-it) · Planned
- [ ] [M2.6 Version persistence](REALISM_PLAN.md#m2-build-the-road-and-the-land-beyond-it) · Planned
- [ ] [M2.7 Prove visible route continuity](REALISM_PLAN.md#m2-build-the-road-and-the-land-beyond-it) · Planned

## M3 Calibrate the motorcycle

- [ ] [M3.1 Define the Nomad](REALISM_PLAN.md#m3-calibrate-the-motorcycle) · Planned
- [ ] [M3.2 Solve wheel contact](REALISM_PLAN.md#m3-calibrate-the-motorcycle) · In progress · [Evidence](docs/benchmarks/m3-wheel-surface/README.md)
- [ ] [M3.3 Couple tire forces](REALISM_PLAN.md#m3-calibrate-the-motorcycle) · In progress · [Evidence](docs/benchmarks/m3-wheel-surface/README.md)
- [ ] [M3.4 Connect the drivetrain](REALISM_PLAN.md#m3-calibrate-the-motorcycle) · Planned
- [ ] [M3.5 Tune controls](REALISM_PLAN.md#m3-calibrate-the-motorcycle) · In progress · [Evidence](docs/benchmarks/m3-impact/README.md#reverse-and-uphill-stalls)
- [ ] [M3.6 Build a repeatable test strip](REALISM_PLAN.md#m3-calibrate-the-motorcycle) · Planned
- [ ] [M3.7 Connect the visible surface to handling](REALISM_PLAN.md#m3-calibrate-the-motorcycle) · In progress · [Evidence](docs/benchmarks/m3-wheel-surface/README.md)

## M4 Light a stable landscape

- [ ] [M4.1 Fix the mountains in world coordinates](REALISM_PLAN.md#m4-light-a-stable-landscape) · In progress · [Evidence](docs/benchmarks/m5-canyon/README.md)
- [ ] [M4.2 Control level of detail](REALISM_PLAN.md#m4-light-a-stable-landscape) · Planned
- [x] [M4.3 Set the light before grading](REALISM_PLAN.md#m4-light-a-stable-landscape) · Done · [Evidence](docs/benchmarks/m4-shadows/README.md)
- [ ] [M4.4 Give the air depth](REALISM_PLAN.md#m4-light-a-stable-landscape) · In progress · [Evidence](docs/benchmarks/m4-light/README.md)
- [ ] [M4.5 Anchor shadows](REALISM_PLAN.md#m4-light-a-stable-landscape) · In progress · [Evidence](docs/benchmarks/m4-shadows/README.md)
- [ ] [M4.6 Address shimmer](REALISM_PLAN.md#m4-light-a-stable-landscape) · In progress · [Evidence](docs/benchmarks/m4-motion/README.md)
- [ ] [M4.7 Stress the light model](REALISM_PLAN.md#m4-light-a-stable-landscape) · Planned

## M5 Finish the road, land and water

- [x] [M5.1 Pavement](REALISM_PLAN.md#m5-finish-the-road-land-and-water) · Done · [Evidence](docs/benchmarks/m5-pavement/README.md)
- [ ] [M5.2 Cliffs and verges](REALISM_PLAN.md#m5-finish-the-road-land-and-water) · In progress · [Evidence](docs/benchmarks/m5-verge/README.md)
- [ ] [M5.3 Vegetation](REALISM_PLAN.md#m5-finish-the-road-land-and-water) · In progress · [Evidence](docs/benchmarks/m5-ghats/UNDERSTORY.md)
- [ ] [M5.4 Civil works](REALISM_PLAN.md#m5-finish-the-road-land-and-water) · In progress
- [ ] [M5.5 Water](REALISM_PLAN.md#m5-finish-the-road-land-and-water) · Planned
- [ ] [M5.6 Weather and tracks](REALISM_PLAN.md#m5-finish-the-road-land-and-water) · In progress · [Evidence](docs/benchmarks/m5-pavement/README.md)
- [ ] [M5.7 Approve transitions at three distances](REALISM_PLAN.md#m5-finish-the-road-land-and-water) · Planned

## M6 Put a rider on a finished motorcycle

- [ ] [M6.1 Establish hard points](REALISM_PLAN.md#m6-put-a-rider-on-a-finished-motorcycle) · Planned
- [x] [M6.2 Build reusable assemblies](REALISM_PLAN.md#m6-put-a-rider-on-a-finished-motorcycle) · Done · [Evidence](docs/benchmarks/m6-02/README.md)
- [ ] [M6.3 Finish the details closest to the eye](REALISM_PLAN.md#m6-put-a-rider-on-a-finished-motorcycle) · In progress · [Evidence](docs/benchmarks/m6-fleet-parity/README.md)
- [ ] [M6.4 Refit the human](REALISM_PLAN.md#m6-put-a-rider-on-a-finished-motorcycle) · In progress · [Evidence](docs/benchmarks/m6-atlas-clearance/README.md)
- [ ] [M6.5 Animate intention](REALISM_PLAN.md#m6-put-a-rider-on-a-finished-motorcycle) · Planned
- [ ] [M6.6 Tune five views](REALISM_PLAN.md#m6-put-a-rider-on-a-finished-motorcycle) · In progress · [Evidence](docs/benchmarks/m3-wheel-surface/CAMERA.md)
- [ ] [M6.7 Frame the vehicle without changing its scale](REALISM_PLAN.md#m6-put-a-rider-on-a-finished-motorcycle) · Planned

## M7 Make the engine respond to the ride

- [ ] [M7.1 Gather usable recordings](REALISM_PLAN.md#m7-make-the-engine-respond-to-the-ride) · Planned
- [ ] [M7.2 Deliver events on time](REALISM_PLAN.md#m7-make-the-engine-respond-to-the-ride) · In progress · [Evidence](docs/benchmarks/m7-event-timing/README.md)
- [ ] [M7.3 Build the Nomad voice](REALISM_PLAN.md#m7-make-the-engine-respond-to-the-ride) · Planned
- [ ] [M7.4 Locate the sound](REALISM_PLAN.md#m7-make-the-engine-respond-to-the-ride) · Planned
- [ ] [M7.5 Mix and listen](REALISM_PLAN.md#m7-make-the-engine-respond-to-the-ride) · Planned
- [ ] [M7.6 Check sound against visible causes](REALISM_PLAN.md#m7-make-the-engine-respond-to-the-ride) · In progress · [Evidence](docs/benchmarks/m7-event-timing/README.md)

## M8 Accept one complete ride

- [ ] [M8.1 Integrate the experience](REALISM_PLAN.md#m8-accept-one-complete-ride) · In progress · [Evidence](docs/benchmarks/m8-first-ride-menu/README.md)
- [ ] [M8.2 Run the same maneuver across every system](REALISM_PLAN.md#m8-accept-one-complete-ride) · Planned
- [ ] [M8.3 Play without the script](REALISM_PLAN.md#m8-accept-one-complete-ride) · Planned
- [ ] [M8.4 Review and repair](REALISM_PLAN.md#m8-accept-one-complete-ride) · Planned
- [ ] [M8.5 Sign off the Fjord comparisons](REALISM_PLAN.md#m8-accept-one-complete-ride) · Planned

## M9 Extend the world without losing quality

- [ ] [M9.1 Build the endless route director](REALISM_PLAN.md#m9-extend-the-world-without-losing-quality) · Planned
- [ ] [M9.2 Prove variety](REALISM_PLAN.md#m9-extend-the-world-without-losing-quality) · Planned
- [ ] [M9.3 Give each region a reason to exist](REALISM_PLAN.md#m9-extend-the-world-without-losing-quality) · Planned
- [ ] [M9.4 Extend physics only where observable](REALISM_PLAN.md#m9-extend-the-world-without-losing-quality) · Planned
- [ ] [M9.5 Complete the fleet](REALISM_PLAN.md#m9-extend-the-world-without-losing-quality) · Planned
- [ ] [M9.6 Exercise the full conditions matrix](REALISM_PLAN.md#m9-extend-the-world-without-losing-quality) · Planned
- [ ] [M9.7 Finish all eight settings](REALISM_PLAN.md#m9-extend-the-world-without-losing-quality) · Planned

## M10 Verify the release

- [ ] [M10.1 Ship only what is needed](REALISM_PLAN.md#m10-verify-the-release) · Planned
- [ ] [M10.2 Test real devices](REALISM_PLAN.md#m10-verify-the-release) · Planned
- [ ] [M10.3 Run endurance](REALISM_PLAN.md#m10-verify-the-release) · Planned
- [ ] [M10.4 Protect player data](REALISM_PLAN.md#m10-verify-the-release) · Planned
- [ ] [M10.5 Make release reversible](REALISM_PLAN.md#m10-verify-the-release) · Planned
- [ ] [M10.6 Audit every visual claim](REALISM_PLAN.md#m10-verify-the-release) · Planned

Edit the source checklist in REALISM_PLAN.md and run `npm run tracker` to regenerate both reading copies.
