# AETHER — Realism production plan

**Endless Rides · Working plan for Codex · 17 December 2026 · Baseline v2.5**

Build one stretch of road that feels worth riding twice. A rider should be able to slow down beside the fjord, hear the engine settle, look across real water at a fixed mountain ridge, turn onto the gravel, and feel the front tire find pavement again. The whole sequence has to hold up under the player's hands.

**Current priority · Dedicated off-road free roam.** The first playable pass adds separate On Road and Off Road choices, four regions, optional trails and two-axis travel. A desktop production candidate passed Chachuna’s live trail departure, reload and Continue, plus On Road re-entry. Visual parity and device checks remain open. [Design and verification](docs/benchmarks/m10-offroad-mode/README.md)

**Impact study.** Low exposed stones lift each wheel in turn. Solid obstacles still stop centered hits and slow glancing hits without snapping heading. [Impact verification](docs/benchmarks/m3-impact/README.md)

**Ramp study.** Fast planar ramps support longer gravity-driven flight. Wheel spin affects pitch and the first tire to touch carries load before the second. [Airtime verification](docs/benchmarks/m3-airtime/README.md)

**Verified slice · M4.4 Aurora across maps.** The Night Highway curtain now appears in clear nighttime skies on On Road and Off Road. An isolated WebGL check passed all 19 mode profiles, with no daylight change and attenuation from cloud, haze and occlusion. [Sky checks and limits](docs/benchmarks/m4-night-aurora/README.md)

**Latest fix · M6.3 Atlas rear-shock mounts.** A chassis bracket and a swingarm bracket now visibly pin the Atlas 1250 shock at both ends. The packed model kept both eyes aligned across 107 rear-travel samples and remains within the asset budget. [Model and motion evidence](docs/benchmarks/m6-atlas-rear-shock/README.md)

**Previous M8.1 slice · First-ride menu overhaul.** The title separates Start Ride, Continue and New Ride. Pause gives Resume Ride its own action; Ride Setup handles immediate changes, and Settings puts deeper tuning under Advanced. The production browser reached fresh and saved rides on desktop and emulated touch. [Menu guide and verification](docs/benchmarks/m8-first-ride-menu/README.md)

**Previous M8.1 slice · Route Atlas.** The world browser shows 15 distinct previews. Focused software-rendered production checks restored the saved Sakura Hills ride, discarded a paused Red Canyon draft, and started a live Autumn Forest ride through emulated touch. [Menu comparison and exact test limits](docs/benchmarks/m8-world-menu/README.md)

**Previous pass · M6.3 Six-bike detail pass.** Use the Atlas 1250 as the detailing reference without copying its parts onto other bike classes. [Fleet status and measured asset costs](docs/benchmarks/m6-fleet-parity/README.md) · [Matched model comparison](docs/benchmarks/m6-fleet-models/before-after.jpg) · [Atlas bodywork study](docs/benchmarks/m6-atlas-bodywork/README.md) · [Sampled rider clearance](docs/benchmarks/m6-atlas-clearance/README.md). Five bikes now have their own detail pass alongside the Atlas reference. Packed budgets, matched studio captures and targeted checks are verified; wet and dry on-road reviews remain open.

