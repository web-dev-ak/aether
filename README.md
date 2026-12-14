# AETHER — Endless Rides

A browser motorcycle game built with Three.js and TypeScript. Explore mountain passes, coastal roads and off-road terrain on six bikes.

![AETHER on Fjord Road](previews/range-fjord.jpg)

## Run locally

Use Node.js 24 or 26 with npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open [AETHER on localhost](http://127.0.0.1:5180/). The runtime models and textures are included in `public/`. The game runs without Blender or an asset rebuild.

## Check a build

```sh
npm test
npm run build
npm run preview
```

The production site is written to `dist/`. Browser benchmarks and fresh captures go under `.source/runs/` by default. The checked-in previews and archived benchmarks support the [progress tracker](PROGRESS.md) and [performance reports](PERFORMANCE.md).

See [asset sources and regeneration](ASSETS.md), [architecture](ARCHITECTURE.md) and the [realism plan](REALISM_PLAN.md).

