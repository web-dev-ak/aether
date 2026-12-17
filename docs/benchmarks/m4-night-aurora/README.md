# Aurora across maps · M4.4

Night Highway's aurora now appears in the nighttime sky on every On Road and
Off Road map. This is a stylized effect, not a claim about when an aurora
would be visible in the real places that inspired the game.

The [shared sky shader](../../../src/sky.ts) reuses the original curtain,
with the same directional and horizon masks. It fades with the daylight
blend and is dimmed by cloud, storm cover and haze. Night Highway keeps
its own galaxy backdrop and reflected-light tint; neither was added to
other maps.

## Controlled WebGL comparison

[Ordinary night before](night-before.png) · [same sky with aurora](night-after.png)
· [opaque test surface over the sky](occlusion.png)

The [probe](../../../tools/night-aurora.mjs) compares the actual sky shader
against `8ec2ebe` and against the new shader with only the curtain removed.
It renders 640×360 frames with fixed inputs. It exercises the 15 On Road
and 4 Off Road sky profiles, not 19 complete scenes or rides. The
[measurements](results.json) include the exact shader hash.

| Condition | Observed result |
| --- | --- |
| Clear night | Aurora visible in all 19 profiles. Representative shared sky mean RGB change: 32.79 on the 0–255 channel scale. |
| Dusk, haze and cloud | Representative mean changes reduced to 7.55 at dusk, 12.46 in haze and 0.60 under the cloudy test settings. Fully overcast had no changed pixels. |
| Daylight | Mean difference 0 and no altered pixels in all 19 profiles. |
| Legacy Night Highway | Clear frame exactly identical. In a cloudy/hazy comparison, only two of 230,400 pixels changed, each by at most one RGB channel value. |
| Opaque test occluder | No pixel changed in the masked surface; aurora still visible in the sky around it. |

```sh
node tools/night-aurora.mjs
```

These are shader and depth-order checks in Chromium, not matched shots from
a moving game. Full regional night-lighting, landscape silhouettes, changing
weather and device performance still need their own production validation.
