# Dedicated off-road free roam · M8.3 / M9.3 / M10.4

**Status: first playable implementation; visual and release checks remain
open.** This mode is separate from riding off the shoulder of an existing
paved road. It adds two-axis terrain, four regions and optional trails.

## Player contract

- The title offers distinct **On Road** and **Off Road** paths. Existing road
  maps, road departure/recovery and saves remain usable. Previewing, switching
  setup tabs or cancelling a new ride does not overwrite an active save.
- A new off-road ride chooses one independently seeded region and whether dirt
  trails are present. Trails are optional routes through the land, not walls
  or steering rails. They can be left or crossed with manual control.
- The bike can travel in both horizontal directions, turn back and cross terrain
  tile boundaries in any direction. Terrain should follow the bike rather than
  an invisible road corridor. Revisited coordinates should reproduce the same
  land for the same region and seed, even after local origin shifts.
- Continue should restore mode, region, seed, trail option, both position
  coordinates, facing direction and odometer rather than snapping to a one-axis
  route station. Road saves should still restore their original routes.
- Initial orientation aids are a heading indicator and local trail diagram.
  A full surveyed map, saved waypoints and long-distance route planning are not
  part of this first pass.

## Region identity

These are game environments inspired by the references, not surveyed copies of
the real locations or suggestions for real-world riding access.

