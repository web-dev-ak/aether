# M5.4 · Arch crossings

[Compare eight views](compare.html#coastprofile) · [Sculta source](../../../models/viaduct.pipe) · [Generator](../../../tools/viaduct.mjs) · [Preview](../../../previews/viaduct.png) · [GLB](../../../public/assets/viaduct.glb)

The Pacific Coast reference shows daylight between two concrete ribs and the deck, shadow beneath the span and a low open parapet framing the sea. The new model uses a 104 m central arch within a 160 m crossing, 4 m cap sections and balusters at 0.8 m intervals. These are game dimensions. Pacific Coast and Himalayan Ridge share this design. Journey chooses the region at deck centre. Other regions retain the beam bridge.

The 12,768-triangle source GLB supplies a reusable vertex template. A terrain worker fits it to the road and banks before streaming. The centre tile owns the concrete batch. The existing road stays continuous and the pavement shader draws flush expansion seams. Smaller bank stones use lighter geometry while the large rocks retain their contacts. In 16 matched camera checks, the new views used 5–37 fewer draw calls and 37,048–64,314 more triangles than the original crossings.

## Reproduce

- Run `npm run assets:viaduct` to regenerate the model, preview and manifest.
- Run `npm run check:bridges` to render eight stills per region and ride across each span. The comparison keeps four pairs per region at 1600 × 900, seed 8347291, Atlas 1250, dry, quality 2.
- Run `node tools/benchmark.mjs coast-fixed-bridge spiti-fixed-bridge` for the separate 1080p [timing run](timing.json). See [performance notes](../../../PERFORMANCE.md).
- Run `npm test -- tests/viaduct.test.ts` for template transfer, fitted supports, deck scheduling and surface checks.

The moving checks cover roughly 1,114–1,349 m at a cruise setting of 102 km/h. Both traverse the 1,152–1,312 m deck and shift the world origin once at 1,280 m. No collisions, missing samples or overflows were recorded.

| Route | Original | Updated | Updated ride samples |
| --- | --- | --- | ---: |
| Pacific Coast | [Report](before/coast.json) | [Report](after/coast.json) | 1,085 |
| Himalayan Ridge | [Report](before/spiti.json) | [Report](after/spiti.json) | 1,357 |

## Sustained riding

[Original and updated measurements](sustained.json) · [Repeat with reversed route order](repeat.json) · [Comparison script](../../../tools/compare-crossings.mjs)

The 60 s replay follows the approach, deck, tunnel and next open bend. Each ride begins at 930 m, crosses six floating origins and ends around 2.4 km. A fixed 60 FPS cap runs on a faster display, so even a steady ride can alternate between roughly 14 and 21 ms. The reports count intervals longer than 33.4 ms after 5 s of warmup. Each long frame is listed as a pair of station in metres and interval in milliseconds.

The main view keeps its original mountain grid. Drawing nearby patches first lets depth testing reject obscured terrain. Fully coastal terrain skips the unrelated inland height lookups. The water camera samples every other row and column of the survey mesh, preserving the shading and reflection buffer size. This can soften small features in reflected peaks. The full grid is restored before the next main draw.

To repeat, build each revision with `npm run build:benchmark` and run the commands below in PowerShell. Save each printed capture directory. Run benchmarks separately from builds and tests.

```powershell
$env:SECONDS_PER_RUN = '60'
node tools/benchmark.mjs coast-fixed-bridge spiti-fixed-bridge
node tools/benchmark.mjs spiti-fixed-bridge coast-fixed-bridge
```

Run `node tools/compare-crossings.mjs BEFORE_DIR AFTER_DIR` for each pair. The tool checks the browser, renderer, replay, settings, resolution, simulation checkpoints and ride continuity. The median triangle count for reflection frames includes the main scene. GPU reflection time counts only actual captures.

## Open checks

R4 remains open. The seams are visual only, with no joint sound or wheel impulse. The piers have no separate drive-under collision. Review tighter bends, smooth banks behind the arch and the approximate waterline foam. A region-specific alternative for the Himalayan span would reduce repetition.
