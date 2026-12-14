import assert from 'node:assert/strict'
import { stats } from './trace-report.mjs'

// Check the live app's scale per frame, including warm-up. Duration metrics
// below refer to the previous frame, which was on screen during the interval.
export function inspectScale(trace, variant, replay, warmup, original = false) {
  const { frames, info, controls, checkpoints } = trace
  const [, mode, rate] = variant.split('-')
  const cap = Number(rate),
    adaptive = mode === 'adaptive'
  assert.equal(info.settings.limit, cap)
  assert.equal(info.settings.dynamic, adaptive)
  assert.deepEqual(controls, replay)
  assert.deepEqual(info.viewport, [1920, 1080])
  assert.equal(info.dpr, 1)
  assert.equal(info.end.mode, 'worklet')
  assert.equal(info.end.audioState, 'running')
  assert.equal(info.end.collisions, 0)
  assert(checkpoints.some((c) => c.d < -10) && Math.abs(checkpoints.at(-1).d) < 4)
  const min = adaptive ? (original ? 0.48 : info.settings.minScale / 100) : 1
  const since = frames[0].now
  let elapsed = 0,
    sharp = 0,
    full = 0,
    drawnPixels = 0,
    samples = 0,
    wait = 0,
    worst = 0,
    count = 0
  const intervals = [],
    changes = []
  for (const [i, row] of frames.entries()) {
    const prev = frames[i - 1] ?? row
    assert(row.submitted && row.scale >= min && row.scale <= 1)
    assert.equal(row.width, Math.floor(1920 * row.scale))
    assert.equal(row.height, Math.floor(1080 * row.scale))
    if (row.interval) {
      wait += row.interval
      count++
      worst = Math.max(worst, row.interval)
      if (prev.now - since >= warmup * 1000) {
        intervals.push(row.interval)
        elapsed += row.interval
        if (prev.scale >= 0.8) sharp += row.interval
        if (prev.scale === 1) full += row.interval
        drawnPixels += prev.width * prev.height * row.interval
      }
    }
    const a = row.adaptation
    if (a) {
      assert(adaptive && !original)
      assert.equal(a.limit, cap)
      assert.equal(a.at, row.now)
      assert.equal(a.minimum, min)
      assert.equal(a.previous, prev.scale)
      assert.equal(a.scale, row.scale)
      assert(a.target <= cap && a.target > 0)
      assert(Math.abs(a.fps - (1000 * count) / wait) < 1e-6)
      assert(Math.abs(a.trimmedFps - (1000 * (count - 1)) / (wait - worst)) < 1e-6)
      samples++
      count = wait = worst = 0
    }
    if (!original && (!i || prev.scale !== row.scale)) {
      assert.deepEqual(row.viewport, [0, 0, 1920, 1080])
      assert.deepEqual(row.hud, row.viewport)
      assert.deepEqual(row.meter, frames[0].meter)
      assert(row.meter[2] > 0 && row.meter[3] > 0)
    }
    if (prev.scale !== row.scale) {
      if (!original) {
        assert(a, 'Missing scale change record')
        if (row.scale > prev.scale) {
          assert.equal(a.reason, 'recovery')
          assert(row.scale - prev.scale <= 0.050001)
          assert(row.now - (changes.at(-1)?.at ?? since) >= 4999)
        } else assert(['sustained load', 'heavy load'].includes(a.reason))
      }
      changes.push({ at: row.now, scale: row.scale, reason: a?.reason })
    }
  }
  if (adaptive && !original) assert(samples > 0)
  const timing = stats(intervals)
  const percent = (ms) => (100 * ms) / elapsed
  return {
    cap,
    mode,
    fps: 1000 / timing.mean,
    p95: timing.p95,
    p99: timing.p99,
    worst: timing.max,
    peak: Math.max(...frames.map((f) => f.interval ?? 0)),
    slow: timing.over33,
    min: Math.min(...frames.map((f) => f.scale)),
    full: percent(full),
    sharp: percent(sharp),
    averagePixels: drawnPixels / elapsed,
    changes: changes.length,
    recovery: changes.filter((x) => x.reason === 'recovery').length,
    samples,
    frames: frames.length,
  }
}
