# Atlas rider clearance · M6.3 / M6.4

The previous Atlas stance put a knee against the bike in all 270 sampled poses.
The refit shifts weight toward the planted left boot and moves the knees outside
the boxer heads without moving the rolling peg or grip targets. Neither shoulder
needed a clearance correction. [Recorded results and asset hashes](results.json).

| Region | Original poses below 0.5 mm | Refit poses below 0.5 mm | Refit minimum |
| --- | ---: | ---: | ---: |
| Left knee | 170 | 0 | ≥7 mm |
| Right knee | 216 | 0 | ≥7 mm |
| Left shoulder | 0 | 0 | ≥7 mm |
| Right shoulder | 0 | 0 | ≥7 mm |

A pose can fail on both sides. The original first pose had intersecting triangles
between the left leathers and metal, and between right armour and the frame.
The 7 mm search radius is a lower bound, not an exact gap beyond that distance.

## Coverage

The [test](../../../tests/atlas-clearance.test.ts) decodes the packed Atlas and
rider, updates real skinning and cloth, and tests triangle surfaces against the
fixed body, steering, fork slider, brake lever, clutch and throttle. It includes
every garment triangle with a vertex within 125 mm of a knee or 142 mm of a
shoulder. It uses triangle edge–face intersections and point–face and edge–edge
distances, not bone-centre distances.

- 27 combinations: both locks (±0.47 rad) and straight, 0/1.5/4 m/s, braking,
  coast and acceleration, including +78/−43 mm fork travel.
- 243 additional samples at 30 Hz: a 2 s plant and pull-away sequence, a 2 s
  turning and tuck sequence at 14–40 m/s, and a 4 s lock-to-lock sweep with
  continuously changing brake, clutch, fork and load.

The three test files below passed 10/10. They also cover the planted boot,
return to the pegs, grip and lever contact, model hierarchy and asset digests.
These are synthetic pose samples, not a continuous collision guarantee or
a sign-off on camera clipping, deformation quality or hardware performance.
The software WebGL run produced no verified comparison images. Visual review
at both locks remains open.

## Reproduce

Run from the repository root with locked dependencies installed. Set
`RIDER_FIT_REPORT=1` and add `--reporter=verbose` to print the measurements.
To repeat the baseline, copy the clearance test into revision `63be054` and
run it against that revision's source and assets; failure is expected.

```sh
npm test -- tests/atlas-clearance.test.ts tests/rider-fit.test.ts tests/models.test.ts
npm run build:benchmark
node tools/atlas-clearance.mjs
```

The final two commands are a separate in-engine visual review. The runner
requests side and rider-camera captures at both locks under `.source/runs/`.
Inspect its coverage and images before accepting a review.
