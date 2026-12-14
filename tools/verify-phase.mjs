// Read-only verification. Accept 5 run directories for a fresh comparison.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { summarize } from './trace-report.mjs'
const read = (path, file) => readFileSync(join(path, file))
const load = (path, file) => JSON.parse(read(path, file))
const defaults = ['baseline', 'isolation', 'record', 'replay', 'paced'].map(
  (dir) => 'docs/benchmarks/m0-01/' + dir,
)
const folders = process.argv.length === 2 ? defaults : process.argv.slice(2)
assert.equal(folders.length, 5)
const rides = folders.map((path, index) => {
  const { variants, warmup, seconds } = load(path, 'manifest.json')
  return Object.fromEntries(
    variants.map((variant) => {
      const raw = JSON.parse(gunzipSync(read(path, variant + '.json.gz')))
      const summary = summarize(raw, warmup)
      assert.deepEqual(raw.errors, [])
      assert.equal(summary.mode, 'worklet')
      assert.equal(summary.audioState, 'running')
      assert.equal(summary.collisions, 0)
      assert.equal(summary.missing, 0)
      assert.ok(summary.elapsed >= seconds * 1000)
      if (variant.includes('-fixed')) assert.deepEqual(summary.resolutions, ['1920x1080'])
      const frames = raw.frames
      const rows = frames.filter(
        (f) => f.interval > 0 && f.now - f.interval - frames[0].now >= warmup * 1000,
      )
      const short = rows.filter((f) => f.interval < 10)
      const late = short.filter((f) => frames[frames.indexOf(f) - 1].interval > 22)
      const { metrics: m } = summary
      const fmt = (n) => (n == null ? '–' : n.toFixed(2))
      console.log(
        defaults[index].split('/').pop(),
        variant,
        ...[
          summary.fps,
          m.interval.p95,
          m.interval.p99,
          m.cpu.p95,
          m.mainGpu?.p95,
          m.lakeGpu?.p95,
          m.mirrorsGpu?.p95,
          summary.stalls[0].interval,
        ].map(fmt),
        'short',
        short.length,
        'of',
        rows.length,
        'after late',
        late.length,
        'over 33.4',
        m.interval.over33,
        'clamped',
        fmt(summary.clampedMs),
      )
      return [variant, { raw, summary, short }]
    }),
  )
})
const [before, , record, playback, after] = rides
const original = record['alpine-fixed'].raw
for (const { raw } of Object.values(playback)) {
  assert.deepEqual(raw.controls, original.controls)
  const common = Math.min(raw.checkpoints.length, original.checkpoints.length)
  assert.ok(common >= 24)
  assert.deepEqual(raw.checkpoints.slice(0, common), original.checkpoints.slice(0, common))
  assert.deepEqual(
    raw.events.map((e) => [e.tick, e.gear]),
    original.events.map((e) => [e.tick, e.gear]),
  )
  console.log('Replay matches', common, 'checkpoints and', raw.events.length, 'shifts')
}
for (const [key, { raw, short }] of Object.entries(after)) {
  const base = before[key].raw
  assert.deepEqual(raw.controls, base.controls)
  const common = Math.min(base.checkpoints.length, raw.checkpoints.length)
  assert.ok(common >= 20)
  assert.deepEqual(raw.checkpoints.slice(0, common), base.checkpoints.slice(0, common))
  assert.ok(!short.some((row) => row.interval < 8 - 1e-6))
}
