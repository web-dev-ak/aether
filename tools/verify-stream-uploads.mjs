import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { stats } from './trace-report.mjs'

const root = 'docs/benchmarks/m6-stream'
const [before = join(root, 'before'), after = join(root, 'after')] = process.argv.slice(2)

function measure(folder, mode) {
  const file = join(folder, 'atlasCockpit-' + mode + '.json.gz')
  const { frames, info, errors, controls, checkpoints } = JSON.parse(gunzipSync(readFileSync(file)))
  assert.deepEqual(errors, [], file)
  assert.equal(info.end.collisions, 0, file)
  assert.deepEqual(info.viewport, [1920, 1080], file)
  assert.ok(
    frames.every((r) => r.submitted && !r.rebuilding),
    'Incomplete ride in ' + file,
  )
  assert.ok(frames[0].origin === 0 && frames.at(-1).s > 450, file)
  const crossing = frames.find((r) => r.origin === 256)
  assert.ok(crossing && Math.abs(crossing.s - 256) < 5, 'Missing first crossing in ' + file)
  const grass = (r) =>
    Object.entries(r.uploads ?? {}).reduce(
      (sum, [key, n]) => sum + (key.startsWith('grass:') ? n : 0),
      0,
    )
  const nextGrass = frames.find((r) => r.uploads?.['grass:2'] > 0)
  assert.ok(nextGrass, 'No grass recorded on section 2 in ' + file)
  const steady = frames.filter((r) => r.interval > 0 && r.now - r.interval - frames[0].now >= 5000)
  const timing = stats(steady.map((r) => r.interval))
  const summary = {
    crossing: crossing.bufferBytes,
    empty: frames.reduce((n, r) => n + (r.emptyRangeBytes ?? 0), 0),
    peakGrass: Math.max(...frames.map(grass)),
    peakTotal: Math.max(...frames.map((r) => r.bufferBytes)),
    section2Metres: Math.round(nextGrass.s),
    fps: +(1000 / timing.mean).toFixed(1),
    p95: +timing.p95.toFixed(1),
    p99: +timing.p99.toFixed(1),
    maxGap: +timing.max.toFixed(1),
    over33: timing.over33,
    meanDraws: Math.round(stats(steady.map((r) => r.draws)).mean),
  }
  return { summary, controls, settings: info.settings, checkpoints, frames }
}

const rows = {}
for (const mode of ['fixed', 'adaptive']) {
  const a = measure(before, mode)
  const b = measure(after, mode)
  assert.deepEqual(b.settings, a.settings)
  assert.deepEqual(b.controls, a.controls)
  const count = Math.min(a.checkpoints.length, b.checkpoints.length)
  assert.ok(count >= 23 && a.checkpoints[count - 1].s > 425)
  assert.deepEqual(b.checkpoints.slice(0, count), a.checkpoints.slice(0, count))
  const { summary: old } = a
  const { summary: current } = b
  assert.ok(old.empty > 4000000, 'Baseline did not reproduce the empty upload')
  assert.equal(current.empty, 0, 'Uploaded geometry with no triangles in range')
  assert.ok(current.section2Metres > 400, 'Uploaded distant grass too early')
  assert.ok(current.crossing < old.crossing / 10, 'Origin change upload regressed')
  assert.ok(current.peakGrass < old.peakGrass / 5, 'Grass spike moved elsewhere')
  assert.ok(current.peakTotal < old.peakTotal / 3, 'Large buffer spike during the ride')
  rows[mode + ' before'] = old
  rows[mode + ' after'] = current
}
console.table(rows)

const extended = process.argv[4] ?? (process.argv.length === 2 ? join(root, 'extended') : null)
if (extended) {
  const { frames, summary } = measure(extended, 'adaptive')
  const crossings = frames.filter((r, i) => i && r.origin !== frames[i - 1].origin)
  assert.ok(crossings.length >= 5, 'Incomplete extended ride')
  assert.equal(summary.empty, 0)
  assert.ok(summary.peakTotal < rows['adaptive before'].peakTotal / 3)
  for (const r of crossings) assert.ok(r.bufferBytes < 500000, 'Upload spike at ' + r.origin)
  console.log('Extended ride passed', crossings.length, 'crossings, peak bytes', summary.peakTotal)
}
