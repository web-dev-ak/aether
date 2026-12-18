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
