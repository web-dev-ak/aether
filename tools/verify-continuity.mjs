import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { summarize } from './trace-report.mjs'

const root = 'docs/benchmarks/m1-02'
const read = (name) => JSON.parse(readFileSync(join(root, name)))
assert.deepEqual(read('production-check.json').errors, [])
for (const name of ['streaming.json', 'streaming-final.json']) {
  const { results, errors } = read(name)
  assert.deepEqual(errors, [])
  assert.deepEqual(
    results.map((r) => [r.relocate, r.delay]),
    [
      [false, 100],
      [false, 250],
      [true, 100],
      [true, 250],
    ],
  )
  for (const r of results) {
    assert.equal(r.hiddenTicks + r.hiddenDistance + r.mixed + r.collisions, 0)
    assert.equal(r.newWidth, r.target)
    if (r.relocate) assert(r.heldDistance === 0 && r.skipped > 0 && r.resumeDistance > 0)
    else
      assert(
        r.skipped === 0 && r.heldFrames > 0 && r.heldDistance > 0 && r.activated > r.heldFrames,
      )
  }
}

// Compare only the common simulation ticks. A run stops at a displayed frame,
// so the final partial second can contain a different number of ticks.
for (const route of ['alpine-fixed', 'fjord-fixed']) {
  let base
  const trials = ['terrain', 'reflections', 'final'].map((pass) => [pass, route])
  if (route === 'alpine-fixed')
    trials.push(
      ['visibility-pair', 'alpine-fixed-visibility'],
      ['visibility-pair', route],
      ['adaptive', 'alpine-adaptive'],
    )
  for (const [pass, variant] of trials) {
    const raw = JSON.parse(gunzipSync(readFileSync(join(root, pass, variant + '.json.gz'))))
    const { frames, controls, events, checkpoints } = raw
    const summary = summarize(raw, read(pass + '/manifest.json').warmup)
    assert.deepEqual(raw.errors, [])
    if (pass !== 'adaptive') assert.deepEqual(summary.resolutions, ['1920x1080'])
    assert.equal(summary.audioState, 'running')
    assert.equal(summary.mode, 'worklet')
    assert.equal(summary.missing + summary.collisions, 0)
    assert.equal(frames.at(-1).shiftSequence, events.length)
    for (const [i, event] of events.entries()) {
      const f = frames.find((f) => f.shiftSequence === i + 1)
      assert.equal(f.gear, event.gear)
      assert.equal(Math.round(f.shiftTime * 120), event.tick)
    }
    base ??= raw
    assert.deepEqual(controls, base.controls)
    const n = Math.min(checkpoints.length, base.checkpoints.length)
    assert(n >= 20)
    assert.deepEqual(checkpoints.slice(0, n), base.checkpoints.slice(0, n))
    const steady = frames.filter((f) => f.interval && f.now - f.interval - frames[0].now >= 5000)
    const water = steady.filter((f) => f.lakeDraws > 0)
    const overlap = water.filter((f) => f.mirrorsDraws > 0)
    const { interval } = summary.metrics
    console.log(
      pass,
      variant,
      summary.fps.toFixed(2),
      interval.p95.toFixed(1),
      interval.p99.toFixed(1),
      interval.over33,
      'late of',
      steady.length,
      'water',
      water.length,
      'overlap',
      overlap.length,
      'worst incl startup',
      summary.stalls[0].interval.toFixed(1),
    )
    if (pass !== 'final') continue
    for (const f of frames) {
      assert(f.landmarks.horizon?.every(Number.isFinite))
      for (const point of Object.values(f.landmarks)) {
        if (point !== null) assert(point.every(Number.isFinite))
      }
    }
    const changes = frames.filter((f, i) => i > 0 && f.origin !== frames[i - 1].origin)
    assert(changes.length > 0)
    console.log(
      'Recorded',
      frames.length,
      'landmark samples across',
      changes.length,
      'origin changes',
    )
  }
}
