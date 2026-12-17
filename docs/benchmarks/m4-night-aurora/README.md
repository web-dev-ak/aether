# Aurora across maps · M4.4

**Status: in progress.** The Night Highway aurora is the source for a shared
night-sky effect, including the new dedicated Off Road maps. This is a
stylized game option, not a claim about when an aurora is visible in the
real places that inspired the maps.

## Acceptance

- Show the existing aurora at night in Night Highway, another On Road map
  and the Off Road mode, without requiring a change to region or seed.
- Fade in and out with dusk and dawn. At fixed time, camera and scene settings,
  check that the aurora contributes no pixels to a matching daylight view.
- Keep the effect behind terrain and clouds. Verify that overcast or fog
  reduces visibility and that the shared effect does not override local
  weather or daylight grading.
- Retain the actual comparison frames and label rendered shader, scene and
  hardware coverage separately. A sky check does not pass the complete
  visual review for a region.
