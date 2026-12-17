# Bike outline compositing · M4.6

**Controlled WebGL reproduction passed.** This hotfix targets the translucent-looking outline
around the motorcycle in the Film rendering path. It starts from `126e81a`
and does not include the separate Off Road art work.

The composite shader keeps samples of the vehicle separate from samples of
the world behind it when calculating ambient shading, edge filtering, camera
shutter blur and wheel blur. This is a post-processing fix; it does not
change the motorcycle model or its material opacity.

## Controlled comparison

[Original](baseline.png) · [Corrected](candidate.png) · [Original pixel
difference](baselineDiff.png) · [Corrected pixel difference](candidateDiff.png)

In a dry 640×360 parked fixture at quality 2 (aperture off), the old
Film pass darkened 13,233 pixels outside the vehicle mask by more than
1/255 luma. Of these, 8,097 were more than two pixels away. The corrected
classified sample and the Film-off control each had zero such pixels.
Parked blur settings of 0 and the release default, 0.37 yielded identical baseline pixels.
Relabeling the fixture geometry as scenery preserved all 13,233 darkened
pixels with the new shader, so the test does not indicate globally disabled
ambient shading. See the [exact measurements](results.json).

In the [moving baseline](movingBaseline.png) and
[moving candidate](movingCandidate.png), darkening outside the spoke
openings dropped from 8,697 pixels to zero. Blur still changed 3,560 pixels:
the remaining 1,560 darkened background pixels were all inside spoke
openings, where wheel blur is expected. [Moving difference](movingCandidateDiff.png).

```sh
node tools/bike-outline-review.mjs
```

The clean production build and 232 automated tests passed. The controlled
fixture uses the actual Film shader with synthetic geometry in Chromium
WebGL. It does not establish the result on a full Atlas live ride, at every
quality tier, or on physical hardware. M4.6 remains open.

## Follow-up: moving ground shadows

The first pass protected the bike silhouette, but a real Atlas ride still
showed faint duplicate arcs on the road. The bike's moving contact shadow
is shaded into road pixels, so the original material-mask fix did not
exclude it from scenery motion blur. The follow-up protects the short
region near the actual tire contact points and their sun offset, while
keeping the normal camera shutter on the rest of the scene.

In a matched [Atlas gameplay comparison](native-contact-before-after.jpg)
on dry Golden Plains (High, 640 × 360 software WebGL, 28 m/s, Blur 0.37),
darkened ground pixels beneath the tire outlines fell from 16 to zero.
Spoke blur and far-road blur remained effectively unchanged. The matched
test used the same pose, camera, tire masks and Film-off control. This does
not establish physical-GPU, Ultra or wet-weather results.
[Gameplay measurements](native-contact-results.json) ·
[Controlled contact-shadow regression](contact-shader-results.json)
