# Route Atlas and title menu · M8.1

[Desktop layout](world-menu-desktop.jpg) · [Touch layout](world-menu-touch.jpg) · [Browser and layout report](results.json) · [Preview asset provenance](../../../public/assets/world-previews/provenance.json)

## Before and after

The `8cc2624` title already had a live 3D backdrop, one primary action and
a compact action strip. Worlds used a narrow form with an Environment
dropdown and no separate image for each choice. The
[archived title capture](../../../previews/menu-desktop.jpg) is historical
context, not a matched baseline screenshot.

**Explore Worlds** now opens the full-screen Route Atlas, also available
from Pause and Quick settings. Choose a card or use the arrow keys to
browse the 15 previews. Each route shows a description and a trace of the
first kilometre from the draft seed. **Route setup** holds seed, weather,
time and road controls. **Back** or **Escape** discards a draft. **Use
this world** applies it without starting a new ride. From the title,
**Ride this world** starts a new trip; **Continue** loads the prior save.

## Evidence

- **Preview inventory:** 15 unique 960 × 540 WebPs (14 AETHER stills and a
  two-shot Endless Journey image). All decode and match the tracked hashes
  and original Git blobs. Total **834,726 bytes**, largest **67,168 bytes**.
  Riders' own seeds, time and weather can produce a different scene.
- **Production desktop:** Chromium with SwiftShader opened the real Atlas
  through pointer input and decoded every preview with distinct alt text.
  Browsing, keyboard focus/Home/End/Enter, staged seed and weather, backing
  out of the Fjord preset, and simulated gamepad D-pad/B did not persist
  cancelled choices. Applying a title-world change preserved the saved trip.
  Garage bike cycling and Settings remained reachable.
- **Production touch emulation:** at 390 × 844, pointer input opened the
  Atlas and selected all 15 previews without changing the selected world or
  save. This is not a physical phone test.
- **Separate layout fixture:** the desktop and touch screenshots render the
  real menu component and CSS, without the live ride. The layout check
  covered 1280 × 800, 390 × 844, 320 × 568 and 844 × 390; it found no
  page-level horizontal overflow. These are emulated viewport checks.
- **Build and regression suite:** the production build succeeded; 195 of
  195 Vitest tests passed using two workers and a 30-second test timeout.

The longer combined smoke stalled on software WebGL; targeted follow-ups
verified the two ride paths separately:

- [Committed `ff412e8` desktop Continue](resume-only.json), 900 × 580
  Chromium with SwiftShader: applying Old Growth Forest from the title
  preserved the saved Sakura Hills trip. Continue restored its seed and
  station and rendered live Sakura Hills at 29 km/h with 4.20 km on the
  display. A Red Canyon draft opened from Pause was discarded with Escape,
  returning to Sakura Hills.
- [Focused touch Ride this world](ride-only.json), 390 × 740 emulated
  Chromium touch with SwiftShader: tapping Autumn Forest and **Ride this
  world** entered the live Autumn Forest ride at 14 km/h and saved the
  selected world preference. The JavaScript matches the committed build;
  this run preceded the final landscape CSS adjustment.
- The initial 844 × 390 landscape tap was blocked by the pinned action bar.
  The [separate final-layout fixture](landscape-reach.json) verified that the
  previously blocked tile and both world actions were reachable after the
  layout change. A full narrow-landscape ride was not rerun.

A successful menu test is not a visual-scene, physical-device, frame pacing,
accessibility or complete Fjord-ride approval. M8.1 stays in progress.

## Reproduce

```sh
npm run build
npm run check:world-menu
npm run test:menu
npm test -- --maxWorkers=2 --testTimeout=30000
```
