# AETHER — Endless Rides

A browser motorcycle game built with Three.js and TypeScript. Explore mountain passes, coastal roads and off-road terrain on six bikes.

Choose how you want to ride:

- **On Road** opens the Route Atlas: 15 worlds, including Endless Journey, with in-game previews. [Compare the 12 Endless Journey landscapes](docs/benchmarks/m5-landscapes/compare.html).
- **Off Road** opens four separate, seeded free-roam maps: Caucasus Steppe, Icelandic Highlands, Patagonian Steppe and Chachuna Valley. Follow the dirt trail, leave it whenever you want, or turn it off before riding. The terrain keeps generating in any direction. [How Off Road works](docs/benchmarks/m10-offroad-mode/README.md).
- **Continue** restores your latest ride, including an off-trail position. Browsing a different map does not change your saved ride.

While riding, **Pause** gives you **Resume Ride**. Use **Ride Setup** for camera, weather and time. Auto-ride is only available in On Road. Open **Settings** for preferences, or **Controls** for driving help and rebinding.

To see the aurora in either mode, try clear weather at 22:00 and look northeast or southwest.

![AETHER on Fjord Road](previews/range-fjord.jpg)

## Run locally

Use Node.js 24 or 26 with npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open [AETHER on localhost](http://127.0.0.1:5180/). The runtime models and textures are included in `public/`. The game runs without Blender or an asset rebuild.

## Riding controls

- Steer with **A / D** and accelerate with **W**. In **On Road**, you can cross an open shoulder and use **R** to return to the road. In **Off Road**, steer in any direction and use **R** to reset the bike in place.
- From a stop, hold **B** (touch **Rev**, gamepad **LB/L1**) to walk the bike backward. Steer with **A / D**. On a steep climb, releasing throttle allows rollback. Hold **S** to stop, turn in place, then release the brake and use **W** to ride away. The dashboard shows **R** during backward motion. The **R key** still recovers the bike.
- For a burnout, stop in first gear and hold **S + W**. Release **S** to launch or release **W** to stop spinning the rear wheel.
- For a drift, turn while holding **Space** above about 29 km/h (18 mph). Add throttle to sustain the slide. Release **Space** to recover grip. In a straight line, Space applies the rear brake.
- On touchscreens use **Ride**, **Brake** and **Rear**. On standard gamepads use **RT/R2**, **LT/L2** and **RB/R1**, respectively.
- **Controls** lets you rebind the keys. **Reduced camera motion** disables the rough-ground camera shake.

## Check a build

```sh
npm test
npm run build
npm run preview
```

The production site is written to `dist/`. After building, run `npm run check:first-ride-menu` to verify entry, pause, quick setup, and saved-ride navigation, or `npm run check:world-menu` for Route Atlas previews and selection. Run `npm run check:offroad-mode` for the separate selector, free-roam start and save/continue. `npm run check:night-aurora` checks the sky shader in real WebGL against the pre-change version (Git history required). Run `npm run check:handling` for a browser check of burnout, drifting, recovery and tunnel lighting. Browser checks default to Edge on Windows and Playwright-managed Chromium on macOS and Linux (`npx playwright install chromium`). Set `PW_CHANNEL` to select a browser channel or `PW_EXECUTABLE_PATH` to use an existing executable. Set `PW_SOFTWARE_WEBGL=1` for functional smoke checks on a machine without GPU acceleration, not for performance measurements.

Browser benchmarks and fresh captures go under `.source/runs/` by default. The checked-in previews and archived benchmarks support the [progress tracker](PROGRESS.md) and [performance reports](PERFORMANCE.md). The [wheel-by-wheel surface study](docs/benchmarks/m3-wheel-surface/README.md) records the split-grip change and the next manual dry/wet comparison.

See [asset sources and regeneration](ASSETS.md), [architecture](ARCHITECTURE.md) and the [realism plan](REALISM_PLAN.md).

