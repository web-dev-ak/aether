# On Road obstacle impacts

The old scenery solver rotated the bike toward a tangent on contact; a centered
hit could rotate it about 97 degrees in one 120 Hz tick. Wall and rail contacts
also replaced heading with the nearest road tangent. The revised solver keeps
the existing collision footprints and the original side of a barrier, removes
only the inward normal component of bike velocity, and scales the remaining
tangent velocity down instead of turning the chassis to face it.

At a blocked standstill, the player can explicitly steer away at walking pace.
The steering response is bounded to at most 0.382 degrees per physics tick;
holding straight never requests this rotation. A thin scenery contact skin
prevents repeated throttle surges through the separation gap. Free Roam's
decoration remains visual-only; this change applies to On Road, including its
rideable verges. Water and manual recovery remain separate.

## Reproduce

```sh
npm run typecheck
npm test -- --testTimeout 120000 tests/contact.test.ts tests/offroad.test.ts tests/verge.test.ts tests/crags.test.ts tests/foliage.test.ts tests/replay.test.ts
```

The 25 checks passed in the isolated collision build. They include direct
tree/stone/building/lamp hits, a wall stop, both glancing signs, same-side rail
and wall recovery, world rebase, repeated held throttle, deliberate steering
escape, and collision-free replay under six render cadences.

## Streamed-world browser verification

Chromium opened an actual On Road ride with seed 8347291. QA positioned the
bike for repeatable hits without replacing the colliders or the game tick.
The same streamed scenery obstacle produced a 93.41° one-tick rotation on
the previous build and 0° on the fix. The real bridge guardrail at 1,232 m
went from a 53.41° snap to 0°, retaining tangential speed. Both builds
reported zero page, console, and HTTP errors. Deliberate steering escape
passed in the fixed-step stone test, not a live hardware playtest.
