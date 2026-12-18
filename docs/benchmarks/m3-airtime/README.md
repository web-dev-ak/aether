# Ramp airtime and landing

**Scope: M3.2 remains in progress.** The game no longer constrains the
motorcycle to the terrain when a sustained uphill approach ends in a
qualified ramp or crest. The rider needs speed, the surface must fall away
from the projected trajectory, and the landing preview must find rideable
ground. The same fixed-step logic works on pavement and in Free Roam. Ordinary
roughness stays planted; steep walls and large unsupported drops do not act
as launch ramps.

In flight, gravity and the departure velocity govern motion. The wheels
continue to turn but do not apply steering, drive, or braking forces to the
ground. The first axle to reach the terrain ends flight and seeds a suspension
response. Tire spray, dust, marks, and rolling audio are suppressed until
contact resumes. Camera and model use interpolated lift and pitch. Saving
mid-jump resumes grounded. The existing scenery and barrier colliders still
use horizontal footprints; this does not implement jumping over cars or walls.

## Reproduce

```sh
npm run build
npm test -- tests/airtime.test.ts tests/handling.test.ts tests/free-ride.test.ts tests/offroad-mode-integration.test.ts tests/contact.test.ts
```

The deterministic checks cover paved and dirt ramps, low-speed and uphill-wall
controls, recovery, a generated Icelandic crest, rough-ground vibration and
tile crossings. A separate stress check covers 32 high-throttle traverses
(four regions, four directions, with and without the trail): the bike stayed
supported at least 86% of each run, with maximum separation below 1.6 m.
This is scoped gameplay verification, not a full two-wheel suspension model
or a hardware performance verdict.

## In-game verification

The final combined Chromium benchmark build and the original build both
entered the game through the normal Off Road menu. The test scripted only
the initial pose and throttle to repeat the same generated crest: Icelandic
Highlands, seed 8347291, station 418 m, lateral coordinate 75 m, facing
north at 24 m/s in fourth gear. The original bike recorded zero lift;
the new build reached 0.691 m of lift and landed at station 444.96 m with
positive wheel load. Both model tires cleared the terrain in eight sampled
live updates. The same build also repeated the streamed scenery and bridge
guardrail contacts with zero heading snaps and logged no page, console, or
network errors. The production build and all 51 focused tests passed.

## M3.2 pitch and landing study

Use the [impact study commands and base revision](../m3-impact/README.md).
All 257 tests in 55 files passed, including 32 generated terrain traverses,
rebase, replay, autopilot, steering, recovery and new 4/32 m/s vertical step
and ripple controls. Both builds succeeded with a Vite chunk-size warning.
The production Off Road smoke passed region choice, Continue with both
coordinates, and return to On Road. No physical controller or rider tests.

### Synthetic ramp

FreeTerrain fixture, bike 0, handling 1, assist off, fourth gear, 25% gas,
dry, loose fraction 0.75, s=d=0, 240 ticks at 120 Hz. Level until 2 m,
22% grade to station 9 m then level at 1.54 m. Speeds are initial values.
Lift is above local axle support, not absolute height. Flight time counts
positive-lift ticks. Pitch is the axle chord angle on the last airborne tick.
All baseline touchdowns immediately loaded both axles.

| m/s | Peak lift m old → new | Air ticks old → new | New landing s (m) | Pitch rad | First load | Peak fork / shock mm |
|---:|---:|---:|---:|---:|---|---:|
| 9 | 0 → 0 | 0 → 0 | — | — | grounded | — |
| 16 | .340 → .340 | 70 → 70 | 16.746 | .010 | rear | 7.8 / 24.5 |
| 20 | .638 → .638 | 91 → 91 | 22.417 | −.019 | front | 37.9 / 13.1 |
| 24 | 1.083 → 1.083 | 116 → 115 | 29.926 | −.054 | front | 57.3 / 19.0 |
| 32 | .543 → 2.088 | 84 → 157 | 47.952 | −.149 | front | 78.0 / 28.6 |

- **Takeoff.** At 32 m/s the old 1.6 m runout preview rejected the early
  departure and later accepted a weaker launch at 8.761 m. A near-constant
  uphill grade for over 3.5 m (grade change below .001 per tick) now permits
  a preview up to 3 m and 2.1 s, launching at 8.508 m. Other crests retain
  their tighter limits. These gates are playability choices. Following
  [NASA Glenn's ballistic equations](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/ballistic-flight-equations/),
  the test verifies second differences of world height equal −9.81 dt²
  through flight. It does not model air resistance or unrestricted drops.
- **Pitch.** At 24 m/s the previous last pitch was −.00027 rad because the
  terrain blend removed nearly all relative angle. [Purdue ME 274](https://www.purdue.edu/freeform/me274/course-material/animations/bike-jumping/)
  and [A General 3D Road Model for Motorcycle Racing, §3.2](https://link.springer.com/chapter/10.1007/978-3-031-70392-8_51)
  motivate exchanging wheel angular momentum with chassis pitch.
  In src/physics.ts the departure grade rate is bounded to ±.32 rad/s,
  with reaction from both wheel speeds and a ±.75 rad/s rate limit.
  The lip constrains pitch until 6 cm clearance or descent. At lift ≥.3 m,
  32 more ticks of full drive, coasting or rear braking give pitches .0877,
  .0789 and −.0052 rad at identical station 16.676 and height 2.542 m.
  Pitch inertia uses the existing yaw inertia as an estimate.
- **Touchdown.** Published [motorcycle ramp tests](https://doi.org/10.4271/2021-26-0417)
  treat landing angle as an input. [Front and rear drop tests](https://doi.org/10.4271/2025-01-8638)
  distinguish axle loading. The first axle now supports the bike when
  separation exceeds 5 mm. The second closes over 2 ticks to 120 ms and
  has zero grip until contact. Ride.pose lifts the chassis around the
  supported axle for the existing machine and interpolated view. Velocity
  projects onto the landing slope. At 24 m/s the old fork and shock rates
  were both 1.389 m/s. The revised first tick has 2.501 and 0 m/s.
  Incoming normal energy from measured relative speed is 2.874 kJ.
  The initial fork rate represents 435 J using a half-mass proxy
  (m × rate² / 4). At 32 m/s the respective estimates are 5.465 kJ
  and 827 J, with the fork hitting its existing travel limit.
  These rates seed a damped response. Missing energy is not a measured
  damper loss. Remaining limitations include prescribed second-wheel closure,
  static first-contact support instead of measured transient peak loads,
  bounded travel, no frame deformation, and no rider dynamics.

### Generated terrain in the game

Edge benchmark preview with the [same settings](../m3-impact/README.md),
Off Road → Icelandic Highlands → Start, trail on, s=418 m, d=75 m,
heading north, fourth gear and 25% gas for 210 ticks. At 10 m/s both
builds stayed planted. At 24 m/s both reached .691 m. The old landing at
444.962 m loaded the front and rear at 1408 and 1299 N. The new one at
444.770 m loaded the front at 2707 N with the rear initially unloaded.
The separate CPU terrain fixture reached .692 m and landed at 444.781 m.
Live checks cover simulation state through the menu and game loop. Wheel
mesh alignment and contact shadows still need visual calibration.
