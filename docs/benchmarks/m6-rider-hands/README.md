# Rider hand and cuff fit · M6.4

Rebuilds the shared glove with a shallower palm, staggered knuckle guards,
a smaller opposed thumb and an overlapping cuff. The rig distributes the
bend along the arm while leaving the existing swept grip shaft and lever
targets intact. The asset retains all 31 joints. The original Atlas handlebar
width and bike binaries are unchanged.

The supplied cockpit references guided how the glove wraps the barrel and how
the sleeve, wrist and knuckles read as one silhouette. Chase references were
used to define reach and elbow checks. Private reference images are not in
this repository.

## Measured results

[Native comparison](comparison-detail.jpg). Published control: `09794a1`.
Three.js gameplay camera, Golden Plains, 768×432 software WebGL, held native
Rider poses. Bends below are the change in direction from the elbow–wrist
segment to the wrist–palm segment, not an overall rider fit score.

| Pose | Left, released → new | Right, released → new |
| --- | ---: | ---: |
| Atlas neutral, exact camera | 30.33° → 10.24° | 23.76° → 10.37° |
| Atlas left steering lock, exact camera | 28.91° → 22.32° | 3.56° → 0.49° |
| Atlas right steering lock, exact camera | 15.63° → 6.38° | 11.72° → 9.94° |
| Atlas held partial turn, exact camera | 12.65° → 4.25° | 4.25° → 11.33° |
| Phantom held braking | 48.35° → 22.25° | 30.11° → 11.87° |

The first revised Atlas lock made the inside bend worse and was rejected; the
verified candidate blends the wrist toward its lock pose. Some partial-turn
wrists still bend more than the corresponding side in the release. The new
asset is the same across the two candidate builds; the V2 runtime correction
only affects Atlas, so the Phantom stills are retained from the first
candidate. Matched cockpit stills show a less abrupt cuff and no obvious
control punching through the glove in the inspected views. They do not
prove fingertip contact through every lever movement. Leather finish and
full-body fit remain open in M6.4.

[Release control](released-native.json) · [Control locks](released-locks.json)
· [First candidate, Atlas and Phantom](v1-atlas-phantom.json)
· [V2, lock and representative Atlas poses](v2-atlas.json).

The production build and all 237 tests passed. The targeted tests exercise both grip axes, throttle rotation, lever targets,
hold and sweep continuity across the six bikes, and Atlas clearance against
the model geometry. These engineering checks are not six full gameplay
reviews.

## Short live ride

[Motion receipt](v2-motion.json): Atlas advanced 16.46 m over 260 fixed
simulation steps at 120 Hz. The 21 sampled scene updates include steering
both directions and a front-brake input up to 0.72. The measured palms
stayed fixed relative to the steering frame to numerical precision and the
brake lever moved. Four of those updates submitted sampled draws for the
software renderer. No errors were recorded. This is not a continuous video,
physical-GPU performance test, or a per-fingertip mesh collision check.
