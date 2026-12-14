import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'
export function checkMotion(
  { rows, events, settings, collisions, skipped, audio },
  camera,
  active,
) {
  assert.equal(settings.camera, camera)
  assert.equal(settings.bike, 0)
  assert.equal(settings.reducedMotion, !active)
  assert.equal(settings.blur, active ? 0.37 : 0)
  assert.equal(settings.speedFov, active ? 10 : 0)
  assert.equal(collisions + skipped, 0)
  assert.equal(audio, 'worklet')
  assert.equal(events.length, 1)
  const index = events[0]
  assert(rows[index - 1].s < 256 && rows[index].s >= 256)
  assert(rows.length > 300 && rows.at(-1).s >= 268)
  const markers = ['contact', 'screen', 'horizon', 'tank', 'front', 'rear']
  const projected = {},
    inFrame = {}
  let error = 0
  for (const key of markers) {
    const samples = rows.filter((r) => r[key] !== null)
    projected[key] = samples.length
    inFrame[key] = samples.filter((r) => {
      const [x, y] = r[key]
      return x >= 0 && x <= 1920 && y >= 0 && y <= 1080
    }).length
    if (!(camera === 2 && key === 'rear')) assert(samples.length > 0, key)
    for (const row of samples) {
      const [x, y, u, v] = row[key]
      error = Math.max(error, Math.hypot(x - u, y - v))
    }
  }
  assert(error < 0.001, 'Maximum projection error ' + error)
  if (camera === 1 || camera === 4) assert.equal(inFrame.contact, rows.length)
  if (camera === 2) assert.equal(inFrame.screen, rows.length)
  if (camera === 4) assert(rows[index].altitude > 5)
  for (const r of rows) {
    assert.equal(r.width, 1920)
    assert.equal(r.height, 1080)
    assert.equal(r.origin, Math.floor(r.s / 256) * 256)
    assert(r.eye < 1e-7 && r.aim < 1e-7 && r.root < 1e-7)
    if (!active) assert.equal(r.shutter, 0)
  }
  const enabled = rows.filter((r) => r.shutter > 0).length
  if (active) assert(enabled > rows.length * 0.5)
  return {
    frames: rows.length,
    error,
    projected,
    inFrame,
    enabled,
    station: rows[index].s,
    height: rows[index].altitude,
    worst: Math.max(...rows.map((r) => r.interval)),
    crossing: rows.slice(index - 1, index + 2).map((r) => r.interval),
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2] || 'docs/benchmarks/m1-06/motion'
  const read = (name) => readFileSync(base + '/' + name)
  const report = JSON.parse(read('summary.json'))
  assert.deepEqual(JSON.parse(read('errors.json')), [])
  for (const [camera, scene] of [
    [1, 'R2'],
    [2, 'R3'],
    [4, 'R8'],
  ])
    for (const active of [true, false]) {
      const label = scene + (active ? '-motion' : '-off')
      const trace = JSON.parse(gunzipSync(read(label + '.json.gz')))
      assert.deepEqual(checkMotion(trace, camera, active), report[label])
      assert(read(label + '.jpg').length > 10000)
    }
  console.log('Verified six 1080p passes across the first origin change.')
}
