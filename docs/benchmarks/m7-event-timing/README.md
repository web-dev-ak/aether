# Engine event timing · M7.2 and M7.6

The renderer previously could post several shift updates before the
worklet rendered its next block. A late batch could collapse separate cuts.
The shared, bounded queue now keeps the simulation tick for each shift and
maps it to an audio sample. Rendering the parts of a block before and after
a cut preserves crank phase. The worklet and the non-worklet fallback share
the same event path. Pause, clock reset, and bike swap discard stale shifts.

## Verified

- The [deterministic test](../../../tests/audio-events.test.ts) emitted
  and consumed all **3,599 shifts** during a 600-second simulated queue
  exercise. These are simulated events, not a recorded 10-minute ride.
- In Chromium 158 with an isolated 48 kHz offline audio context, the last
  pre-change [baseline](baseline.json) yielded onsets at `0, null, null`.
  The shipped-worklet [candidate](candidate.json) yielded 3,072, 12,672
  and 22,272 samples, exactly the requested indices. The JSON records
  identify each bundled worklet by SHA-256.
- The [mix tests](../../../tests/audio-mix.test.ts) exercise continuity
  and input extremes; [wheel surface tests](../m3-wheel-surface/README.md)
  cover split wetness and loose material used by the tire sound and spray.

The browser runner renders the two synthetic worklet buses, not the rendered
game or a physical output device. Live listening, output latency, recording
layers, differences across bikes, and shifts aligned with motion in a
normal-speed ride are still open.

```sh
npm test -- tests/audio-events.test.ts tests/audio-mix.test.ts
npm run build
node tools/audio-events.mjs
```
