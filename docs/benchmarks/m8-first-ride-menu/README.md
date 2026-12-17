# First-ride menu overhaul · M8.1

**Status: in progress.** This pass connects the title, Pause, Ride Setup,
Settings, Garage, Controls and Photo Mode. It follows the [Route Atlas work at
`ff412e8`](../m8-world-menu/README.md), which remains a separate world-preview
and route-selection feature.

## What changed

The old title hid the saved route and distance in a hover hint. Pause placed
Resume, tuning, recovery and Save & exit in the same list, and Quick settings
mixed decisions for this ride with advanced preferences. The new menus give
each action a clearer place:

| When you want to… | Take this path |
| --- | --- |
| Start without configuring anything | **Start Ride** enters the default Endless Journey on the Vortex R1000. Input-specific hints sit on the title; **Controls** explains keyboard, touch and controller inputs. |
| Pick up or change a trip | **Continue** shows the saved route and distance. **New Ride** opens the Route Atlas separately. Back out before confirming to keep the old ride. |
| Pause, resume or finish | Pause shows current route, distance and whether auto-ride is on. **Resume Ride** is the primary action; **Return to road** and **Save & exit** sit apart from optional tools. |
| Make an adjustment on the road | Pause → **Ride Setup**: change camera, weather, time of day, auto-ride or cruise speed. **Done** returns to the ride; **All settings** opens the larger menu. |
| Set wider preferences | Use **Riding**, **Graphics**, **Audio** or **HUD & units**; open **Advanced** for deeper tuning. Use **Controls** to see or customize keyboard bindings. |
| Pick a bike or take a picture | **Garage** leads with each bike's character and keeps paint and engine controls available. Pause → **Photo Mode** opens the photo controls. |

## What was verified

[Production browser results and bundle hashes](results.json). The build under
test predates moving Done and Controls Back to their final header positions;
the fixture checks below use the final layout.

- **Running production game, desktop (900×580):** a fresh title with no save
  started the default bike and route in a live ride. Ride Setup changed
  camera, weather and auto-ride; Done returned to the ride. All 40 prior
  Settings controls were reachable, MPH persisted, and Back returned to
  Ride Setup. Escape restored focus to the correct Pause opener and Enter
  resumed. New Ride and Continue were separate; cancelling New Ride left
  the save in place. Continue restored the saved bike, route seed and
  station to the live HUD.
- **Running production game, emulated touch (390×844 portrait and 844×390
  landscape):** native browser touch reached the live default route and bike,
  changed camera, weather and auto-ride, reached all 40 Settings controls and
  persisted MPH. Done and Resume were reachable in landscape. Cancelling
  New Ride kept the save; Continue restored its motorcycle, seed and station
  to the live HUD. The software-rendered browser used reduced display and
  audio settings; route, bike, controls and saves were not preselected.
- **Build and automated checks:** the production bundle built successfully
  and Vitest passed 195 tests across 46 files with two workers and a 30-second
  per-test timeout on the cloud runner.

```sh
npm run build
npm run check:first-ride-menu
npm test -- --maxWorkers=2 --testTimeout=30000
```

## Layout captures

[42 layout and pointer checks](viewport-geometry.json) passed over six sizes
from 320 × 568 to 1440 × 900, including the first-view Start, Resume and
Done buttons, compact Pause cards, and the Garage orbit target.

These use the actual menu renderers, CSS and AETHER art at 1280×800 desktop and
390×844 portrait, with a static scene behind the menu. They are layout evidence,
not screenshots of live gameplay or a physical phone.

- Desktop: [fresh title](menu-home-desktop.jpg), [saved title](menu-continue-desktop.jpg),
  [Pause](menu-pause-desktop.jpg), [Settings](menu-settings-desktop.jpg)
- Portrait: [Pause](menu-pause-touch.jpg), [Ride Setup](menu-setup-touch.jpg),
  [Garage](menu-garage-touch.jpg)

## Still to verify

Run a dedicated live Garage check (select a bike, change paint and engine,
then return to the title or paused ride), rebind a key and reload, and save a
photo from a live ride. Verify hardware gamepad and phone behavior, moving
frame timing, and accessibility independently. Software Chromium and isolated
layout views do not establish device performance or complete-ride sign-off.