| Region | Visual target | On-ride recognition check |
| --- | --- | --- |
| Caucasus Steppe | Gold grass and gray-green scrub across open ridges, with broad mountain foothills beyond. [Caucasus conservation atlas](https://eiec.gov.ge/-/Documents/Download/1017#page=27) | A ridge-top soil ribbon remains readable against dry grass; open shoulders invite leaving the trail. |
| Icelandic Highlands | Dark volcanic soil and stone, local moss, and gray or ochre-red slopes beyond. [Fjallabak geology and habitats](https://www.ust.is/english/visiting-iceland/protected-areas/south/fjallabak-nature-reserve/nature-and-geology/) | Near-black ground and patches of bright moss read independently of the sky grade; distant bare or colored ridges remain discernible. |
| Patagonian Steppe | Tawny, wind-shaped grass and low shrubs under a wide horizon and distant Andean silhouettes. [Argentine National Parks ecoregion](https://www.argentina.gob.ar/parquesnacionales/ecorregiones/estepa-patagonica) | A broad, dry plateau with sparse vegetation feels different from the more enclosed Caucasus foothills. |
| Chachuna Valley | Sun-baked light rock and clay, eroded gullies, dry scrub and subtly greener wash margins. [Agency of Protected Areas of Georgia](https://www.apa.gov.ge/En/Home/OpenPDF?fileId=132#page=1) | Eroded edges, layered slopes and drainage shapes are legible at ground level without forcing the rider into one gully. |

Original menu illustrations identify these choices for the player. They are not
live gameplay captures or evidence of a visual match. User-provided reference
screenshots are direction only and are not shipped in the repository.

## Verification checklist

| Check | Evidence to keep |
| --- | --- |
| Select a region and start | Run the production title and mode picker with all four labels; verify the preview corresponds to the selected region, trail state stays a draft until confirmed, and both fresh and returning riders still see the intended actions. |
| Ride freely and revisit | Drive away from any trail, cross positive **and** negative tile boundaries on both axes and return. Verify movement, stable terrain and matching sampled heights after repeated origin shifts. Capture coordinates and region/seed, not just the minimap. |
| Toggle trails | Check that Off removes the visible optional routes without constraining travel. With trails on, leave one, cross it at an angle and rejoin manually. Record separately whether the mode changes recorded wheel grip, dust or only trail rendering. |
| Save and resume | Take a nontrivial off-trail heading and position, save, reload and Continue. Compare both position components, heading, odometer, region, seed and trail option. Check that older road saves still resume without mode migration or loss. |
| Stay clear of the road regression | Run existing road/off-road corridor tests separately, including shoulder excursions, recovery and re-entry. Confirm the two-axis mode does not silently replace those systems. |
| Review scenery and delivery | Capture a moving production view and a stopped matching composition for each region. Identify hardware, tier and browser; retain errors, skipped views and motion limits. Run desktop keyboard and compact touch separately. Test physical hardware and controller behavior before claiming support. |

## Production browser checks

The [worker-enabled desktop release-candidate run](production-rc2.json) passed
ten checks in software Chromium at 900×580. **Off Road** opened four
distinct illustrated previews; **On Road** retained its 15 choices.
Back or Escape discarded route and mode drafts without replacing the save.

**Start off-road ride** reached a live Chachuna Valley ride. Keyboard
steering took the bike off the trail and showed **FREE ROAM** in the HUD.
Explicitly applying **Trail off** updated the active ride. After a full page
reload, **Continue** restored the trail-off state, map, seed, bike and both
saved coordinates within 5 m as the bike began moving. Explicitly starting
Golden Plains switched back to a live On Road ride. There were no browser
errors. The optional frame capture timed out on the software renderer.

This run exercised Chachuna Valley in gameplay, not all four regions with
native input. The separate CPU tests cover manual trail departure and
rejoin in all four regions. Neither check establishes physical-device
support or frame rate.

```sh
npm run build
npm run check:offroad-mode
```

## Terrain-only captures

[Caucasus Steppe](offroad-caucasus.webp) · [Icelandic Highlands](offroad-iceland.webp)
· [Patagonian Steppe](offroad-patagonia.webp) · [Chachuna Valley](offroad-chachuna.webp)

These [960×540 samples](region-captures.json) use the exact graded-terrain
source at `8ec2ebe` in a Three.js lightbox (seed 9781). There is no ride UI
or bike. They are separate from both the menu illustrations and a moving
production capture; the listed geometry counts come from the lightbox.

## Integrated terrain and ride checks

The [tile generator](../../../src/offroad-world.ts) streams a square around
the bike on both axes, with 96 m ground tiles and a 3 m height grid. The
production path builds tile meshes in a [worker](../../../src/offroad-worker.ts). The
[terrain sampler](../../../src/offroad-terrain.ts) uses the same triangular
surface for both axle contacts and distinguishes compact trail from loose
ground. This is procedural terrain, not a height survey or a prerecorded
road corridor.

The [integrated ride and terrain test](../../../tests/offroad-mode-integration.test.ts)
passed all five cases. It left and rejoined the optional trail in each region.
The signed-axis case crossed six tile boundaries over four steering headings
near ±200 km coordinates, repeatedly moving the local origin. It retained at
most 49 ground tiles and nine detailed dressing tiles. Its wheel-height
samples and ray hits against loaded triangles matched to numerical precision.
These are deterministic CPU checks, not a frame-rate or rendered-endurance
measurement.

The [terrain regression tests](../../../tests/offroad-world.test.ts) also
passed 19 cases, checking shared tile edges, surface and slope sampling,
horizon joins, and bounded geometry cleanup. The optional trail runs along
a graded valley instead of straight up a ridge. In an exploratory sample of
three seeds across all four regions over 16 km per seed and region, the
highest observed grade was 21.19% along the trail centre and 23.10% on the
sampled wheel lines. These are observed maxima, not a global grade cap.
Switching trails off removes the compact dirt ribbon and its grip effect;
the valley landform remains.

In a separate [Chromium worker integration check](worker-evidence.json), all
20 scripted moves across the four regions kept ground under the target.
There were no worker errors. The largest observed foreground enqueue or
install step was 1.9 ms. After the initial worker warm-up (up to 524 ms),
background tile settling took 54–185 ms in that fixture. These measurements
are not presented frames, FPS or sustained-device timing.

## Outside the first visual pass

The targets above do not stand in for photoreal surface scans, authored cliff
and gully geology, distinct root and plant forms, realistic wind and erosion,
or matched screenshots from a moving ride. More natural terrain layering,
vegetation, landmarks, branched trails and wet/dry surface transitions need their own ground-level and distant comparisons. Keep the
original eight environment review rows open unless their existing evidence
gates independently pass.

## Follow-up browser receipts

On the final graded build with the night-sky follow-up, twelve [desktop
checks](production-desktop.json) and seven [emulated phone-touch
checks](production-touch.json) passed with no page or network errors. Desktop
adds fresh Enter navigation and the converse save test: a live On Road save
survives previewing and cancelling Off Road, then reload and Continue. Touch
checks cover both selectors, live Chachuna, Back, Continue and switching to
Golden Plains. A software-WebGL touch viewport is not a physical handset
performance test.
