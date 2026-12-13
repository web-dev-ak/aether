# AETHER milestone report

This is a playable vertical slice with a working asset pipeline. The short drives and deterministic tests are described in [PERFORMANCE.md](PERFORMANCE.md). The production build is a static site. Shipping-quality art and full simulator acceptance remain in progress.

| Phase | Available in this build | Further work |
| --- | --- | --- |
| 1 · Core ride | Seeded continuous road, manual riding, auto-ride, keyboard, speed and gear HUD, per-cylinder audio synthesis, chase camera | Extend physical device testing |
| 2 · Alpine pass | Real HDR skies and asphalt maps, generated ridgelines, textured slopes, ground vegetation, trees, lake, sun and shadow, six original Sculta assemblies | Increase near-field vegetation detail, add biome-specific plants, improve rock faces and water edges |
| 3 · Handling | Per-bike torque, gears, grip, lean, braking, edge contact, relaxed/sport/simulation assists, two onboard cameras, live gauges, rear views, 23-joint procedural rider, independent wheel slip, ABS, traction control, animated chain and levers | Calibrate tire coefficients and suspension against measured data, improve low-speed balance and add recorded engine layers |
| 4 · Conditions | Fixed or advancing clock, 13 weather choices plus dynamic mode, road wetness and drying, precipitation, flashes and delayed thunder, fog, headlights, wet reflections, puddle masks and spray | Improve offscreen reflection coverage, local climate simulation, volumetric clouds, shadows and lighting transitions |
| 5 · Routes | Eleven selectable world presets plus a repeating continuous journey, roadside buildings, bridges, lit tunnels and water | Distinct local architecture, extensive scenery, diverse road topology, more natural landmark placement and smoother transitions |
| 6 · Garage and interface | Six selectable bikes, seven paint options, stripe toggle, sound preview, rebindable keyboard, three HUD levels, camera settings, save and resume, shared world links and PNG capture and depth-based lens blur | Additional liveries, true optical depth of field, free-flight photo camera and a more extensive accessibility pass |
| 7 · Performance | Worker generation, bounded section window, material batching, GPU instances, meshopt, adaptive resolution, display presets, diagnostics and touch controls | KTX2, more vegetation LOD levels, progressive loading, multi-hour runtime validation, measurements across more browsers, phones and GPUs |

## Scope of the world

Alpine Pass is the reference environment. The remaining presets draw on the same terrain, architecture and plant families, with different colour, species mix, altitude, mountain scale, atmosphere, ground cover and water treatments. Endless Journey chooses another preset roughly every 3,800 longitudinal units. Terrain masks blend near some boundaries. Lighting, geometry density and tree selection can still change visibly. Bridges and covered galleries recur at fixed longitudinal intervals. The game has empty roads and no race objectives.

## Known limits

- Roadside contact uses a forgiving corridor model. The scenery has no general collision mesh. An extreme orbit can intersect trees or terrain. Vehicle simulations are unsuitable for real-world training.
- One skinned rider uses per-bike reach and posture, procedural balance and two-link inverse kinematics. Clothing, seat and lever intersections can still occur at extreme angles. The gloves flex as a unit and there is no independent finger or cloth simulation. The mirrored view uses a shared rear camera. Dashboards share an instrument layout.
- Vegetation uses crossed cards and reduced distant detail. The ridgelines are camera-relative. Hard silhouettes can appear on steep slopes, and the lake uses an approximate reflection.
- Auto-ride is validated in accelerated simulation across four seeds. Device-specific long runs, every combination of tuning parameters, peripheral hot-plug behaviour and multi-hour memory use are still unverified.
- The film pass uses screen-space approximations. Reflections can disappear near the frame boundary. Lens blur can produce halos at silhouettes. Low and Medium use the direct renderer, as do captures above 12.5 million pixels and GPUs without floating-point render targets.
- The initial load includes all six bikes, two HDR skies and two compressed mountain panoramas. The build reports a large JavaScript chunk that includes Rapier's WebAssembly payload. A future loading pass can split the initial budget.
