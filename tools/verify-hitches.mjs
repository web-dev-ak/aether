// Recompute the M1.3 measurements directly from submitted frames.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { summarize } from './trace-report.mjs'

const root = 'docs/benchmarks/m1-03/'
const read = (path) => JSON.parse(readFileSync(root + path))
const final = read('final/manifest.json')
assert.deepEqual(read('original/manifest.json').build, read('control/manifest.json').build)
assert.deepEqual(read('production-check.json').errors, [])
const unit = read('unit-results.json')
assert.equal(unit.numPassedTests, 56)
assert.equal(unit.numFailedTests, 0)
const streaming = read('streaming.json')
assert.deepEqual(streaming.errors, [])
assert.equal(streaming.build, final.build['index.html'])
assert.deepEqual(
  streaming.results.map((r) => [r.relocate, r.delay]),
  [
    [false, 100],
    [false, 250],
    [true, 100],
    [true, 250],
  ],
)
for (const r of streaming.results) {
  assert.equal(r.hiddenTicks + r.hiddenDistance + r.mixed + r.collisions, 0)
  assert.equal(r.newWidth, r.target)
  if (r.relocate) assert(r.heldDistance === 0 && r.skipped > 0 && r.resumeDistance > 0)
  else assert(r.skipped === 0 && r.heldDistance > 0)
}
const fixed = (n) => n.toFixed(1)
const table = []
for (const route of ['alpine-fixed', 'alpine-fixed-rain', 'fjord-fixed']) {
  let control
  for (const pass of ['original', 'slow-run', 'control', 'final', 'repeat']) {
    if (pass === 'repeat' && route !== 'alpine-fixed') continue
    const dir = pass + '/'
    const manifest = read(dir + 'manifest.json')
    const raw = JSON.parse(gunzipSync(readFileSync(root + dir + route + '.json.gz')))
    const { frames, info, controls, events, checkpoints } = raw
    const result = summarize(raw, 5)
    assert.equal(manifest.seconds, 24)
    assert.equal(manifest.warmup, 5)
    assert.equal(manifest.browser, final.browser)
    assert.deepEqual(manifest.assets, final.assets)
    assert.deepEqual(raw.errors, [])
    assert.deepEqual(result.resolutions, ['1920x1080'])
    assert.equal(info.settings.dynamic, false)
    assert.equal(info.settings.limit, 60)
    assert.equal(info.settings.quality, 2)
    assert.equal(info.end.audioState, 'running')
    assert.equal(info.end.mode, 'worklet')
    assert.equal(result.missing + result.collisions, 0)
    assert(frames.every((f) => f.queue <= 1 && f.chunks <= 9))
    control ??= raw
    assert.deepEqual(controls, control.controls)
    const rain = route.endsWith('-rain')
    if (!rain) {
      const n = Math.min(checkpoints.length, control.checkpoints.length)
      assert.deepEqual(checkpoints.slice(0, n), control.checkpoints.slice(0, n))
    }
    const around = (frame) => {
      assert(frame)
      return Math.max(
        ...frames.filter((f) => Math.abs(f.now - frame.now) <= 250).map((f) => f.interval ?? 0),
      )
    }
    const shifts = events.map((e, i) => {
      const row = frames.find((f) => f.shiftSequence === i + 1)
      assert.equal(row.gear, e.gear)
      assert.equal(Math.round(row.shiftTime * 120), e.tick)
      return around(row)
    })
    assert(shifts.length)
    const weather = []
    if (rain) {
      assert.equal(info.initial.s, 1670)
      assert.deepEqual(
        controls.map((c) => [c.tick, c.weather]),
        [
          [0, 0],
          [360, 5],
        ],
      )
      const first = frames.find((f) => f.raining)
      assert(first.s < 1864 && first.tick > 360)
      weather.push(
        around(first),
        around(frames.find((f) => f.s > 1864 && !f.raining)),
        around(frames.find((f) => f.s >= 2008 && f.raining)),
      )
    }
    const { interval, cpu, mainGpu, bufferBytes, draws } = result.metrics
    const links = frames.reduce((sum, f) => sum + (f.linkProgram ?? 0), 0)
    const cold = Math.max(
      ...frames.filter((f) => f.now - frames[0].now <= 1000).map((f) => f.interval ?? 0),
    )
    if (pass === 'final' || pass === 'repeat') {
      assert.deepEqual(manifest.build, final.build)
      assert.equal(links, 0)
      assert.equal(result.clampedMs, 0)
      assert(cold <= 50 && interval.over33 === 0)
      assert(result.fps >= 59 && interval.p99 <= 25)
      assert(bufferBytes.max < 5100000)
      assert(draws.mean < summarize(control, 5).metrics.draws.mean * 0.85)
    }
    table.push({
      pass,
      route,
      fps: fixed(result.fps),
      p95: fixed(interval.p95),
      p99: fixed(interval.p99),
      late: interval.over33,
      cold: fixed(cold),
      worst: fixed(result.stalls[0].interval),
      cpu95: fixed(cpu.p95),
      mainGpu95: fixed(mainGpu.p95),
      draws: fixed(draws.mean),
      meanBytes: Math.round(bufferBytes.mean),
      maxBytes: bufferBytes.max,
      links,
      shifts: shifts.map(fixed).join('/'),
      rainInOut: weather.map(fixed).join('/'),
    })
  }
}
console.table(table)
