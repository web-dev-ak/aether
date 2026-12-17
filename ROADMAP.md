# AETHER milestone report

**Active work · Dedicated off-road free roam.** [Design and verification](docs/benchmarks/m10-offroad-mode/README.md). Off Road offers four seeded regions, optional dirt trails and travel on both terrain axes, separate from leaving an existing road. A desktop production candidate passed live trail departure, reload and Continue; reference quality and physical-device checks remain open.

**Verified slice · Night aurora.** [Sky checks](docs/benchmarks/m4-night-aurora/README.md). The Night Highway curtain is now shared by road and off-road maps. A controlled 19-profile shader check verified a visible curtain at night, unchanged daylight and dimming through cloud and haze. Full scene coverage remains open.

**Latest fix · Atlas rear-shock mounts.** [Model and motion evidence](docs/benchmarks/m6-atlas-rear-shock/README.md). Frame and swingarm brackets now visibly pin the shock at both ends. Both mounts stayed aligned in 107 sampled rear suspension poses; simulation physics is unchanged and road-speed review remains open.

**Previous pass · First-ride menu overhaul.** [Menu guide and verification](docs/benchmarks/m8-first-ride-menu/README.md). Start a fresh ride from the title, see the saved route before continuing, and use Ride Setup for quick changes. Settings keeps Advanced tuning available. Live Garage customization, key rebinding and photo capture need separate checks.

**Previous pass · Full-screen menu and world previews.** [Menu comparison and browser evidence](docs/benchmarks/m8-world-menu/README.md). Route Atlas adds a preview for all 15 choices, a draft route trace and setup controls without replacing the saved trip when browsing or applying from the title. Focused software-rendered production checks restored Sakura Hills and started a new Autumn Forest ride; there is no hardware or release sign-off.

