# AETHER — Endless Rides

A browser motorcycle game built with Three.js and TypeScript. Explore mountain passes, coastal roads and off-road terrain on six bikes.

Choose **Start Ride** to play immediately in Endless Journey. If you have a saved trip, **Continue** shows its route and distance; **New Ride** opens the visual map picker without changing that save. Use **Explore Worlds** on a fresh profile if you'd rather pick the scenery first. The Route Atlas shows in-game previews of 15 world options. [Compare the 12 Endless Journey landscapes](docs/benchmarks/m5-landscapes/compare.html).

While riding, **Pause** gives you a clear **Resume Ride** action. Use **Ride Setup** for camera, weather, time, and auto-ride. Open **Settings** for preferences you don't need to adjust mid-ride, or **Controls** for driving help and rebinding.

![AETHER on Fjord Road](previews/range-fjord.jpg)

## Run locally

Use Node.js 24 or 26 with npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open [AETHER on localhost](http://127.0.0.1:5180/). The runtime models and textures are included in `public/`. The game runs without Blender or an asset rebuild.

## Riding controls

- Steer with **A / D** and accelerate with **W**. Cross an open shoulder to go off-road. **R** returns the bike to the road.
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

The production site is written to `dist/`. After building, run `npm run check:first-ride-menu` to verify entry, pause, quick setup, and saved-ride navigation, or `npm run check:world-menu` for Route Atlas previews and selection. Run `npm run check:handling` for a browser check of burnout, drifting, recovery and tunnel lighting. Browser checks default to Edge on Windows and Playwright-managed Chromium on macOS and Linux (`npx playwright install chromium`). Set `PW_CHANNEL` to select a browser channel or `PW_EXECUTABLE_PATH` to use an existing executable. Set `PW_SOFTWARE_WEBGL=1` for functional smoke checks on a machine without GPU acceleration, not for performance measurements.

Browser benchmarks and fresh captures go under `.source/runs/` by default. The checked-in previews and archived benchmarks support the [progress tracker](PROGRESS.md) and [performance reports](PERFORMANCE.md). The [wheel-by-wheel surface study](docs/benchmarks/m3-wheel-surface/README.md) records the split-grip change and the next manual dry/wet comparison.

See [asset sources and regeneration](ASSETS.md), [architecture](ARCHITECTURE.md) and the [realism plan](REALISM_PLAN.md).

