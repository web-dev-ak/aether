# Suspension-linked terrain camera

The previous camera added independent repeating motions to the eye and look-at
point on loose ground. The new cue follows the changing compression of the
actual front and rear suspension, subtracts steady load, and offsets the eye
and aim together. The cockpit takes less of the cue than chase. It does not
add another yaw, roll, or pitch term. Standard suspension/compression poses
and the handling model are unchanged.

Reduced motion, photo mode and camera mode changes reset the cue; paused and
repeated frames do not advance it. The off-road clearance check receives the
new displacement before it places the camera.

## Evidence

- 18 targeted camera, presentation and origin tests passed.
- TypeScript passed. In the automated canyon run the front suspension covered
  about 36 mm, while the raw cue reached 2.77 mm, before roughness and
  viewpoint scaling. This measures a modest camera cue, not a hardware test.
- Software Chromium loaded the game and accepted Start, but did not complete
  a sustained off-road chase assertion. In-game cockpit and chase review is
  open, as are dedicated wheel-unloading and landing checks.

```sh
npm test -- tests/camera-motion.test.ts tests/origin-camera.test.ts tests/presentation.test.ts
```