**Parallel work · M5.3 Western Ghats vegetation.** The [understory pass](docs/benchmarks/m5-ghats/UNDERSTORY.md) added rooted fern and seedling forms and reduced packed geometry across the sampled Ghats chunks. The [earlier eight Agumbe views](docs/benchmarks/m5-ghats/compare.html#shelf) are a comparison reference. New matched live captures, crown diversity and a sustained wet cockpit ride still need review. [Location studies](docs/GEOGRAPHY.md)

**Shipped checks, not visual approvals.** [Atlas clearance](docs/benchmarks/m6-atlas-clearance/README.md) found no failing knees or shoulders in 270 sampled poses after the refit. [Packed hose checks](tests/hydraulics.test.ts) exercise steering and fork travel on the Atlas, Vortex and Nomad. [Split wheel-surface response](docs/benchmarks/m3-wheel-surface/README.md), the [suspension-linked camera](docs/benchmarks/m3-wheel-surface/CAMERA.md) and [sample-clock shift timing](docs/benchmarks/m7-event-timing/README.md) have targeted evidence. [Atlas streaming tests](docs/benchmarks/m6-stream/README.md) measured a 97.6% first-crossing upload reduction; the 18 ms p95 hardware goal, live bodywork checks and all eight visual approvals remain open.

[Eight visual benchmarks](#eight-visual-benchmarks) · [Review results](#visual-review) · [Earlier references](#reference-shots) · [Acceptance tests](#acceptance-tests) · [Work order](#work-order) · [First five changes](#first-five-changes) · [Handoff](#handoff)

## Phase tracker

Each task counts once. Remaining work includes active and blocked tasks. Counts describe checklist progress. They do not estimate time remaining or visual quality.

### Priorities by visible impact

Use this order for the wider realism program. Dedicated off-road free roam is the current implementation slice. Fleet details still need the same chase and cockpit checks at riding speed. Keep the task IDs stable for evidence and use the milestone dependencies below for final sign-off.

| Order | Focus | What should change during a ride |
| --- | --- | --- |
| 1 | M4.4 air and daylight | Separate the foreground, tree line, water and peaks. Keep the bike readable through shade. [Compare the first pass](docs/benchmarks/m4-light/compare.html) |
| 2 | M5.1 pavement and M5.6 wet surfaces | The Alpine bend now shows weathered paint, repaired asphalt and a broken gravel edge. Local water changes grip, tire sound and spray at each wheel. [Compare dry and wet views](docs/benchmarks/m5-pavement/compare.html) |
| 3 | M4.3 calibration, M4.5 contact shadows, M4.6 shimmer and M5.3 vegetation | [Compare the lighting](docs/benchmarks/m4-shadows/compare.html) and [inspect the new scenery](docs/benchmarks/m5-landscapes/compare.html). [Inspect foliage stability](docs/benchmarks/m5-foliage/compare.html). [Check roads and wheels in motion](docs/benchmarks/m4-motion/compare.html). [Inspect the forest floor and regional plants](docs/benchmarks/m5-verge/compare.html). |
| 4 | M2 route foundation, M4.1–2 terrain and M5.2 cliffs | Use the [regional location studies](docs/GEOGRAPHY.md) and keep the same ridge through a long turn. Show the next road section across the valley and give exposed cuts depth. |
| 5 | M3 tire and surface calibration, M6.1 and M6.4–7 rider motion, M7 audio | Match tire slip, rider weight, camera and engine response in one recorded turn and off-road return. |
| 6 | M5.4–5 roadside structures and water, M6.3 small details | Finish the bridge, shoreline and close-up mechanical details in the approved light. |
| 7 | M4.7 and M5.7 scene checks, M8–10 integration and release | Validate the full ride, expand to new regions, then test devices and long sessions. |

If a change introduces a visible hitch, unstable contact or a broken camera, fix that regression before starting the next visual pass.

[All tasks in Markdown](PROGRESS.md) · [Bike comparison](docs/benchmarks/m6-02/compare.html) · [Measured results](docs/benchmarks/m6-02/README.md) · [Scene approvals](#visual-review)

## The ride we are building

**The first acceptance target is a continuous 2.4 km Fjord Road ride on the Nomad 650.** Start in rider view under late-afternoon light, with manual controls and real-time audio. The Nomad already has the uneven twin firing pattern that suits the Scrambler reference. Keep the bike's own design and performance. Use the Vortex R1000 on Alpine Pass to catch changes that only work at one speed, on one engine, or from one angle.

Preserve the peaceful, open-ended ride. The player can use a keyboard, gamepad or touch, switch to auto-ride, explore beyond the road, stop, look around, take a photo and resume. Keep all five riding views, adjustable assists, quiet menus and the configurable corner FPS meter. No compulsory racing, scoring, traffic or unlocks. Retain the current default route and saves while the new route is experimental.

### What the player sees, hears and feels

| Distance along the proposed route | Scene direction | Interaction that proves it works |
| --- | --- | --- |
| 0–180 m | A pull-off beneath a cut in damp slate. One crooked birch catches the sun. The water is only visible through gaps. | Idle, blip, turn the bars, pull away slowly. Cables turn with the fork. The rumble changes under load and the rider's feet settle on the pegs. |
| 180–520 m | A tightening left bend runs in shade. Broken edge paint, a repaired drain and loose stones trace the slope. | Brake and lean. Fork dive leads the rider's weight shift. Eyes lead the bend. Shadows cross the tank and gloves without flicker. |
| 520–910 m | Trees fall away at a rock spur. A silver guardrail frames the first long view across the fjord. | Accelerate through a gear change and glance right. Posts sweep by, the near island moves slowly, the far peak holds its shape. |
| 910–1,320 m | The road dips toward a short bridge over a feeder stream. Exposed rock grades into wet shingle and reeds. | Roll off. Hear separate front and rear deck joints, the exhaust on the overrun and a brief change in wind exposure. |
| 1,320–1,760 m | A gravel lay-by curves behind a bluff. Open entrances have visible, terminated rail ends. | Leave the asphalt, arc on loose gravel, stop at the shore, turn back. Tire noise, steering, dust, prints and suspension agree. No invisible lane pull. |
| 1,760–2,080 m | A short gallery cuts through the headland. A wet seam catches light at the entrance. | Darkness adapts gradually. Reflected motor sound rises under the roof and dies away at the exit. The road stays legible. |
| 2,080–2,400 m | A rising right bend opens onto a second basin with a distinct skyline and one distant boathouse for scale. | Stop, orbit, switch to chase, look back and continue into a new section. The route, tracks and skyline persist behind the bike. |

These are **design distances in metres**, separate from the legacy station coordinate `s`. Author sightlines and the timing of reveals first. Let the player ignore the intended path at any point. Review a dry ride, the same ride during rain and drying, and one night pass with headlights.

## Evidence from the current build

![Current rider view on Fjord Road](previews/range-fjord.jpg)

*Current Fjord Road. Use the rail, the road edge, the bare cliff, the instrument and the opposite shore as comparison points. This image documents v2.5.*

| Finding | Consequence for this plan |
| --- | --- |
| [Alpine timing log](previews/soak-alpine-v2.5.json) recorded 2,686 intervals over 45.106 s in headless Edge. Average 59.55 FPS. Individual five-second windows had p95 times of 20.9–27.8 ms. Worst interval was 92.5 ms at startup and 41.7 ms later. | Test slow frames, responsiveness and cold start independently. The sampled buffer grew from 1152 × 648 to 1843 × 1036 in a 1920 × 1080 viewport. Native 1080p performance is still unproven. |
| [Side-view check](previews/stability-v2.5-high.json) found less than 0.001 px horizontal variation in 391 samples on a flat straight at reduced resolution. | Retain that test. Add curving, braking, uneven ground, route crossings, camera changes and rider view. One clean projection does not isolate the cause of every hitch. |
| [Mountain renderer](src/range.ts) already displaces 3D geometry using [survey relief](tools/relief.mjs). A far valley lift uses camera distance from 2,120 to 3,990 m, and the terrain repeats. | Track fixed ridges through motion. Remove any camera-driven deformation. Strengthen the middle distance, basin boundaries and the physical connection to the lake. Keep the panorama request test. |
| [Road](src/road.ts) uses four waves along a single forward axis. [Ground](src/ground.ts) changes its grid step with quality. [Terrain](src/terrain.ts) generates scenery and collision candidates together. | Real switchbacks need a different route representation. Establish one authoritative ride surface and stable obstacle IDs before changing scenery density or streaming. |
| [Physics](src/physics.ts), [presentation](src/presentation.ts) and [camera](src/machine.ts) already support fixed steps, interpolation, lean, slip, suspension and assists. Wheel contact remains constrained. | Inspect contact, pose and camera traces separately. Calibrate one motorcycle, then generalize. Protect the 120 Hz simulation and test what happens when a frame is late. |
| [Rider](src/rider.ts) has a skinned 31-joint rig and limb IK. [Audio](src/audio.ts) feeds a [synthesis worklet](src/motor.worklet.ts). | Check contact through steering lock, cloth motion and rider balance. Add timestamped engine events, measured tuning and licensed recording layers. |
| [Current limitations](ROADMAP.md) include coarse prop contacts, mirror occlusion, reduced reflection cadence and all six bikes loading together. | Spend the first asset and rendering budgets on the selected bike and the player's actual line of sight. Measure streaming before adding content. |

Read [architecture](ARCHITECTURE.md), [performance notes](PERFORMANCE.md) and [asset provenance](ASSETS.md) before modifying their respective systems. Existing results are useful controls. They do not establish release readiness or a single root cause for the reported roughness.

## Reference shots

Treat the supplied projects and clips as visual and acoustic references. Keep original files local. Do not redistribute source footage, art, music or code without rights. No outside benchmark substitutes for driving this build.

| Reference and inspection point | Specific lesson | Recreate and judge in AETHER |
| --- | --- | --- |
| THE PERFECT ROAD, Triumph Scrambler 900, Arrow exhaust, `wjAmhZxNmBI` at 3.0, 9.3 and 15.5 s | Tank and round instruments occupy the lower frame. Gloves and mirrors establish scale. Worn slate-grey pavement, broken paint, sunlit yellow leaves, rock and silver rail move at different speeds. | Match eye height, horizon, visible tank fraction and relative motion on the Nomad. Compare the loaded twin, shift interruption, roll-off and wind at matched perceived loudness. Account for vertical video framing. |
| Jeep Pass, local `../jeep-pass-master/README.md` and `checks/round-6/chase.jpg` | A deliberately composed 2.17 km climb with five hairpins and 177 m of rise. The crowned road, tire paths and snowbanks share geometry. Low sun reveals branch and snow volume. | Drive a sustained bend, reverse the view and check the road cut below. Compare snow contact and wheel travel. Evaluate its scripted film separately from its live renderer. |
| Watershed, local `../watershed-main/docs/03-basin.jpg`, `04-descent.jpg` and `docs/production.md` | Interlocking ridges, drainage, uneven forest edges, directional glints and grounded shorelines. Its documented offline production averaged about 20 s per finished frame including overhead. | Reproduce depth with terrain, light and vegetation at interactive cost. Compare foreground, intermediate spurs, basin and skyline. Use the rapids and breakers studies only where water is moving. |
| MabraX `2128844920253292544` at 4 and 8 s | Light catches humid air between trunks. Reeds and fine ripples establish water scale. | Repeat the bend after rain. Rays must disappear behind rock, and reeds must grow from the shallows. |
| Michael J Paulus `2128995719147139072` at 4 and 8 s | Mesa strata remain visible through distance haze. Backlit dust hangs behind the vehicle. | Reserve for the Red Canyon expansion. Review strata continuity, low scrub and the delay between slip and dust settling. |
| invalidUsername.x `2130752854201610242` at 4–8 s | Curved tire marks and displaced sand follow wheel paths. The plume persists after the turn. | Compare a slow turn, hard exit and second pass over the same tracks. Keep deformation local and deterministic. |
| Earlier AETHER lag recording, `recording-aether-endless-rides-mxlsuynue2yn.mp4` | A symptom reference for visible judder. Encoding can introduce its own cadence. | Reproduce the same maneuver with frame timestamps, bike pose, camera pose and direct display observation. Compare the captured video against live playback. |

Use [engine-audio](https://github.com/markeasting/engine-audio) and [engine-sim](https://github.com/ange-yaghi/engine-sim) for sound design comparisons, [Horizon Drive](https://github.com/vuyp/horizon-drive) for driving presentation and [Three.js Water Pro](https://www.threejswaterpro.com/) for water behavior. Evaluate specific techniques against the same shots, license and GPU budget before adopting anything. The deliverable stays a Three.js browser game.

## Eight visual benchmarks

**The eight supplied images define the visual finish for AETHER.** A player should be able to ride into each composition, stop in it, look back, leave the asphalt where the terrain allows, and see the same place from a different angle. A resemblance from one parked camera earns a review. Acceptance requires the scene to hold up in live play.

The most consequential difference from v2.5 is the **middle distance**. In the coast capture the shoulder falls toward an expanse of water. In R2 the rail leads past a rock cut, another section of road, successive headlands, then sea stacks. Each overlap explains how far away the next one is. In R7 the road and river remain independently traceable for much of the valley. Establish those relationships with geometry before refining textures or fog.

| Reference | Camera and composition | Decisive evidence in motion |
| --- | --- | --- |
| [R1 · Ice Pass](#r1-ice-pass) | Close adventure chase, rider and bike about 50% of frame height | Two tire paths cross compressed snow. Headlight, plume and grip change on the same strip. |
| [R2 · Coastal Pass](#r2-coastal-pass) | Low sport chase, about 50% tall and left of center | The road disappears and returns on a farther spur. A narrow sun path moves across sea and pavement. |
| [R3 · Wet Alpine cockpit](#r3-wet-alpine-cockpit) | First person, screen crest about 45% down the frame | Distinct mirrors, clear instruments, glass droplets, reflective lanes and waterfalls survive one bend. |
| [R4 · Coastal arch bridge](#r4-coastal-arch-bridge) | Close chase, primary about 48% tall, second figure about 20% | The entire visible span can be ridden. The visible supports, deck and wheel contacts agree. |
| [R5 · Red Canyon](#r5-red-canyon) | Front three-quarter tracking view, about 45% tall | A layered canyon retains its mass from the shoulder. A slip-driven plume trails the bike. |
| [R6 · Redwood forest](#r6-redwood-forest) | Centered chase, about 38% tall | Trunks interrupt light shafts. Sun patches travel across the road, leathers and tank together. |
| [R7 · Highland valley](#r7-highland-valley) | Elevated wide chase, about 19% tall | Road and braided water lead toward the same valley floor. Both remain coherent during descent. |
| [R8 · Pacific ridge](#r8-pacific-ridge) | High oblique view, about 15% tall | A marine cloud bank partly conceals the sea below the road. Cliffs, rails and glints separate under parallax. |

### How to read the studies

The order follows the attachments, including distinct files with similar names. Each study uses a full-frame documentation copy. The [source register](docs/realism/references.json) records the original names, SHA-256 hashes, comparison images and sample coordinates. The images stay outside the game's asset directory. Keep artwork, overlays and sample data out of runtime materials.

**Framing.** Positions are approximate visual readings of the original 2688 × 1512 frames. Measure from the top left. Character height spans the helmet to the lowest visible tire contact. Use these proportions to block a comparable 16∶9 camera with physically sized motorcycles. For other displays, preserve the sightline, bend exit, hands and wheel clearance. A single frame cannot determine lens, speed, suspension tuning or exact terrain dimensions.

**Tone and color.** Each reading uses a 32 × 32 patch on the original PNG. [The measurement tool](tools/measure-references.mjs) computes 0.2126 R + 0.7152 G + 0.0722 B on sRGB code values and rounds the median on a 0–255 scale. A swatch shows the median of each color channel separately. Judge the order of shadow, surface and highlight on comparable materials. These samples include the effects of lighting and grading. Avoid using them directly for light intensity or material albedo. Run `node tools/measure-references.mjs` to check the samples with the original PNGs in the parent directory or in `AETHER_REFERENCE_DIR`.

**Reading the screen.** The images repeatedly reserve the lower corners for navigation and instruments and leave a clear path through the middle. Preserve that hierarchy with AETHER's quiet HUD and customizable FPS corner. Keep the upper field clear for clouds and ridge lines. Test optional navigation for contrast against snow, dark forest and glare. In cockpit view favor the bike's real gauges and avoid duplicate readouts. Treat generated race labels, numbers, timers, watermarks, branded marks, malformed parts and conflicting signs as incidental. Keep the solo free ride and existing controls.

**Palette checks.** The packed lane in R1 is blue-grey `#414e5d`, yet its headlight patch approaches neutral `#e5e4dd`. A blanket blue tint would erase the distinction. In R4 compare a cool bike shadow `#3c3c40` with warm sunlit asphalt `#a78768`. In R5 the near rock `#b17351` gives way to a softer, less saturated distant mesa `#b0a6a5`. In R7 open air pushes the far ridge toward blue `#94a7b6`. Test direct sun, sky fill and distance haze independently before applying a regional grade.

**Production order.** Study R2, R3 and R6 together on the first Fjord route. R2 tests open depth, R3 tests everything within arm's reach, and R6 tests the transition from shade to light. Apply the bridge and high-view tests from R4 and R8 before locking the world representation. Give R1, R5 and R7 early surface and terrain prototypes. Build their finished regional scenes in M9. Every reference keeps its own open result through [visual review](#visual-review).

## R1 Ice Pass

![R1 · Adventure motorcycle on a blue-hour pass, through snow-laden firs and plowed banks](docs/realism/R1.webp)

*Target 01 · Winter at blue hour. Compare with [v2.5 winter](previews/range-winter.jpg), where the road and verge merge into a broad pale surface and distant tree groups leave the foreground exposed.*

### What makes the image work

The rear wheel sits just left of center. The road bends around a right-hand rock shelf while the left side falls away. A tall, snow-heavy fir crosses the distant slopes. Dark tree groups climb the lower mountain, thin into snow gullies, and yield to exposed facets at the crest. The pink break in the sky is small. Blue ambient light still defines the snow, clothing and metal.

Look down the lane. The dark wheel-polished paths curve with traffic, separated by streaks of compacted snow and bordered by granular ridges at the rail. The sampled packed lane is **76**, the plowed bank **192** and the headlight patch **228**. A fork of exposed stone or dark fir remains readable against every bright layer. The tail lamp gives the rider a small warm focal point.

### Build and prove

- **Ground and trees · M2, M5, M9.** Derive ice, compressed cover, loose powder, exposed paint and plow ridges from crossfall, prior wheel paths, shade and temperature. Accumulate snow on upward-facing rock shelves, branches and rail tops. Leave underside gaps, drooping branch tips, bent twigs and intermittent shrubs. Use wind exposure to break the tree line. Preserve rail height above accumulated snow.
- **Light and machine · M4, M6.** Project a low, asymmetric pool of light onto the actual crown and bank. Give nearby flakes brief highlights within the beam. Separate distant fine snowfall from the denser spray at the rear tire. On the Atlas, expose spokes, tread blocks, luggage rack, shield, exhaust and fabric folds. Let powder collect on shoulders and rear-facing hardware over time.
- **Ride · M3, M7.** Enter on a compressed path, ease across the loose center, apply the brakes in a settled pose, roll onto the open turnout, then ride back across both tracks. Use the same surface state for grip, sink, tire hiss, ABS, spray, print and recovery. Follow front and rear wheels independently.

**Reject** a uniformly white road, snow glowing under the bike, flakes stuck to screen coordinates, printed tracks unrelated to wheel motion, full dry-road response on ice, or a plume while standing still. Hold the camera after stopping to watch airborne powder settle while ambient snowfall continues.

## R2 Coastal Pass

![R2 · Low chase behind a red sport bike on a cliff road facing a bright coastal sunset](docs/realism/R2.webp)

*Target 02 · Low golden sun. Compare with [v2.5 coast](previews/range-coast.jpg). The present grassy shoulder and distant opposite slope leave little sense of the cliff supporting the road.*

### What makes the image work

The motorcycle fills the lower left, centered around 41% of the width. Both wheels have room below them. The eye travels from the rear tire past the red tail, over the nearest bend, around the bright rock face and along a second thin strip of pavement. The ocean horizon sits about one third down. The sun near 80% of the width balances the bike. Distant headlands get softer with each overlap.

Warm light exposes vertical fracture planes, pine trunks and dry grass. At the road edge the steel beam changes to masonry-supported spans. Aggregate, repaired patches and worn paint interrupt the glint. Sampled tones progress from **40** in a rock split to **114** on the worn lane, **178** on a pavement glint and **245** on the sea glint. That separation preserves the rider's silhouette against the brightest part of the scene.

### Build and prove

- **Route · M2.** Draw the road as a shelf cut into the hillside. Model a retaining toe, narrow gravel verge, alternating rock noses and coves. Hide part of the next bend behind a spur and let it reappear at the correct height. Keep the near lane wide enough for readable steering. Add a second distant spur and offshore rocks at different depths.
- **Materials · M4, M5.** Align cliff fractures with the exposed faces. Place scrub in seams and pine roots above the cut. Vary edge deposits where debris collects. Build long grazing reflections with filtered asphalt normals and localized smoothness. Give the ocean a tighter moving highlight. Keep the top faces of rails bright and their undersides cool.
- **Bike and camera · M1, M6.** Use the Vortex for the close sport comparison and the Nomad for the Fjord transfer. Keep tire rubber, hot exhaust metal, brake edges, black leathers and the red clear coat distinct in shade. Support a tuck with relaxed elbows, loaded outside leg and visible knee armor. Keep the exit visible when the bike leans. Limit motion blur to actual relative movement.

**Ride and reject.** Take the double bend at constant speed, open the throttle, then coast to a viewpoint and look right. Repeat with the sun behind the camera. Reject disconnected future road, a painted sun streak, bright reflections that survive full shadow, a continuously smoking tire or a chase camera that obscures the next steering decision.

## R3 Wet Alpine cockpit

![R3 · Wet windscreen, instruments, gloves and two mirrors below an Alpine bend and waterfalls](docs/realism/R3.webp)

*Target 03 · Clearing rain. Compare with [v2.5 rider view](previews/range-bend.jpg). Inspect the thickness of the screen, the switchgear and the gap between the top of the instruments and the bend.*

### What makes the image work

The windshield rises to about 45% of the frame height. The mirror pair spans roughly 62% of the width. Their centers sit near one quarter and three quarters across, with the instrument cluster centered around 66% down. Hands enter from the lower corners. The bend is visible just above the screen, framed by stone and steel on the left and a damp grass bank with delineator posts on the right.

There are three different wet surfaces. Beads and joining rivulets sit on clear plastic. Rounded drops distort the metallic tank reflection. Shallow, broken sheets of water occupy low spots in the asphalt. The sampled damp lane is **149** and the sky reflection **223**. The brightest streak changes direction with the road. Two thin falls on separate cliff shelves, drifting valley mist, dark firs and sunlit meadow supply scale beyond the controls.

### Build and prove

- **Cockpit · M6.** Start with real hard points on the Vortex. Model the windscreen rim, mounting holes, fasteners, top yoke pockets, fork adjusters, ignition, brake reservoir with a fluid line, cables, textured grips and stitched glove panels. Check the view on the unfaired Nomad too. Retain each bike's own instrument design and eye position.
- **Optics · M1, M4, M6.** Give each mirror its own origin, orientation, crop and occlusion. Use a visible roadside post as a timing marker as it passes into each reflection. Anchor droplets to the glass and tank UVs. Combine gravity, airflow, merging and drying. Keep the display and glove silhouettes stable when the scenery moves. Render gauge values from the same state as the drivetrain.
- **Water and grade · M2, M5.** Trace the stream above each fall, the broken descent and a receiving channel or mist pocket. Place puddles from crown and drainage, keep rough islands within the wet lane and continue reflected light through the bend. Shade openings in the canopy and spray below the falls with the same sun.

**Ride and reject.** Approach while rain eases, pull a lever, shift, pass a post, brake into the bend, then stop. Check the screen through a slight head turn and a camera switch. Reject mirrored copies of the same view, phantom digits, sliding hands, drops over the HUD, a uniformly mirrored road, a wandering screen edge or falls with no upstream catchment.

## R4 Coastal arch bridge

![R4 · Two motorcycles leaning toward an arch viaduct with the coast beyond](docs/realism/R4.webp)

*Target 04 · The crossing is visible before the player reaches it. Compare with [v2.5 bridge](previews/range-bridge.jpg), where much of the structure disappears into smooth surrounding slopes.*

### What makes the image work

The approach, the arch over empty space and the climb around a distant cut are visible together. The deck sweeps away toward the upper left. Openings between piers expose the depth below it. Tall trees at right cast diagonal shadows across the bend. The low sun and ocean pull the eye in the opposite direction, keeping the silhouette of the crossing readable.

The nearer rider's helmet sits around 42% down the frame. The smaller, yellow motorcycle describes the turn ahead. Their different lean phases communicate direction and distance. The sampled road falls from **139** in sunlight to **60** in the leading bike's shadow. Under the arch a sample reaches **33**. Contact beneath the rear tires is more localized than the long cast shadows.

### Build and prove

- **Structure · M2, M5.** Compose the approach in plan and section. Cut a ravine before sizing the span. Give the arch visible springing points in rock, paired ribs, cross bracing, correctly seated piers, believable deck depth, joints, parapet openings, abutments and drainage stains. Guide steel rails into concrete end sections. Preserve continuous lane widths and use signs that agree with the real bend.
- **Motion · M1, M3, M7.** Keep the suspension settled across a flush approach. For a test joint, compare the two tire impulses against wheelbase divided by along-road speed at a near-perpendicular crossing. A low deck click and a change in wind exposure should happen at their physical locations. Follow the route across the structure and inspect it from a lower vantage.
- **Scale and articulation · M4, M6.** For a diagnostic replay only, run a second instance of the same recorded bike trajectory at a time offset. Test different steering phases, loaded outside legs, helmet direction, tire shadows, metal highlights and wheel rotation. Remove the extra instance for the regular solo pass. Keep tail-light intensity distinct between running and braking.

**Ride and reject.** Hold a wide view from the approach until the far abutment, then replay in chase and under the span where accessible. Reject a bridge with filled-in space below, rail ends that block the route, disappearing supports, deck snaps, a detached shadow or repeated posts flashing in sequence. The two-rider composition supplies a scale test. It adds no multiplayer or race requirement.

## R5 Red Canyon

![R5 · Front view of a loaded adventure bike, dust curling toward a receding desert road](docs/realism/R5.webp)

*Target 05 · Dry, exposed canyon. Compare with [v2.5 Red Canyon](previews/range-mesa.jpg). The present mesas rise abruptly from an even floor. The target has several distinct transitions between wall and road.*

### What makes the image work

The camera looks back at an approaching adventure bike, with the winding road visible behind it. The road narrows through a low central gap. A hot, bright sky on the left separates a hazy plateau from the sharply detailed wall on the right. Vertical fissures divide broad horizontal beds. A resistant cap breaks into ledges, broken blocks, loose fans, low scrub and finally fine material at the paint line.

The near cliff patch reads **125** and the distant mesa **168**. Shadows retain warm reflected color. The pale dust veil reads **183** against a sampled road of **128**. The plume widens and loses definition away from the rear wheel. A clear screen, angular headlamp, protective tubes, engine cases and hard luggage provide material and size cues that still read against the red ground.

### Build and prove

- **Rock · M2, M4, M5.** Build a regional elevation model from stepped strata, joints, notches and undercut shelves. Continue bed heights across separate outcrops. Feed erosion debris into downslope fans. Cluster largest blocks below their parent cliff and leave visible runoff cuts. Vary pale seed heads, sage-colored scrub, occasional taller shrubs and dead stems with local moisture.
- **Road and particle response · M3, M5, M9.** Blend asphalt, chipped edges, gritty shoulder and softer sand through one contact query. Let loose cover migrate into shallow pockets. Generate dust only where a wheel disturbs available material. Advect the plume in world space with wind, reduce density as it spreads, and keep a clean lane clear. On soft ground retain separate, curved wheel tracks across a return pass.
- **Machine · M6, M7.** Mount panniers on visible brackets. Allow clearance at full suspension travel. Check wheel spokes through the fork, brake hose routing, radiator fins, screen refraction, fork gait and visor reflections. Give the rider a more upright adventure posture. Couple changing tire noise and gravel ticks to the same disturbed surface.

**Ride and reject.** Use a forward tracking camera during replay, then drive normally across the gravel margin and back. Hold after the stop. Reject identical mesa profiles, perfectly horizontal texture stripes across unrelated formations, uniformly spaced scrub, orange shadows everywhere, or dust glued to the tire on clean pavement.

## R6 Redwood forest

![R6 · A green motorcycle between massive trunks, mossed boulders and a shaft of forest light](docs/realism/R6.webp)

*Target 06 · Enclosure and filtered light. Compare with [v2.5 mist](previews/range-mist.jpg). Individual conifers on open grass leave the player outside the canopy.*

### What makes the image work

Two huge trunks frame the road. Their crowns run beyond the frame. Slender trees, hanging dead branches and progressively softer verticals give the gap behind them depth. The rider occupies about 38% of the height, below an opening 43% down the frame. The road narrows into a shaded S. Its thin yellow lines and short distant barrier are enough to follow it.

The eye can travel from furrowed bark to the root flare, moss, fallen wood, ferns, gravel, pine litter and wet asphalt without crossing a bare seam. A dark trunk sample is **21**, a moss cap **113**, the hazy forest opening **159** and a sun patch on the road **197**. The shadows retain detail around the root bases. Only a few shafts reach the ground.

### Build and prove

- **Forest structure · M2, M5.** Place old-growth trunks first, with varied girths, leaning axes, buttressed roots, high first branches and damaged bark. Fill canopy gaps with younger cohorts and saplings. Ground fallen trunks on slopes. Scatter fern colonies along moist shelter, moss on protected rock, and dry litter against road edges. Keep a believable path off the road between real obstacles.
- **Light · M4.** Derive shaft visibility and soft shadow patterns from actual openings in the canopy. Add local humidity in the hollow. Test near-camera trunks interrupting the beam and shadow. Use transmission on leaf tips and preserve dark trunk structure. Let small branch movement affect the dapple pattern without making the whole forest flicker.
- **Road and rider · M1, M5, M6.** Catch small twigs and needles in low-speed patches near the white line. Keep tire bands irregular and clear of most litter. Let a single shaft pass from road to helmet, shoulder, tank and rear cowl. Keep the tail lamp readable in shade. Use the bike and rider to judge trunk scale at ground level.

**Ride and reject.** Thread two opposite bends, stop beside a large root, look up and across the road, then ride back toward the light. Reject billboard rotation, floating ferns, repeated trunk spacing, solid white beam cones, haloed branches, or exposure pumping at each gap. Check this scene at the densest point against the GPU foliage and shadow budgets.

## R7 Highland valley

![R7 · A small motorcycle descending toward a long braided river between open highland ridges](docs/realism/R7.webp)

*Target 07 · Open scale and solitude. [v2.5 Alpine lake](previews/range-lake.jpg) is the nearest landscape control. A dedicated treeless descent and braided basin remain to be built.*

### What makes the image work

The bike sits in the lower right around 62% across and occupies about one fifth of the height. The road turns left, runs across a bench and reappears in the valley. The river flows through a separate chain of bends and gravel islands. Both taper toward the same distant saddle. A tiny waterfall cuts the stepped left slope. Heavy cloud obscures part of the left ridge while sun breaks strike fragments of the opposite side.

Sparse ochre-green vegetation follows rock shelves and shallow drainage. Patches of snow survive high on the slopes. A near escarpment reads **51** against **164** on a distant ridge. The sampled bright channel is **148** beside a gravel bar sample of **112**. The river is legible through branching shape and glints, even without a strong blue color.

### Build and prove

- **Basin · M2, M9.** Start with a longitudinal profile from saddle to floodplain. Carve connected side gullies, terraces, wet flats and a braided channel network with shared water levels at each split and join. Keep the higher road on a plausible bench. Use culverts or crossings where drainage intersects the road. Maintain small rock ledges and slope breaks beside the player.
- **Visibility · M1, M4.** Stream coarse future road, drainage and terrain beyond the detailed riding cells. Refine the same features as the player approaches. Filter narrow bright channels by projected coverage so they do not blink. Project broad cloud shadows across connected landforms. Fade contrast with air depth and let partial cloud cover hide a summit.
- **Scale · M5, M6.** Use low mats of moss and grass, occasional dark stones and sparse delineator poles to replace the forest's scale cues. Keep distant road width consistent with the two lanes in the foreground. Give the wide camera a stable horizon and allow instant return to rider view. Use the camera height to make the rider small.

**Ride and reject.** Mark three visible bends, a river fork and the distant saddle in the wide shot. Descend until a marked bend fills the foreground. Revisit the lookout after an origin change. Reject a decorative road that never arrives, a river that climbs a bank, conspicuous terrain repetition, moving ridge geometry or a change in world scale during the camera switch.

## R8 Pacific ridge

![R8 · A high three-quarter view of an elevated coastal road above low cloud and the Pacific](docs/realism/R8.webp)

*Target 08 · Marine cloud below road level. [v2.5 shore](previews/range-shore.jpg) shows the existing water and ridge treatment. The new comparison needs a higher camera and a road that follows the cliff.*

### What makes the image work

The tiny motorcycle occupies about 15% of the height. The nearest rail posts and expansion joint establish the foreground. A double yellow line sweeps through a large radius before disappearing into a cut. The next strip of road is still visible on the headland. The right half of the view is deliberately open. Warm ridge layers, a low bank of cloud, sea stacks and a bright reflection fill it at different depths.

There are two visible cloud levels. Thin high cloud spreads the sun, while a thicker low bank hides sections of the coast below the rider. Gaps reveal wave texture and a broken path of light. A cliff cut reads **100**, open water **155**, the brighter sun path **203** and the marine layer **223**. The rider and rail shadows stretch diagonally across the deck in the same direction.

### Build and prove

- **Geography · M2, M5.** Connect exposed rock, the cut face, support shelf, retaining wall, edge curb and beam mounts without gaps visible from above or below. Model the shadow side of the cliff and a broken intertidal edge. Retain the next road reach on the real route. Place joints across the deck with markings and surface wear following its curvature.
- **Atmosphere · M4.** Anchor a bounded low cloud layer to sea level. Vary its depth and coverage around headlands. Intersect camera rays with the cloud volume and opaque scene depth so foreground rock remains clear. Sample the same sun and wind in sky, water and shadow. Test a lower-cost height field with depth-aware blending on constrained profiles.
- **Ocean and camera · M1, M4, M6.** Align the specular path with the sun and attenuate it beneath cloud. Use larger swell at sea, smaller ripples nearby and broken foam at rocks. Stop the high camera before it crosses a hillside. Preserve readable wheel contact and synchronized elongated shadows when the bike is small.

**Ride and reject.** Follow the elevated curve through a cloud gap, descend to chase and look backward from the next spur. Check sea level against three fixed stacks. Reject cloud drawn over nearby posts, identical fog at every altitude, a glint painted on the water, a detached deck underside, or mountains sliding as the camera gains height.

## Visual review

**Acceptance is per scene.** Keep the original A–G comparison set for regressions. R1–R8 measure the new visual ambition. The existing captures next to each reference illustrate a gap. They differ in camera, weather and route and cannot establish a score. The following proposed shots need a new replay on the specified terrain.

| Study | First test on the 2.4 km Fjord ride or test strip | Final live comparison | State |
| --- | --- | --- | --- |
| R1 | Loose-to-firm transition and headlight sweep on the M3 test strip · [Atlas study](docs/benchmarks/m6-atlas/field/winter-detail.jpg) | Atlas on a winter shelf at blue hour, with a return across the tracks | Open |
| R2 | 520–910 m, Vortex and Nomad exiting the trees · [Bike study](docs/benchmarks/m6-02/compare.html) | Low coastal chase through two cliff bends at low sun | Open |
| R3 | 180–520 m, wet Vortex cockpit and Nomad control · [Wet cockpit](docs/benchmarks/m6-02/after/vortex-rain.jpg) | Clearing Alpine bend with rear landmarks, wet glass and falls | Open |
| R4 | 910–1,320 m, bridge approaches and wheel contacts · [Arch, approach, crossing and reverse view](docs/benchmarks/m5-bridge/compare.html#coastreverse) | Check joint audio, relative scale and motion | Open |
| R5 | 1,320–1,760 m, Atlas on the gravel turnout · [Atlas study](docs/benchmarks/m6-atlas/field/canyon-detail.jpg) | Loaded bike crossing a dusty shoulder in Red Canyon | Open |
| R6 | 180–520 m, near-trunk occlusion and exposure | Enclosed redwood descent from deep shade into a clearing | Open |
| R7 | 2,080–2,400 m, track a future bend across the next basin | Full highland descent with connected braided river | Open |
| R8 | 520–910 m, test elevated sightlines, shadow and water | High coastal shelf above the moving marine layer | Open |

### Repeatable review loop

1. **Lock the comparison.** Store the reference ID, build, region and seed, bike, camera transform and lens, landmark, station, time, weather, speed trace, device, drawing buffer and HUD state. Frame a still at 16∶9 with the subject height initially within about three percentage points of the reference. This is a proposed alignment tolerance for the test camera. Keep player camera settings independent.
2. **Read the large shapes first.** At thumbnail size, trace the road through the image, count distinct overlapping landforms and locate the brightest and darkest areas. At native size, examine the nearest tire or glove, road edge, silhouette, material transition and deepest visible landmark. Compare the four labelled patches by material and lighting role. Avoid pixel subtraction between different scenes.
3. **Break the composition on purpose.** Capture at least 20 seconds of uncut live play around the landmark, then repeat from a second view with a stop, a pan and a return. Keep a gameplay take with FPS and audio, an unobstructed comparison, and a separate timing run. Record the first frame of visible failure. Require a real road, moving vehicle and freely controlled camera in the same world.
4. **Score the comparison.** Apply the [rating scale](#how-to-judge-the-result) separately to depth and route continuity, local material detail, light and weather, rider and machine, and motion and contact. Require a median of at least 4 in each category. For the defining evidence in the [eight-scene table](#eight-visual-benchmarks), require a median of 5 under matched inspection. Record the reason. Clear every scene-specific rejection check and pass the [live performance tests](#acceptance-tests) on the declared primary hardware. A high average cannot close a missing defining feature.
5. **Repair and repeat.** Record the weakest cue, failing timecode, probable cause, responsible milestone, change and new evidence. Re-run the affected shot, its opposite camera and one contrasting scene. Use R2 against R6 for exposure, R1 against R5 for ground response, R3 against R8 for scale, and R4 against R7 for route continuity. Reopen a passed scene if a shared change breaks it.

### Completion rule

**M8 accepts the first ride.** Require the transferred visual cues above on the Fjord route and test strip, including the primary R2, R3 and R6 sequences, at the existing performance and control targets. This proves shared systems. Preserve region-specific reviews for M9.

**M9 and M10 establish full visual parity.** Keep each row open until its own final live comparison passes. Change the state to In review when evidence exists, then to Passed only with links to the capture, measurements and verdict. Use Blocked with an explicit missing dependency when necessary. A partial release may list its completed scenes. Keep the overall eight-scene goal open until all eight pass. A stronger coast cannot compensate for a weak winter or forest.

**Record per attempt** — `R ID / build / replay / device / still / motion clip / timing log / five category scores / defining feature score / first visible failure / next correction / reviewer / state`. Preserve previous results under the same ID. Keep generated references separate from actual AETHER footage.

## Acceptance tests

These are **proposed engineering targets**, subject to the M0 hardware baseline. Record the actual CPU, GPU, driver, power mode, browser version, display refresh, device pixel ratio and thermal state. Assign a named physical machine to each tier before accepting it. Preserve failed runs. If a target changes, document the measured reason and the visual cost.

### Live performance

| Profile | Render contract | Pass condition after warm-up |
| --- | --- | --- |
| High desktop, primary | 1920 × 1080 drawing buffer, 60 Hz display, fixed scale 1.0, audio and shadows on | At least 59 delivered FPS, p95 ≤ 18 ms, p99 ≤ 25 ms. Fewer than 0.1% of intervals above 33.4 ms. No application-caused frame above 50 ms. |
| Balanced desktop | 1920 × 1080 output, adaptive linear scale 0.75–1.0, log internal pixels every frame | Same 60 Hz pacing targets. Spend at least 95% of steady play at or above 0.80 scale. No repeated sharpness pulsing on a constant route. |
| Constrained / mobile | Named physical devices, start at 1280 × 720 landscape or equivalent pixel count, 30 Hz pacing | At least 29 delivered FPS, p95 ≤ 36 ms, p99 ≤ 45 ms, no application stalls above 80 ms. Repeat after 20 minutes on battery. |
| High refresh | 90, 120 and 144 Hz replay and available displays | Same inputs produce the same simulated trajectory at matched ticks. No double-stepping, oscillating chase distance or audio pitch tied to refresh. Publish actual rates per device. |

Run three independent five-minute production sessions per primary profile after a separately measured cold launch and 15 seconds of warm-up. Include dry, wet, gallery, origin changes, off-road and return. Calculate percentiles from raw delivered intervals per run, publish each run and the worst five-second window. Do not average percentiles. Distinguish animation callbacks, submitted frames and browser presentation where trace support exists. Flag any missing measurement. Capture video in a separate pass.

### Working budgets for High

| Resource | Initial allocation | What to do when over |
| --- | --- | --- |
| Main thread, p95 | ≤ 6 ms total per presented frame. Aim for 1.5 ms input and physics, 1 ms poses and camera, 1 ms world integration, 2.5 ms render submission and UI. | Remove allocations and forced synchronization. Bound uploads per frame. Move pure generation to workers. |
| GPU, p95 | ≤ 13.5 ms total. 2.0 shadows, 4.0 opaque terrain and vehicles, 2.0 foliage, 1.5 water and mirrors, 1.0 sky and weather, 2.0 resolve and film, 1.0 reserve. | Profile heavy passes separately. Reduce redundant coverage and distant detail before lowering scale. Include the full cost of reflection refresh frames. |
| Streaming | At least 3 seconds of ready path at current speed in the travel direction, plus a safe reverse and lateral margin. No missing contacts. | Prioritize collision and coarse terrain. Cancel stale work, stage uploads, prebuild expensive shader variants. |
| Memory | Start with estimated live GPU allocations ≤ 512 MiB desktop and ≤ 192 MiB constrained. After warm-up, less than 5% growth between comparable ten-minute windows in a one-hour run. | Count actual buffers, texture levels, targets, worker data and caches. Retest unload and route changes. Label estimates separately from browser memory statistics. |
| Loading | Aim for ≤ 12 MiB compressed to first ride, playable within 6 s cold and 2 s warm at 25 Mbps and 40 ms round trip on the reference desktop. | Split unused bikes, biome packs and high mips. Preload first visible assets and audio. Measure transfer, decode, compile and first input independently. |
| Input and sound | p95 input event to first affected submitted frame ≤ 50 ms at 60 Hz. Shift event to rendered sound onset within 20 ms of the scheduled audio time. | Measure browser output latency separately. Verify physical response with high-speed recording or loopback when available. Report internal timing honestly. |

CPU and GPU work can overlap. Their budgets reserve headroom inside a 16.67 ms display interval. Use asynchronous GPU timers when available and discard disjoint results. Mark unavailable timer results as unknown. On the main thread, record long tasks and allocation pressure. Preserve an uncapped diagnostic mode separate from player presets.

### Locked comparison set

Retain the legacy seed `8347291`, exact settings and camera transforms from [highlands.mjs](tools/highlands.mjs). The following are existing station anchors plus new motion tests. Bind equivalent named landmarks on the new route and record their actual coordinates. Never compare two unrelated views as evidence of improvement.

| ID | Capture | Reject if |
| --- | --- | --- |
| A | [Fjord cockpit](previews/range-fjord.jpg), `s=23`, camera 2, yaw −0.39, 16.55 h. Idle through two shifts. | The hands slide, road texture boils, gauges flicker or the engine merely gets louder with vehicle speed. |
| B | [Shore](previews/range-shore.jpg), `s=265`, camera 0, yaw −1.19. Pan right and back through `s=256` and `512`. | A ridge follows the rider, a reflection lags visibly, an island floats or a tree changes place. |
| C | [Alpine chase](previews/range-pass.jpg) and [side view](previews/range-lake.jpg), `s=0`, then [bend](previews/range-bend.jpg) at 148 in camera 2. | The axle jitters on clean pavement, contact shadows detach or speed stretches the horizon. |
| D | [Bridge](previews/range-bridge.jpg) at 1230, then the gallery around 1936. Brake before entry, throttle through exit. | Deck or barrier seams kick the motorcycle, shadows jump, exposure flashes or reverb switches instantly. |
| E | Open turnout, then lay-by. Cross asphalt, verge and loose ground diagonally. Stop, save, reload, return under manual control. | A wheel floats, steering snaps to the lane, visible obstacles lack contact, or changing quality changes the path. |
| F | [Mist](previews/range-mist.jpg) at 2660, [blue hour](previews/range-blue.jpg) at 12314, then dry → rain → dry while riding. | Grip changes before the ground gets wet, hard light switches, vanishing reflections or wet streaks across the HUD. |
| G | [Winter](previews/range-winter.jpg), [Red Canyon](previews/range-mesa.jpg), [coast](previews/range-coast.jpg) and [Low](previews/range-low.jpg). | Expansion work turns every landscape into a recolored fjord, or a fallback loses the route silhouette or colliders. |

### How to judge the result

Review paired 1× gameplay clips at native display size, headphones on, then inspect silent footage and isolated audio. Use normal-speed keyboard and controller runs as well as deterministic replay. Scrub only to diagnose a fault. Keep the live HUD visible in a gameplay take. Save a second clean diagnostic take.

Score **geographic depth, road and material scale, lighting, foliage and water, bike and rider contact, handling, camera comfort, engine and environment** separately from 1 to 5. A 1 breaks the illusion immediately. A 3 works in a still but exposes a repeat, jump or mismatch in motion. A 4 stays convincing in ordinary play, with minor flaws under inspection. A 5 withstands the matched reference maneuver and close inspection. Record one observed defect or a specific reason for each score.

For public acceptance, obtain independent reviews from at least three people, including a motorcycle rider and someone testing with fresh eyes. Randomize clip order, match loudness and display size, and collect the first moment each person noticed a problem. Require a median of 4 or higher in **every** category, no unresolved comfort or control blocker, and the timing tests above. Until this happens, label results as internal review. Codex can run the measurements and prepare the comparison package.

## Work order

At the end of each milestone, review a playable build and decide whether it meets the exit criteria. The [impact order](#priorities-by-visible-impact) guides the next edits. This table records dependencies for completing each milestone. Estimates are preliminary **person-days of focused work**, including iteration and tests. They exclude procurement delays, custom capture sessions, external reviews and unknown device issues. Re-estimate after M0 and M3. Use these ranges to size the work. A delivery date depends on the first measurements.

| Milestone | Depends on | Days | Required result |
| --- | --- | --- | --- |
| M0 · Reproduce | Current v2.5 | 3–5 | Repeatable recordings, timing data and ranked defects |
| M1 · Stabilize | M0 | 6–10 | Smooth existing routes under normal and stressed streaming |
| M2 · Build the route | M1 | 12–20 | One authoritative world and a rideable 2.4 km greybox |
| M3 · Calibrate the motorcycle | M2 | 12–20 | Nomad handling and wheel contact proven on test surfaces |
| M4 · Light the landscape | M2, validated M3 poses | 14–24 | Fixed mountain geometry, coherent light and stable image |
| M5 · Finish the corridor | M4 | 16–28 | Detailed road, forest, rock, water and civil works |
| M6 · Animate the ride | M3, M4 and M5 integration | 12–20 | One finished bike, rider and five comfortable cameras |
| M7 · Build the soundscape | M3, M6 | 12–22 | Load-aware twin, tire and place-specific sound |
| M8 · Accept the ride | M5–M7 | 6–10 | Reviewed playable route with evidence and working fallbacks |
| M9 · Extend the world | M8 | Per pack | New regions and motorcycles meet the same tests |
| M10 · Release | M8 and selected M9 packs | 10–18 | Device validation, endurance, packaging and recovery |

Budget **93–159 person-days through M8** under these assumptions. Source scouting, permission checks, rider fitting and audio capture planning begin in M0 because they can block later work. The first useful delivery is the measured stability pass at M1. The first full quality decision is M8. Keep each intermediate change independently reversible. These preliminary figures cover the original Fjord scope. Re-estimate the added scene comparisons after M0 and the regional work after the first M9 prototypes. The eight environments and repeated reviews have no committed completion date.

## M0 Reproduce the problems

**Files** — [main](src/main.ts), [soak](tools/soak.mjs), [stability](tools/stability.mjs), [highlands](tools/highlands.mjs), [capture](tools/fjord.mjs). Keep diagnostics behind an explicit test flag.

- [x] **M0.1 Preserve evidence.** Create a new, versioned directory for measurements. Save the revision, working-tree diff identity, asset hashes, browser configuration, seed and controls alongside the original v2.5 JSON and matching shots. Add a configurable output path before rerunning scripts that overwrite `previews/`. Keep untouched controls for the default Alpine start and `?ride=fjord`. [Evidence](docs/benchmarks/m0-01/controls.json)
- [x] **M0.2 Trace the frame.** Write a bounded buffer with timestamps for input, simulation tick count, clamped or discarded time, interpolation fraction, position, yaw, lean, both suspension strokes, camera transform and resolution. Record pending worker jobs, origin shifts, chunk uploads, draw calls, GPU pass times, reflection updates, audio event sequence and frame submission. Flush after the run. Measure tracing overhead with tracing disabled. [Evidence](docs/benchmarks/m0-01/baseline/report.json)
- [x] **M0.3 Recreate the ride.** Record inputs against simulation ticks, initial settings, weather timeline and generator version. Replay launch, straight, bend, shift, braking, off-road loop and return. Compare the same input file at fixed and adaptive resolutions. Add 30, 60, 90, 120, 144 Hz and irregular frame schedules to the deterministic harness. [Evidence](docs/benchmarks/m0-01/replay/report.json)
- [x] **M0.4 Isolate causes.** Repeat with one variable changed per run. Toggle reflection updates, foliage, post-processing, shadows and worker uploads individually. Align the ten slowest frames with CPU, GPU, camera and audio traces. Check foreground versus background GPU contention. Assign each offending interval a likely cause and confidence. [Evidence](docs/benchmarks/m0-01/README.md)
- [x] **M0.5 Open the asset register.** List required surfaces, scans, rider, clothing, bike details and recordings with source, rights, cost, fallback, target size and needed-by milestone. Identify gaps before commissioning anything. [Evidence](ASSETS.md#m0-acquisition-register)
- [x] **M0.6 Set up the eight visual comparisons.** Preserve the supplied PNG identities and the v2.5 control captures. Record a baseline for each available view and tag absent environments as missing. Register a repeatable input path and the intended camera for each R1–R8 row in [visual review](#visual-review). [Evidence](docs/benchmarks/m0-01/shots.md)

**Exit** — A fresh production run writes a complete report, preserves prior evidence and reproduces the same input path. Publish the three most damaging measured problems, or state which symptom remains unreproduced and add a narrower test. Do not attribute the original lag to one subsystem without a trace.

## M1 Stabilize the frame and camera

**Files** — [main loop](src/main.ts), [presentation](src/presentation.ts), [machine](src/machine.ts), [world](src/world.ts), [worker](src/worker.ts), [mirrors](src/mirrors.ts), [lake](src/lake.ts).

- [x] **M1.1 Keep one simulation clock.** Retain the 120 Hz accumulator. Consume timestamped inputs on ticks. Interpolate previous and current transforms once per displayed frame, using shortest-path rotations and unwrapped wheel angles. Give the bike, rider, camera, mirror and effects the same presentation time. Send physical events to audio at tick time. [Evidence](docs/benchmarks/m0-01/README.md#simulation-clock)
- [x] **M1.2 Protect continuity.** Inspect the path where simulation advances while a requested section is missing. Provide a ready coarse surface and ring of contacts before entry. Stage worker replies and atomically activate a compatible set of geometry, contacts and origin. If a required region is genuinely unavailable, hold the last valid simulation state and expose the stall in telemetry. Never let a hidden bike travel through unloaded ground. The full surface and contact grids now switch together. Both 100 and 250 ms delay tests passed with and without a usable previous road. [Evidence](docs/benchmarks/m1-02/README.md#terrain-handoff)
- [x] **M1.3 Remove hitch sources.** Reuse typed arrays and transforms in hot paths, batch transfers, warm shaders and separate costly lake, mirror and canopy refreshes. Prefetch from velocity, turn direction and the swept camera footprint. Bound worker queues and discard obsolete generation IDs. Profile cold first rain, gear change, tunnel and material compilation. Fixed 1080p Alpine, rain and Fjord runs averaged 60 FPS after warm-up with zero in-ride shader links. The two Alpine launches peaked at 34.5 and 41.7 ms. Keep the 60 Hz pacing check and settings-change delay open for M1. [Evidence](docs/benchmarks/m1-03/README.md)
- [x] **M1.4 Separate physical movement from visual shake.** Plot expected versus projected axle, tank and horizon positions. Correct origin updates across both snapshots, eye target, shadows, particles, tracks and audio. Tune independent yaw, height and roll responses. Preserve intentional suspension motion. Expose reduced camera motion and FOV kick controls. At fixed 1080p the camera, horizon and bike landmarks stayed within 0.001 px of the continuous reference. Forest shadows now stay on one world grid. [Evidence](docs/benchmarks/m1-04/README.md)
- [x] **M1.5 Tune adaptation last.** Benchmark fixed scale first. Use asymmetric scale changes with a recovery delay, an explicit minimum and logged causes. Lower distant reflection and shadow frequency only within visual limits. Respect the player's selected cap and preserve UI resolution. The default minimum is 75% of the adaptive base. The HUD retained its size and position at all 12 resolution changes in the seven paired runs. Every ride matched the fixed physics checkpoints. [Evidence](docs/benchmarks/m1-05/README.md)
- [x] **M1.6 Check motion at both scales.** Compare the same origin shift in R2 close chase, R3 cockpit and R8 elevated view, with optional motion on and off. Log the tank, axles, estimated tire contact, instrument and horizon. Inspect the rail and foreground. The revised chase view kept the contact marker inside all 1,635 frames. Projection error stayed below 0.001 px in all six runs. [Evidence](docs/benchmarks/m1-06/README.md)

[![Camera and shadow alignment over twenty consecutive world shifts](docs/benchmarks/m1-04/motion.svg)](docs/benchmarks/m1-04/motion.svg)

The lines show how much the landmarks should move during the Alpine ride. Circles show where the live scene placed them at each boundary. The final two charts compare the forest shadow grid before and after the fix and locate the remaining slow frames. [Measurement method and limits](docs/benchmarks/m1-04/README.md#reading-the-plot)

[![Frame rate and internal resolution at seven frame limits](docs/benchmarks/m1-05/scale.svg)](docs/benchmarks/m1-05/scale.svg)

The lower traces show when the renderer changed scale on the same recorded route. Check [the timing report](docs/benchmarks/m1-05/README.md#evidence-and-limits) for the slowest frames, the quality tradeoff and the remaining display test.

**Exit** — No visible discontinuity at 20 consecutive rebases, no collision hole under injected 100 and 250 ms worker delays, no accumulating clock drift after pause or tab hide. On a smooth constant-speed test, residual motion at a rebase stays under 0.5 display pixel compared with the same motion without rebasing. Retain the stricter legacy side-view test. Meet the High pacing target on the current control route or address the measured bottleneck before adding detail.

## M2 Build the road and the land beyond it

**Files** — [road](src/road.ts), [ground](src/ground.ts), [terrain](src/terrain.ts), [contact](src/contact.ts), [config](src/config.ts), [world](src/world.ts), [storage](src/storage.ts). Introduce the new route behind a versioned option. Keep the old generator for saved trips.

- [ ] **M2.1 Separate simulation from drawing.** Define one deterministic surface query by horizontal world location, height hint and optional route segment. Return height, normal, material weights, wetness, roughness, driveable layer and obstacle IDs. Use consistent metre units and stable seeds. Keep collision sampling, placement and IDs independent of resolution, detail level, camera and job order.
- [ ] **M2.2 Replace the forward-only constraint for new routes.** Author a plan view and elevation profile using curvature-continuous segments, arc-length lookup, crossfall, drainage crown and banking transitions. Store world-space bike pose plus a nearby route hint. Use a spatial index and continuity checks so a nearby hairpin or overpass cannot steal the current lane. Auto-ride follows distance along the chosen route.
- [ ] **M2.3 Shape the valley before dressing it.** Block out both opposing slopes, the headland, visible water level, feeder stream, horizon saddles, road cut, turnouts, gallery and bridge from the seven scene beats. Place road elevations relative to water and bedrock. Walk the cameras backward and sideways. Check visibility and braking approach in both directions.
- [ ] **M2.4 Derive all related geometry together.** From the same route and cross sections build pavement, shoulder, cut and fill, drainage, rail ends, deck, walls, lane guides and collision boundaries. Preserve shared edge vertices and normals across tiles. Use separate height layers at bridges and gallery roofs. Pass beneath the bridge on valid terrain without snapping onto the deck.
- [ ] **M2.5 Keep exploration real.** Stream world tiles around the rider in two dimensions. Preserve open pull-offs and the ability to ride away from the centerline. Replace arbitrary lateral recovery with clear terrain boundaries and recoverable states. Keep deep-water recovery, a last safe pose, a manual return action and an explicit action to rejoin auto-ride.
- [ ] **M2.6 Version persistence.** Save generator version, seed, segment, pose, ground layer, route distance and weather state. Test old saves, corrupted values and a missing pack. Restore the original trip or offer a safe fallback without overwriting it.
- [ ] **M2.7 Prove visible route continuity.** Block the R2 shelf, the negative space under R4, the R6 clearing and the R7 descent. Select the next visible stretch of road in a high view, identify the actual route segment, drive there and verify the same ground, bridge and water levels from below.

**Exit** — Drive the whole undecorated 2.4 km with both bikes. Cross the same shoulder on Low and High, reverse, save off-road, reload and return. Replay identical inputs with shuffled worker completion. Require identical obstacle IDs and surface decisions, path divergence under 1 cm on the same engine and road/deck seams under 5 mm. Inspect a switchback, crossing and origin shift together.

## M3 Calibrate the motorcycle

**Files** — [physics](src/physics.ts), [bike settings](src/config.ts), [contacts](src/contact.ts), [dynamics tests](tests/dynamics.test.ts), [off-road tests](tests/offroad.test.ts). Keep a compact single-track model where it meets the tests. Use measured failures to decide where more degrees of freedom help.

- [ ] **M3.1 Define the Nomad.** Record rider mass, wheelbase, front and rear rolling radii, center of mass, inertia, steering geometry, suspension travel, spring and damping curves, gear ratios, final drive, torque and engine braking. Put units, provenance, uncertainty and a useful range beside each parameter. Distinguish estimates for a fictional bike from measured comparison data.
- [ ] **M3.2 Solve wheel contact.** **In progress** · Sample each wheel at its true contact position. Estimate normal load from pitch, acceleration, slope and suspension velocity. Include bump stops, rebound, loss of load and landing. Keep visual wheel centers and contact shadows tied to the solved position. Avoid double-counting chassis pitch and fork compression. The shipped [wheel-surface pass](docs/benchmarks/m3-wheel-surface/README.md) samples wetness and loose material at each projected tire contact. [Ramp airtime](docs/benchmarks/m3-airtime/README.md) covers qualified crests, wheel spin and staged touchdown. [Impact tests](docs/benchmarks/m3-impact/README.md) cover glancing friction, yaw, swept disks, wheel contact over low stones and rendered axle tracking. Measured load and suspension calibration remain open. [Evidence](docs/benchmarks/m3-wheel-surface/README.md)
- [ ] **M3.3 Couple tire forces.** **In progress** · Combine braking, drive and cornering in one traction limit per wheel. Filter slip buildup over travel distance and regularize near zero speed. Blend surface response across the contact patch. Use lean, camber, load, wetness and loose depth. Model ABS and traction control through actual brake pressure and torque limits. Log intervention. Dry and wet split-grip tests now distinguish the front and rear tires. Coupled-force calibration and measured tire behavior remain open. [Evidence](docs/benchmarks/m3-wheel-surface/README.md)
- [ ] **M3.4 Connect the drivetrain.** Couple crank inertia, clutch engagement, gearbox, rear wheel and resistance. Simulate a brief torque interruption when shifting, rev matching, overrun and driveline slack. Publish RPM, delivered torque, slip and shift events for sound and animation. Validate speed against wheel rotation and gear ratio.
- [ ] **M3.5 Tune controls.** **In progress** · Walking reverse, slope rollback and stopped steering now cover uphill escape on and off road. Convert keyboard input into rate-limited steering effort. Keep analog precision, configurable dead zones, progressive brakes and touch release behavior. Blend walking-speed balance into countersteering and stable turn-in. Preserve relaxed, sport and simulation aids. Prevent automatic centering off-road. Give auto-ride curvature, visibility and surface-dependent braking lookahead. Include the [recorded opposite-shoulder overshoot](docs/benchmarks/m0-01/README.md#recorded-off-road-ride) at auto-ride takeover. [Evidence](docs/benchmarks/m3-impact/README.md#reverse-and-uphill-stalls)
- [ ] **M3.6 Build a repeatable test strip.** Run starts, constant-radius 25/50/100 m circles, slalom, grade hold, throttle lift, braking from 50 and 100 km/h, split grip, wet braking, a small bump, uneven landing, gravel exit and a slow U-turn. Record speed, yaw rate, lean, suspension, load, wheel RPM, slip, stopping distance and input. Repeat with assists enabled and reduced.
- [ ] **M3.7 Connect the visible surface to handling.** **In progress** · Run identical controls across the R1 compressed strip, R3 puddle and R5 dusty margin with weather and position locked. Compare the front and rear event timestamps against the corresponding contact trace. No visible change in material may invent a collision or a grip transition. Split gravel grip, dust and spray are checked deterministically; repeat the 657–837 m Agumbe ravine maneuver in dry and wet conditions before accepting the visual match. [Evidence](docs/benchmarks/m3-wheel-surface/README.md)

**Exit** — On flat steady circles compare the combined rider and machine lean with `atan(v² / (g × radius))`, allowing for rider offset. Investigate errors above 3°. Require positive damping, no drive force from an unloaded wheel, no energy growth while coasting on level ground, and no numerical explosion at rest. Use ±10% as a first review band for acceleration and braking where trustworthy comparable measurements exist. Mark unmeasured parameters provisional. Repeat at 120 and 240 Hz offline to catch integration sensitivity.

## M4 Light a stable landscape

![Current Alpine lake and range](previews/range-lake.jpg)

*Control view for depth. Watch the grass at the tire, the slope behind the bike, the shore, the foothills and the skyline separately during a pan.*

**Files** — [relief importer](tools/relief.mjs), [range](src/range.ts), [sky](src/sky.ts), [atmosphere](src/atmosphere.ts), [canopy](src/canopy.ts), [film](src/film.ts).

- [ ] **M4.1 Fix the mountains in world coordinates.** **In progress** · Keep the surveyed heightfield pipeline. Replace the camera-relative valley lift with overlapping world-anchored basins, tributaries and spurs. Sample identical terrain in the main and reflected views. Use large-scale geology for silhouettes, drainage for erosion and restrained detail near the player. Never put a mountain photograph on the sky. [Evidence](docs/benchmarks/m5-canyon/README.md) · Red Canyon and [Pacific Coast](docs/benchmarks/m5-coast/README.md) now use world-fixed survey grids. [Himalayan Ridge](docs/benchmarks/m5-spiti/README.md) uses fixed survey rows for its slopes. Its distant valley floor and transverse spur still fade with rider distance. Other regions still need the camera-relative lift removed.
- [ ] **M4.2 Control level of detail.** Use nested patches with a projected-error budget, shared borders, bounded transitions and stable world UVs. Preserve ridgelines across quality tiers. Break recognizable repetition by authoring multiple basin layouts and blending compatible height, water and drainage fields along boundaries.
- [x] **M4.3 Set the light before grading.** Create a neutral test scene with a grey card, chrome sphere, asphalt, clear-coated paint and skin or fabric. Verify texture color spaces, linear lighting and one output conversion. Set sky and sun intensity, shadow contrast, environment reflections, exposure adaptation and highlight roll-off together. Keep low sun warm and shadowed rock cool without turning the entire frame orange. [Evidence](docs/benchmarks/m4-shadows/README.md) · [Compare](docs/benchmarks/m4-shadows/compare.html#noon)
- [ ] **M4.4 Give the air depth.** **In progress** · Use height- and distance-dependent scattering with a sun-facing term. Keep the nearest cut clear, soften the far bank and lower contrast over multiple ridges. Align moving cloud shade and mist pockets with world position. Blend time and weather continuously. Occlude shafts against terrain and foliage. The separate [shared aurora pass](docs/benchmarks/m4-night-aurora/README.md) passed a controlled 19-profile night and daylight check, plus cloud, haze and occlusion cases. The shader fixture does not pass the full scene, haze, shadow or shaft checks. [Evidence](docs/benchmarks/m4-light/README.md) · [Compare](docs/benchmarks/m4-light/compare.html)
- [ ] **M4.5 Anchor shadows.** **In progress** · Stabilize the near shadow projection to texels, include tire, brake, rider and rail contact, and cache static middle-distance shadows. Update moving casters separately. Measure bias at low sun. Check floating shadows, dark halos, canopy flicker and gallery leaks during motion. [Evidence](docs/benchmarks/m4-shadows/README.md) · [Compare](docs/benchmarks/m4-shadows/compare.html)
- [ ] **M4.6 Address shimmer.** **In progress** · First correct mipmaps, anisotropy, thin-geometry coverage, alpha-tested foliage and specular aliasing. Compare multisampling or a spatial resolve with a motion-vector temporal prototype. Include previous skinning, wheels, wind, origin offsets and disocclusion rejection. Reset histories on camera cuts, teleports, resize and invalid state. Retain the simpler path if temporal ghosting or GPU cost fails. [Evidence](docs/benchmarks/m4-motion/README.md) · [Foliage tests](docs/benchmarks/m5-foliage/README.md) improved in eight views. Wet surfaces now follow road slope, rails have dedicated filtering and both wheels use independent rotational blur. Rail edges still shimmer in some views. The temporal comparison remains open. See the separate [bike-outline compositing check](docs/benchmarks/m4-bike-outline/README.md).
- [ ] **M4.7 Stress the light model.** Use one exposure and tone-mapping policy for R1 blue hour, R2 glare, R6 canopy and R8 low cloud. Save ungraded and finished views. Compare local shadow separation and highlight detail with the recorded patches. Test the same route with sun direction reversed before accepting a material.

**Exit** — Track at least six fixed world landmarks through a 500 m ride, sideways look, stop, camera orbit and return. Compare their screen positions to projection from saved coordinates. Target under 1 px unexpected drift at 1080p for fixed geometry. No silhouette jump, moving horizon, reflected double ridge or history trail behind a mirror. Review midday, overcast, low sun, gallery and night with film effects disabled, then enabled.

## M5 Finish the road, land and water

**Files** — [materials](src/materials.ts), [terrain](src/terrain.ts), [firs](src/fir.ts), [lake](src/lake.ts), [tracks](src/trail.ts), [spray](src/spray.ts), [designs](tools/design.mjs). First finish the 180–520 m bend and its approaching view. Review this short section at walking pace and riding speed before carrying the material rules across the route.

- [x] **M5.1 Pavement.** Build physically scaled aggregate, binder roughness, wheel-polished lanes, tar repairs, hairline cracks, intermittent edge wear, survey patches and paint thickness. Drive wear from actual tire lines, bend radius, drainage and exposed edges. Break tiling at several scales. Fade subpixel detail with distance. Avoid constant high-contrast grime and parallel procedural streaks. [Evidence](docs/benchmarks/m5-pavement/README.md) · [Compare](docs/benchmarks/m5-pavement/compare.html)
- [ ] **M5.2 Cliffs and verges.** **In progress** · Follow consistent bedding planes from the headland into exposed cuts. Layer fractured ledges, fallen talus, water staining, moss on sheltered faces, gravel fans and roots. Use mesh overhangs where heightfields fail. Blend soil and rock by moisture, slope and aspect. Match collision for significant ledges and boulders. [Evidence](docs/benchmarks/m5-verge/README.md) · Gravel blends into the roadside, chips cluster around boulders and the tree bases follow the terrain. [Red Canyon](docs/benchmarks/m5-canyon/compare.html) now has two surveyed bank profiles per station, fractured ledges, talus and approximate contacts. [Pacific Coast](docs/benchmarks/m5-coast/compare.html#cut) uses Big Sur transects for eroded cuts and headlands. [Himalayan Ridge](docs/benchmarks/m5-spiti/compare.html#river) uses the measured low ground near Kaza to vary the width of the valley and split the water around gravel bars. [Cliff review](docs/benchmarks/m5-crags/README.md) · Twelve shapes now follow the base of the cut with rotated collision footprints. [Viaduct banks](docs/benchmarks/m5-bridge/compare.html#coastbank) now slope into the crossing with rock around the foundations. Distant texture stretching, angular sea stacks and collision at overhangs remain open. [Frame pacing](PERFORMANCE.md) also needs profiling after a 138.9 ms interval on the adaptive Spiti repeat.
- [ ] **M5.3 Vegetation.** **In progress** · Source licensed regional birch, fir, shrub, grass, fern and reed sets. Vary age, branching, crown asymmetry and dead growth. Group plants by light, moisture, altitude, shelter and disturbance. Keep planned clearings, irregular tree lines and occasional close trunks. Anchor roots. Use volume near the player, clustered distant foliage, stable transitions, leaf transmission and correlated wind. Keep shadows and reflected motion consistent. [Earlier vegetation report](docs/benchmarks/m5-landscapes/README.md) · [Compare 12 landscapes](docs/benchmarks/m5-landscapes/compare.html). The first pass adds branched trees, young growth, ferns, meadow patches and seeded transitions. [Forest detail](docs/benchmarks/m5-foliage/compare.html) adds low shrubs, shared wind, snow on distant trees and smoother branch transitions. [Roadside vegetation](docs/benchmarks/m5-verge/compare.html) adds split roots, grounded timber, leaf litter, flower spikes and regional leaf forms. More species, smoother close leaves and leaf transmission remain open. The Western Ghats understory pass is implemented, with packed geometry evidence and no verified matched live capture. [Evidence](docs/benchmarks/m5-ghats/UNDERSTORY.md) See the separate [evergreen transition check](docs/benchmarks/m5-tree-transition/README.md).
- [ ] **M5.4 Civil works.** **In progress** · Generate modular rail posts, corrugated beams, overlaps, bolts, reflectors, terminals, culverts, signs, bridge joints, gallery ribs, lamps and the boathouse. Place each for a physical reason. Ground posts individually. Weather materials around fasteners, runoff and splash zones. Ensure the opening at the lay-by is wider than the driveable entrance and visible at speed. [Arch bridge study](docs/benchmarks/m5-bridge/README.md) · Pacific Coast and Himalayan Ridge have fitted twin arch ribs, open parapets, deck joints and terminal blocks. Check joint sounds, drainage detailing and tighter bends. Other regions retain their existing crossings.
- [ ] **M5.5 Water.** Build a continuous shore with a shallow shelf, wet margin, shingle, submerged stones, emergent reeds and a feeder channel. Use depth absorption, angle-dependent reflection, wind fetch and several ripple scales. Add foam only at turbulent water and obstacles. Match reflected terrain, sky, shoreline and near objects. Drive refresh from projected movement and measured cost. Test fast turns and low grazing angles.
- [ ] **M5.6 Weather and tracks.** **In progress** · Maintain a shared ground moisture and loose-material field. Pool rain in low spots, dry exposed areas first, and vary grip, gloss and spray together. Deposit tire marks along each wheel path in bounded world tiles. Emit dust, spray and gravel from actual slip, speed and surface. Preserve plume inertia and settle particles in world space through a rebase. Reserve soft sand and snow deformation for M9. [Evidence](docs/benchmarks/m5-pavement/README.md) The [wheel-surface update](docs/benchmarks/m3-wheel-surface/README.md) ties local standing water, tire grip and emission to separate front/rear contacts. Persistent world-space tracks and recorded maneuvers remain open.
- [ ] **M5.7 Approve transitions at three distances.** Inspect the R3 glass, road and falls, the R5 shoulder, fan and wall, and the R6 root, trunk and canopy. Each group must remain joined when approached on foot-speed throttle, viewed from the opposite side and crossed at riding speed.

**Exit** — Inspect every 100 m in both directions, stopped and at 30, 70 and 100 km/h where the route allows. Flag repeating arrangements, floating roots, impossible drainage, hard intersections and disappearing marks. Check rain onset, drying, lake edges, turnouts and the gallery at noon and dusk. Verify geometry, collision and material IDs agree across a tile edge. Recheck the frame budget on the densest bend.

## M6 Put a rider on a finished motorcycle

**Files** — [Sculta source](models/nomad.pipe), [asset generator](tools/design.mjs), [export](tools/export.mjs), [part pivots](tools/parts.mjs), [rig](tools/rig.mjs), [rider](src/rider.ts), [machine](src/machine.ts), [chain](src/chain.ts), [mirrors](src/mirrors.ts).

- [ ] **M6.1 Establish hard points.** Work in metres. Define axle, steering head, fork sliders, swingarm, shock, sprockets, seat contact, pegs, grips, cables and levers in a common bind pose shared by physics, rendering and IK. Check wheelbase, tire section, steering lock and rider reach in side, front, top and rider views.
- [x] **M6.2 Build reusable assemblies.** Use the official `sculta-3d` package and its modeling language for frame joints, cast engine cases, cooling fins, headers, exhaust, discs, calipers, alloy wheels, suspension, bars, mirrors, tank, fairings and civil components. Preserve editable `.pipe` designs, generator inputs and separate GLBs with local pivots. Validate regenerated output. Source licensed high-detail substitutes for shapes, soft goods or assemblies beyond practical procedural modeling. Keep Blender optional. Regenerated all six assemblies and 15 separate Vortex parts. The Vortex and Nomad received the detailed geometry pass. [Evidence](docs/benchmarks/m6-02/README.md)
- [ ] **M6.3 Finish the details closest to the eye.** **In progress** · [Evidence](docs/benchmarks/m6-fleet-parity/README.md) tracks the integrated details and packed costs for each of the six bikes against the Atlas reference. Vortex, Nomad, Spectre, Phantom and Monarch have class-specific model updates rather than a shared body kit. All six stay under the bike geometry and packed-size limits. The [matched studio report](docs/benchmarks/m6-fleet-models/README.md) records the packed hashes, fixed-body contact samples and separate onboard visibility checks. Keep the dry and wet cockpit and chase review open until the assemblies and surfaces read clearly at riding speed. The [Atlas rear-shock correction](docs/benchmarks/m6-atlas-rear-shock/README.md) adds pinned mounts at both ends and passed 107 travel samples. It does not change suspension physics or pass the on-road review. The [Atlas hose and weld study](docs/benchmarks/m6-lines/README.md) is the first reference; the Vortex and Nomad now have their own fitted [animated hose routes](tests/hydraulics.test.ts). See the [Atlas bodywork study](docs/benchmarks/m6-atlas-bodywork/README.md) for the removable cases, projector surrounds and moving fork armour. The [shared finish test](tests/fleet-finishes.test.ts) verifies the model-loading path for all six. Check dry and wet reflections, first-person control motion, and clearance in matched gameplay before accepting fleet parity. Track the separate [Atlas handlebar fit](docs/benchmarks/m6-atlas-handlebar/README.md).
- [ ] **M6.4 Refit the human.** **In progress** · The 31-joint rider uses fitted torso, saddle, boots, grips and lever contact. The earlier [lock-to-lock sweep](docs/benchmarks/m6-lines/README.md) sampled 9,024 finger distances on all six bikes. The Atlas refit had zero knee/shoulder failures in 270 sampled poses, with gaps of at least 7 mm within the search limit. [Evidence](docs/benchmarks/m6-atlas-clearance/README.md) · [Results and asset hashes](docs/benchmarks/m6-atlas-clearance/results.json). Compare the [previous rider views](docs/benchmarks/m6-02/compare.html#rider) and [fabric motion](docs/benchmarks/m6-cloth/README.md). The shared [glove and wrist redesign](docs/benchmarks/m6-rider-hands/README.md) improves cuff alignment while retaining mechanical grip and lever targets. Next, check continuous shoulder and knee deformation through turns, look for bodywork intersections and profile the cockpit under load.
- [ ] **M6.5 Animate intention.** Author reference poses and timed transitions for mounting if shown, idle foot down, pull-away, clutch and shift, acceleration, braking, looking through bends, counterlean, tuck, uneven ground, standing on pegs if supported, stopping and reversing. Drive pelvis and shoulders from acceleration, lean and braking. Solve hands against moving grips and fingers against levers, boots against pegs or ground, then limit joints and correct intersections. Let the helmet look ahead without steering the camera twice.
- [ ] **M6.6 Tune five views.** **In progress** · Match rider eye height and framing against the Triumph clip. Offer comfort and natural head motion. Keep the bars view mechanically connected, chase and close cameras clear of obstacles, and cinematic motion interruptible. Apply speed cues through optical flow, wind and controlled FOV. Resolve clipping against slopes, trunks, railings and gallery ceilings. Make control transfer immediate on camera changes. The suspension-linked rough-ground cue moves eye and aim together and respects Reduced motion and Photo mode. Its 18 targeted tests passed; in-game chase and cockpit viewing remain open. [Evidence](docs/benchmarks/m3-wheel-surface/CAMERA.md)
- [ ] **M6.7 Frame the vehicle without changing its scale.** Match the close R2 sport pose, R5 front view, R6 forest chase and R7–R8 elevated shots with the same wheelbase and rider proportions. Check windshield height and both reflected landmarks in R3. Record actual screen coverage and eye clearance.

**Exit** — Save a pose sheet and motion clips at both steering locks, full fork compression and extension, idle, hard brake, shift, lean in both directions and off-road recovery. For limbs constrained to the bike, target wrist and boot anchor errors under 10 mm and fingers visibly touching controls. Reject elbow flips, persistent penetration, sliding hips, floating feet, mirror mismatch or camera clipping. Compare first- and third-person views at the same ticks. Check one other bike before generalizing.

## M7 Make the engine respond to the ride

**Files** — [engine](src/engine.ts), [worklet](src/motor.worklet.ts), [mix](src/audio.ts), [listening tests](tools/listen.mjs), [engine tests](tests/engine.test.ts).

- [ ] **M7.1 Gather usable recordings.** Seek cleared isolated parallel-twin intake, exhaust and mechanical stems. Request steady RPM bands at light and heavy load, idle variations, start, acceleration sweeps, shifts, closed-throttle overrun and roadside passes. Prefer clean 48 kHz or higher originals with RPM and microphone notes. Preserve licenses and raw session metadata. Keep the supplied Triumph video for comparison.
- [ ] **M7.2 Deliver events on time.** **In progress** · Timestamp ignition state, clutch, shifts, cuts and throttle transitions at simulation ticks. Map them to the audio clock using a bounded queue, interpolate continuous parameters in the worklet and retain oscillator phase through changes. Recover safely after pause, background suspension, hot-plug and buffer underruns. Prevent a slow graphics frame from swallowing a gear change. A bounded shift queue now preserves cuts at exact target samples in the isolated production-worklet test. Full output-device and integrated ride timing are unverified. [Evidence](docs/benchmarks/m7-event-timing/README.md)
- [ ] **M7.3 Build the Nomad voice.** Preserve the 270° and 450° spacings over 720° of crank rotation. Drive pressure pulses, intake, resonance and exhaust response from RPM, delivered torque and throttle history. Align recording cycles, blend load and speed bands smoothly, retain believable irregularity at idle and avoid obvious repeated loops. Use procedural synthesis as a controllable fallback.
- [ ] **M7.4 Locate the sound.** Separate intake below the rider, exhaust behind, transmission, chain, brake, tire contact and wind. Change filtering with camera and helmet. Vary road hiss with surface and moisture. Add rail and cliff reflections, short gallery reverberation, wind shelter and sparse environmental sounds. Avoid artificial Doppler between the rider and their own engine.
- [ ] **M7.5 Mix and listen.** Keep idle detailed on headphones and audible on laptop speakers. Preserve throttle dynamics as speed rises. Offer engine, wind, ambient and master levels. Test mono, stereo, muted start, resume and volume changes. Compare at equal perceived loudness. Inspect the event trace, waveform and spectrum alongside the recording.
- [ ] **M7.6 Check sound against visible causes.** **In progress** · Review R1 tire crunch, R4 deck events, R5 gravel ticks and the change from sheltered R6 to exposed R8 with headphones. Use the earlier sound references and measured events for tuning. The eight stills provide visual timing cues only. The [per-wheel wet/loose response](docs/benchmarks/m3-wheel-surface/README.md) and isolated shift timing are partial evidence; live matched-motion listening and recorded references remain open. [Evidence](docs/benchmarks/m7-event-timing/README.md)

**Exit** — Record idle, fixed-RPM load changes, neutral blips, uphill pull, two shifts, downhill overrun, gravel, gallery and a stopped engine. Require zero lost or duplicated shift events in a ten-minute stress replay, no clicks or hard clipping, peak headroom of at least 1 dB before encoding and no audible dependency on display rate. Review on headphones and speakers. Report synthetic-only voices explicitly.

## M8 Accept one complete ride

**Files** — [UI](src/ui.ts), [styles](src/style.css), [settings](src/storage.ts), [asset loading](src/assets.ts) and the M0 replay harness.

- [ ] **M8.1 Integrate the experience.** **In progress** · The player can continue a trip or enter the ride with one primary action. Keep bike, route and conditions easy to reach, advanced settings secondary, the HUD quiet and FPS visible in the chosen corner. Preserve player preferences, remapping, touch safe areas, keyboard focus, contrast, reduced motion and automatic or manual gears. This pass groups first-run instructions, ride and pause actions, quick adjustments and Advanced settings. Production browser smoke covered fresh and saved rides, Settings access and MPH persistence on desktop and emulated touch. The touch run also reached Done and Resume in landscape. Finish live Garage, rebinding and photo checks and verify physical hardware independently. The earlier [Route Atlas tests](docs/benchmarks/m8-world-menu/README.md) remain separate; neither menu pass alone establishes complete-ride or device sign-off. [Evidence](docs/benchmarks/m8-first-ride-menu/README.md)
- [ ] **M8.2 Run the same maneuver across every system.** During a wet gravel exit, the front tire enters first. Its load, lateral grip, contact sound and spray change together. The rear follows after the wheelbase delay. Rear slip changes delivered torque, revs, rider posture, plume and track depth. As both tires regain pavement, slide and noise settle smoothly. The camera follows the same event once. Compare tick-by-tick telemetry with audio and video.
- [ ] **M8.3 Play without the script.** Ride slowly, hold a constant speed, accelerate hard, change direction, look backward, stop under a tree, cross the shoulder, enter the gallery at night and return to a saved off-road pose. Use keyboard, gamepad and touch. Repeat the same maneuvers on the Alpine control route. Keep the existing route and menu tests passing. The separate [off-road mode](docs/benchmarks/m10-offroad-mode/README.md) adds an independent two-axis play and persistence gate; it does not replace the Alpine control or Fjord checks.
- [ ] **M8.4 Review and repair.** Assemble locked shots A–G, uncut real-time rides with audio, a matched comparison sheet, performance logs, device table, asset register and defects ranked by impact. Fix the worst immersion break, recapture its shot and repeat. Keep known flaws visible in the report.
- [ ] **M8.5 Sign off the Fjord comparisons.** Complete the first-test column in [visual review](#visual-review). Attach the R2 open coast, R3 wet cockpit and R6 canopy transfer clips to the route verdict. Record any unresolved mismatch against the corresponding milestone. Preserve the full regional rows for M9.

**Exit** — The full route meets the primary tier, camera, contact, audio, reference review and recovery requirements. If independent review or device checks are pending, preserve that status. Keep the new route opt-in until it qualifies. A beautiful isolated frame cannot close M8.

## M9 Extend the world without losing quality

Only expand the approved systems. Keep existing content playable throughout. Estimate each pack after a representative sample. Allow **8–18 person-days per additional bike**, **15–35 per distinct regional kit** and **12–24 for the first endless-route integration**, before unusual capture or simulation work. Shared lighting variants can reuse an approved kit after review.

- [ ] **M9.1 Build the endless route director.** Connect authored road segments using compatible entry and exit position, tangent, curvature, grade, bank, elevation and drainage. Select by seeded geography, sight distance, pace, recent silhouettes and landmarks. Give each region a sequence of enclosure, reveal, rest and technical bends. Validate intersections, water continuity, unreachable exits, bridge clearance and rail coverage before committing tiles. Use a deterministic safe connector when generation fails.
- [ ] **M9.2 Prove variety.** Start with a 20 km manually reviewed journey. Log landmark and road-pattern repeats, including bridges and galleries currently tied to recurring stations. Target no identical signature landmark inside 10 km. Review a route map, contact sheet every 250 m, reverse views and three uncut ten-minute rides. Extend across seeds only after visible repeats are corrected.
- [ ] **M9.3 Give each region a reason to exist.** First build Alpine and winter variants with snowpack, plowed crown, wheel compression and sun-facing melt. Next build Red Canyon with layered rock, scrub, sand tracks and airborne dust. Then address coastal water, forest humidity in the Western Ghats, Himalayan scale, meadow flowers, autumn and Sakura canopies, and night lighting. Treat Endless Journey as a connected route through validated kits. Use the separate [four off-road region studies](docs/benchmarks/m10-offroad-mode/README.md) for steppe, volcanic highland and eroded valley cues, without treating menu illustrations as scene evidence.
- [ ] **M9.4 Extend physics only where observable.** For sand or snow, test a bounded wheel-local displacement grid with compression, displaced edges, resistance and slow recovery. Store tile deltas for return trips. Use a consistent lower-cost force model across tiers. Verify the wheel can revisit its rut. Label purely cosmetic tracks honestly.
- [ ] **M9.5 Complete the fleet.** Follow the Nomad with Vortex, Atlas, Spectre, Phantom and Monarch. For each, repeat geometry, fitting, dynamometer or comparable performance checks, engine identity, mirrors, instruments, gear ratios, seating, lean clearance and slow-speed behavior. An adventure bike, sport bike and cruiser should be distinguishable in a blind handling and sound test.
- [ ] **M9.6 Exercise the full conditions matrix.** Group weather by visibility, moisture, wind and precipitation. Test all presets and dynamic transitions with representative times and bikes using pairwise coverage. Add explicit extremes for wet night, winter glare, foggy bridge, low sun through trees, clear-to-storm and recovery after a long pause.
- [ ] **M9.7 Finish all eight settings.** Review the R2, R4 and R8 coastal route at three separate landmarks, the R3 Alpine cockpit, R6 old-growth forest, R1 winter pass, R5 canyon and R7 open highlands. Require each environment to hold up on approach, during a stop and on departure. Keep a separate verdict per row.

**Exit** — Every released pack has provenance, performance evidence, two representative clips, a reviewed material and pose sheet, passing physics tests and a working lower tier. Mark older content still awaiting the pass as legacy in the production register. Do not claim fleet-wide parity from the Nomad result.

## M10 Verify the release

- [ ] **M10.1 Ship only what is needed.** Split the active bike, region and sound pack from the garage library. Optimize GLBs, remove hidden geometry, instance repeatable parts, compress texture channels appropriately, preserve height data exactly and stream higher mips. Version cached files and validate missing, stale and interrupted downloads. Keep game assets local to the distribution.
- [ ] **M10.2 Test real devices.** Run production builds on named discrete and integrated Windows GPUs in Edge, Chrome and Firefox, a Mac in Safari, and physical Android and iOS devices where supported. Test resizing, touch rotation, controller disconnect, audio permission, hidden tabs, lost WebGL context, low memory and fallback rendering. Publish which combinations were actually tested.
- [ ] **M10.3 Run endurance.** Retain the existing fast four-seed, 250 km per seed simulation check. Add 120 Hz deterministic tests with real contact generation and randomized worker order. Run one-hour rendered production rides on the primary and constrained profiles and a four-hour desktop soak with weather, turns, re-entry, saves and origin shifts. Record memory, active objects, stale jobs, audio queue health, thermals and worst stalls. The [deterministic four-seed test](tests/ride.test.ts) was rerun for 1,000 simulated kilometres; it is not a rendered soak or evidence of device endurance.
- [ ] **M10.4 Protect player data.** Exercise every available old save version, new save and restore, settings migration, failed storage, interrupted write, missing pack and safe return. Verify a failed migration preserves the old record. Test offline use of installed or locally served assets without external runtime dependencies. For the [off-road mode](docs/benchmarks/m10-offroad-mode/README.md), verify mode, seeded region, trail option, both spatial axes and heading across reload while preserving older road saves.
- [ ] **M10.5 Make release reversible.** Archive build identifier, source and asset manifests, rights and credits, comparison captures, performance statement, known limitations and previous working bundle. Exercise a rollback with a saved ride. Review the public description against actual device coverage.
- [ ] **M10.6 Audit every visual claim.** Open the eight review records from the candidate build. Repeat any shot affected by last-minute optimizations. Verify that references and benchmarks are excluded from the game bundle. Publish an overall visual completion claim only once all eight rows have passing evidence.

**Exit** — No open data-loss, crash, broken-control, unbounded memory, missing-rights, persistent camera-comfort or world-contact defects. Report remaining cosmetic issues and unsupported combinations. Publish only the performance tiers that passed.

## Asset production rules

Use [ASSETS.md](ASSETS.md) and [the manifest](public/asset-manifest.json) as the register entry points. For each asset record author, source URL or session, acquisition date, license and proof, attribution, redistribution conditions, modifications, units, file hash, bytes on disk and estimated decoded memory. Flag editor-only or reference-only material. Do not spend money, commission work or publish footage without explicit authorization.

| Asset group | Production method | Required inspection |
| --- | --- | --- |
| Hard-surface components | Read the [Sculta language reference](https://github.com/wrong-nebula/sculta/blob/main/docs/reference/language-and-formats.md) before generator edits. Keep editable source, separate reusable components, local pivot metadata, exported GLBs and Three.js PBR assignments. | Rebuild from a clean checkout. Inspect normals, edge highlights, scale, independent rotation, clearances and moving mounts. |
| Rider, vegetation, complex surfaces | Prefer licensed professional scans, skinned meshes and calibrated PBR sets. Preserve originals outside shipped bundles where required. Optimize topology, bake detail, add distance levels and compress compatible textures. | Inspect silhouette, real scale, seams, wind anchoring, hands, cloth, joint deformation and texture density from actual cameras. |
| Terrain and water | Track source elevation and attribution, scale, erosion settings, tile borders, water datum and procedural seeds. | Check crest profiles, shoreline joins, drainage, collision, reverse views and reflection alignment. |
| Sound | Maintain cleared masters, microphone and RPM notes, edited loops, mixture parameters and procedural fallback. | Check phase, noise, loop boundaries, headroom, event timing, playback cost and distribution rights. |

Every visual asset gets an ungraded turntable or review sheet under neutral, low sun and overcast lighting, an in-game near and far view, a motion check and a cost measurement. Start with a high-quality master. Reduce detail until the next reduction is visible in a playable view, then retain the preceding level. Reject unfinished placeholder shapes from the approved library.

## Risks and scope decisions

| Signal | Response |
| --- | --- |
| Averages look good but the bike still jumps | Follow the same event through input, wheel contact, interpolated pose, camera, GPU and display. Resolve the first divergent stage. Do not increase general smoothing to mask a frame stall. |
| Detail makes the 60 Hz test fail | Isolate the expensive pass. Cut duplicate reflection work, distant foliage overdraw, optional shafts, nonessential film effects and far shadow refresh in that order as measurements justify. Preserve control response, fixed landmarks, wheel contacts, close road detail and the agreed resolution floor. |
| The scene looks artificial at noon | Disable grading and effects. Check proportions, silhouette, repetition, physical scale, material roughness, contact shadows and color space. Reintroduce effects individually. |
| Route changes jeopardize travel or saves | Keep the old generator selectable by save version. Launch the new route behind a flag. Prove the crossing, off-road return and safe connector before migrating defaults. |
| A rider, sound or texture lacks distribution rights | Use a cleared substitute or the current original content. Keep the quality item open and list the difference in the review. |
| The scope exceeds available time | Protect the finished Fjord ride, smooth controls, real terrain and honest performance tiers. Delay new regional kits, additional polished bikes, costly deformation and optional cinematic effects in that order. |

## First five changes

The original baseline sequence is retained for reproduction. Use the [impact order](#priorities-by-visible-impact) for new changes. Each change should be reviewable on its own. Avoid combining a renderer rewrite, a physics change and an art pass in a single comparison.

1. **Protect the baseline.** Add an output-directory option shared by the existing capture tools. Save original logs and frames with settings and revision. Prove two runs cannot overwrite one another.
2. **Add the frame trace.** Build the bounded recorder and report generator. Compare tracing enabled and disabled. Capture fixed 1080p and adaptive runs on Fjord Road and Alpine Pass, with audio active.
3. **Add input replay and motion probes.** Record a real ride, then replay at multiple frame schedules. Track the axle, tank, horizon and a distant landmark around turns and rebases. Rank the causes of slow frames and unexpected movement.
4. **Fix the highest-impact verified fault.** Choose the smallest change supported by the trace. If streaming is responsible, stage incoming sections and preserve contact coverage. If the error starts in the camera, correct the common presentation transform. If GPU time dominates, optimize the measured pass. Run the same controls again.
5. **Close M1 and start the route contract.** Finish the remaining M1 checks in separate small changes as needed. Introduce a shared ground-query test across Low and High before changing terrain generation. Draw the first plan and elevation of the 2.4 km ride.

### Local checks

Use the project's locked dependencies and PowerShell commands from the repository root. Game capture runners create separate directories under `.source/runs` or the `AETHER_RUNS` parent. Some browser scripts require the dev server on port 5180. Inspect each runner's configured URL before labeling a result as production.

| Purpose | Existing commands |
| --- | --- |
| Type safety, unit tests and bundle | `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build` |
| Local development server | `npm.cmd run dev` |
| Camera and streaming diagnosis | `npm.cmd run test:camera`, `node tools/soak.mjs 45 --stability` |
| Terrain, road and off-road | `npm.cmd run test:highlands`, `npm.cmd run test:road`, `npm.cmd run test:offroad` |
| Rider, interface and production | `npm.cmd run test:poses`, `npm.cmd run test:menu`, `npm.cmd run test:production` |
| Short real-time audio and video comparisons | `node tools/fjord.mjs` and `node tools/fjord.mjs --alpine` |

Run `npm.cmd run benchmark` for measured rides and `npm.cmd run verify:phase` for archived comparisons. See [keyboard replay and feature isolation](docs/benchmarks/m0-01/README.md#reproduction) and [terrain, camera and frame tests](docs/benchmarks/m1-02/README.md#reproduce). Run `npm.cmd run check:tracker` to exercise the filters and links in Edge. Long-duration and device qualification remain open.

## Handoff

For every future **continue**, read this file, the latest evidence and the current workspace diff. Resume with the highest-impact ready change in the [priority list](#priorities-by-visible-impact). If an asset is unavailable, record the gap and advance independent work. Preserve user changes and keep a working ride at every step. For visual work, name the R1–R8 scene and its most important unresolved defect before editing. Update the review record with evidence after each pass.

- [ ] **Record the change.** Note the exact defect, reproduction, files touched, settings, affected shots and how to revert it.
- [ ] **Record the result.** Save before and after frames, a normal-speed clip with sound when relevant, raw timing, physics checks, GPU and memory changes, errors and the review score.
- [ ] **Decide and update.** Keep a change only when it solves its target without breaking another requirement. Mark completed milestone tasks in this file with evidence links, update [ROADMAP.md](ROADMAP.md) and [PERFORMANCE.md](PERFORMANCE.md) as appropriate, and write the next concrete task.

Update the numbered checklist in this file. Add `**In progress**` or `**Blocked**` to the relevant line, or change `[ ]` to `[x]` with an `[Evidence](relative-file)` link when verified. With PowerShell 7+ installed and the archived `docs/` and `previews/` links available, run `npm run tracker` to regenerate [the task tracker](PROGRESS.md) and [the illustrated plan](REALISM_PLAN.html). The tracker counts each numbered milestone task once. Use `node tools/measure-references.mjs --bundle` only to recreate the documentation images from the original PNGs.

**Current state** — M0, M1.1–M1.6, M4.3, M5.1 and M6.2 are complete. [Contact shadows](docs/benchmarks/m4-shadows/README.md) follow the wheels on all six bikes. [Endless Journey](docs/benchmarks/m5-landscapes/README.md) now visits 12 landscapes. [Foliage checks](docs/benchmarks/m5-foliage/README.md) cover projection shifts, near and far tree shapes and the canopy shadow grid through a moving bend. [Wet-road checks](docs/benchmarks/m4-motion/README.md) cover three reflection views, two rails and moving and parked wheels. [Verge checks](docs/benchmarks/m5-verge/README.md) cover eight camera pairs and one moving forest crossing. [Red Canyon](docs/benchmarks/m5-canyon/README.md) uses Grand Canyon relief for the skyline and terrain. Check the gallery at both portals in motion. Persistent tracks, spray inertia, the 18 ms p95 goal and all eight visual approvals remain open.