**Previous pass · Six-bike Atlas-level detail pass.** [Per-bike status, asset costs and next checks](docs/benchmarks/m6-fleet-parity/README.md) · [Matched model comparison](docs/benchmarks/m6-fleet-models/README.md) · [Atlas bodywork comparison](docs/benchmarks/m6-atlas-bodywork/compare.html#front) · [Atlas reference study](docs/benchmarks/m6-atlas-bodywork/README.md). Vortex, Nomad, Spectre, Phantom and Monarch have individual detail passes, with Atlas retained as the reference. All six packed assets meet their budgets. Matched dry and wet cockpit and chase reviews remain open.

**Parallel work · Western Ghats.** [Agumbe views](docs/benchmarks/m5-ghats/compare.html#canopy) · [Understory geometry and tests](docs/benchmarks/m5-ghats/UNDERSTORY.md) · [Location studies](docs/GEOGRAPHY.md). Rooted ferns and seedlings are implemented. The newer matched scene captures, greater crown variety and a sustained wet cockpit ride are still open.

**Verified partial results.** Atlas clearance passed [270 sampled poses](docs/benchmarks/m6-atlas-clearance/README.md); full-lock visual review is still open. The [hydraulic route checks](tests/hydraulics.test.ts) cover the Atlas, Vortex and Nomad. [Per-wheel grip and spray](docs/benchmarks/m3-wheel-surface/README.md), the [suspension-linked camera](docs/benchmarks/m3-wheel-surface/CAMERA.md) and [shift-event scheduling](docs/benchmarks/m7-event-timing/README.md) have targeted tests. The [phase tracker](PROGRESS.md) lists 15 of 71 tasks complete and 0 of 8 visual studies passed. Neither the 18 ms p95 hardware goal nor the rendered endurance gate is verified.

**Next work** — [Realism production plan](REALISM_PLAN.md) · [Browse the eight visual benchmarks](REALISM_PLAN.html#eight-visual-benchmarks) · [Scene review tracker](REALISM_PLAN.md#visual-review). R1–R8 define the intended visual quality. The report below describes the current build.

This is a playable vertical slice with a working asset pipeline. The short drives and deterministic tests are described in [PERFORMANCE.md](PERFORMANCE.md). The production build is a static site. Shipping-quality art and full simulator acceptance remain in progress.

| Phase | Available in this build | Further work |
| --- | --- | --- |
| 1 · Core ride | Seeded continuous road, manual riding, auto-ride, keyboard, speed and gear HUD, per-cylinder audio synthesis, chase camera | Extend physical device testing |
| 2 · Alpine pass | Surveyed 3D mountains, layered rock and snow, dynamic sky and lake, wooded islands, cached forest shadows, six original Sculta assemblies | Increase near-field vegetation detail, add biome-specific plants, improve rock faces and water edges |
| 3 · Handling | Per-bike torque, gears, grip, lean, braking, edge contact, relaxed/sport/simulation assists, two onboard cameras, live gauges, rear views, 31-joint procedural rider, independent wheel slip, per-wheel wet/loose contact inputs and spray, ABS, traction control, animated chain and levers | Calibrate tire coefficients and suspension against measured data, improve low-speed balance and add recorded engine layers |
| 4 · Conditions | Fixed or advancing clock, 13 weather choices plus dynamic mode, road wetness and drying, precipitation, flashes and delayed thunder, fog, headlights, wet reflections, puddle masks and spray | Improve offscreen reflection coverage, local climate simulation, volumetric clouds, shadows and lighting transitions |
| 5 · Routes | Fourteen selectable regions plus Endless Journey, roadside buildings, bridges, lit tunnels, water and a Western Ghats understory pass | Distinct local architecture, extensive scenery, diverse road topology, more natural landmark placement and smoother transitions |
| 6 · Garage and interface | Six selectable bikes, seven paint options, stripe toggle, sound preview, rebindable keyboard, three HUD levels, camera settings, save and resume, a full-screen Route Atlas with 15 previews, shared world links, PNG capture and depth-based lens blur | Fleet detail verification, additional liveries, true optical depth of field, free-flight photo camera and a more extensive accessibility pass |
| 7 · Performance | Worker generation, bounded section window, material batching, GPU instances, meshopt, adaptive resolution, display presets, diagnostics and touch controls | KTX2, more vegetation LOD levels, progressive loading, multi-hour runtime validation, measurements across more browsers, phones and GPUs |

## Scope of the world

Alpine Pass is the reference environment. The remaining presets draw on the same terrain, architecture and plant families, with different colour, species mix, altitude, mountain scale, atmosphere, ground cover and water treatments. Endless Journey chooses another preset roughly every 3,800 longitudinal units. Terrain masks blend near some boundaries. Lighting, geometry density and tree selection can still change visibly. Bridges and covered galleries recur at fixed longitudinal intervals. The game has empty roads and no race objectives.

## Run locally

With Node and npm installed, run `npm ci` and `npm run dev` from the source folder. Open [the local game](http://127.0.0.1:5180/). To serve the prebuilt web archive, extract it and serve the directory containing `index.html` at the root of a local HTTP server. All runtime assets are bundled.

## Alpine landscape

[Recorded ride](previews/Alpine-Pass.webm) · [Mountain pass](previews/range-pass.jpg) · [Lake](previews/range-lake.jpg) · [Fjord](previews/range-fjord.jpg) · [Winter](previews/range-winter.jpg)

Start a fresh Alpine Pass ride to see the first lake opening. Drag to look across the water and press **F** for auto-ride. The existing **Mountains** control changes the relief. The **Continue** button still loads the saved route. Run `npm run test:highlands` on the local development server to check the scenery in Edge. Run `node tools/fjord.mjs --alpine` to record the pass with the live audio mix.

## Riding off-road

The instructions below apply to **existing road rides**. The separate [Off Road mode](docs/benchmarks/m10-offroad-mode/README.md) has independent regions and rules.

Steer through a gap in the guardrail. The start of Alpine Pass has open ground on both sides. The full HUD shows the road relative to the bike. Steer back through an opening, press **R** or use **Pause → Return to road** to recover. **F** rejoins the lane and starts auto-ride. Recovery keeps the odometer. **Continue** restores the saved off-road position.

[Leaving the pavement](previews/offroad-meadow.jpg) · [Turning back](previews/offroad-return.jpg) · [Browser checks](previews/offroad.json)

Run `npm run test:offroad` with the development server on port 5180 to check manual steering, off-road saves, recovery and re-entry.

## Known limits

- Trees, large stones, buildings and posts use approximate collision footprints. Small rocks and vegetation can be ridden through. Ground contact assumes the wheels stay planted. An extreme orbit can intersect trees or terrain. Vehicle simulations are unsuitable for real-world training.
- One skinned rider uses per-bike reach and posture, procedural balance and two-link inverse kinematics. Clothing, seat and lever intersections can still occur at extreme angles. The index and middle fingers follow each lever. The remaining fingers follow the palm. The jacket, cuffs and hem use speed and suspension driven morph targets. The Atlas also has a folded hood. The full-lock tests sample both levers and the Vortex cuff against the tank width. The Atlas knee/shoulder refit passed 270 synthetic poses, not a continuous collision guarantee. The [live rear views](docs/benchmarks/m6-mirrors/README.md) include animated shoulders, sleeves and the mounting hardware. The Nomad has a round gauge. The Atlas uses a body-mounted TFT with a Road / Trail indicator and offers removable side panniers in the Garage. The Vortex uses a wide display.
- Nearby firs have instanced branches over a textured core. Broadleaf and distant trees use crossed cards. The survey is scaled and repeated, and the far end of the central valley blends into view with distance. The reflection updates at a reduced cadence and excludes vehicles. Steep road cuts can still have hard edges.
- The accelerated auto-ride simulation passed 1,000 km across four seeds. Device-specific long runs, every combination of tuning parameters, peripheral hot-plug behaviour and multi-hour memory use are still unverified.
- The film pass uses screen-space approximations. Reflections can disappear near the frame boundary. Lens blur can produce halos at silhouettes. Low and Medium use the direct renderer, as do captures above 12.5 million pixels and GPUs without floating-point render targets.
- The initial load includes all six bikes, two lighting maps and a lossless height field. The build reports a large JavaScript chunk that includes Rapier's WebAssembly payload. A future loading pass can split the initial budget.
