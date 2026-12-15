// Compare complete bridge replays, including the tunnel and the following bend.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { stats } from './trace-report.mjs'

const folders = process.argv.slice(2)
assert.equal(folders.length, 2, 'Pass the before and after benchmark directories')
const runs = folders.map((folder) =>
  JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8')),
)
for (const key of ['browser', 'seconds', 'warmup', 'replay']) {
  assert.deepEqual(runs[0][key], runs[1][key], key)
}
const { seconds, warmup, browser } = runs[0]
const report = {
  seconds,
  warmup,
  browser,
  changedSources: Object.keys(runs[1].sources).filter(
    (name) => runs[0].sources[name] !== runs[1].sources[name],
  ),
}
for (const route of ['coast-fixed-bridge', 'spiti-fixed-bridge']) {
  const traces = folders.map((folder) => {
    const data = readFileSync(join(folder, route + '.json.gz'))
    return JSON.parse(gunzipSync(data))
  })
  const [before, after] = traces
  for (const key of ['renderer', 'settings', 'viewport']) {
    assert.deepEqual(before.info[key], after.info[key], key)
  }
  const count = Math.min(...traces.map((trace) => trace.checkpoints.length))
  assert.ok(count >= seconds - 1, 'Incomplete simulation')
  assert.deepEqual(before.checkpoints.slice(0, count), after.checkpoints.slice(0, count))
  const measure = ({ frames, errors, info }) => {
    assert.deepEqual(errors, [])
    assert.equal(info.end.collisions, 0)
    assert.ok(frames.every((f) => f.submitted && f.width === 1920 && f.height === 1080))
    assert.ok(frames[0].s < 1152 && frames.at(-1).s > 2250, 'Incomplete route')
    const start = frames[0].now + warmup * 1000
    const rows = frames.filter((f) => f.now - f.interval >= start)
    const captures = rows.filter((f) => f.lakeDraws > 0)
    const distribution = (list, key) => stats(list.map((f) => f[key]).filter(Number.isFinite))
    const intervals = distribution(rows, 'interval')
    const lakeGpu = distribution(captures, 'lakeGpu')
    assert.ok(captures.length && lakeGpu?.n >= captures.length * 0.95, 'Missing GPU timers')
    return {
      fps: 1000 / intervals.mean,
      intervals,
      endStation: frames.at(-1).s,
      rebases: new Set(frames.map((f) => f.origin)).size - 1,
      cpu: distribution(rows, 'cpu'),
      mainGpu: distribution(rows, 'mainGpu'),
      lakeGpu,
      captureFrameTriangles: distribution(captures, 'triangles'),
      longFrames: rows
        .filter((f) => f.interval > 33.4)
        .map((f) => [Math.round(f.s), +f.interval.toFixed(2)]),
    }
  }
  report[route] = {
    renderer: before.info.renderer,
    matchingCheckpoints: count,
    before: measure(before),
    after: measure(after),
  }
}
console.log(JSON.stringify(report, null, 2))
