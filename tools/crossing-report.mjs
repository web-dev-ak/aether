import assert from 'node:assert/strict'
export const markers = ['front', 'rear', 'tank', 'horizon']
const error = ([x, y, a, b]) => Math.hypot(x - a, y - b)
export const phase = ([u, v]) => Math.max(Math.abs(u), Math.abs(v))
export const peak = (rows, fn) => Math.max(...rows.map(fn))
const rounded = (n) => Number(n.toPrecision(5))
function timings(rows) {
  const gaps = rows
    .map((row) => row.interval)
    .filter(Boolean)
    .sort((a, b) => a - b)
  return {
    fps: rounded((1000 * gaps.length) / gaps.reduce((a, b) => a + b, 0)),
    p95: rounded(gaps[Math.ceil(gaps.length * 0.95) - 1]),
    p99: rounded(gaps[Math.ceil(gaps.length * 0.99) - 1]),
    worst: rounded(gaps.at(-1)),
    over33: gaps.filter((g) => g > 33.4).length,
  }
}

// Apply the same numerical checks to new rides and the archived comparison.
export function checkRide(trace, straight, baseline = false) {
  const { rows, events, skipped, collisions, audio, settings, tick } = trace
  assert.equal(skipped, 0)
  assert.equal(collisions, 0)
  assert.equal(audio, 'worklet')
  assert.equal(settings.bends, straight ? 0 : 1)
  assert.equal(settings.hills, straight ? 0 : 1)
  assert.equal(settings.dynamic, false)
  assert.equal(settings.quality, 2)
  assert.equal(settings.camera, 0)
  assert.equal(settings.limit, 60)
  assert.equal(settings.scale, 1)
  assert(rows.length > 6000 && rows[0].s < 2 && rows.at(-1).s > 5132 && tick > rows.length)
  const actual = []
  rows.forEach((r, i) => {
    const prev = rows[i - 1]
    assert.equal(r.width, 1920)
    assert.equal(r.height, 1080)
    assert.equal(r.origin, Math.floor(r.s / 256) * 256)
    if (r.origin !== (prev?.origin ?? 0)) actual.push(i)
    assert(Number.isFinite(r.audio) && r.engine === 0 && r.queue <= 1 && r.tiles > 0)
    if (i) {
      assert(r.s >= prev.s && r.t > prev.t && Math.abs(r.t - prev.t - r.interval) < 1e-6)
      assert(r.audio >= prev.audio && r.shift >= prev.shift)
    }
    if (straight && r.s > 1) assert(Math.abs(r.speed - 45) < 1e-6)
  })
  assert.deepEqual(events, actual)
  const crossings = events.map((i) => rows[i])
  assert.deepEqual(
    crossings.map((r) => r.origin),
    Array.from({ length: 20 }, (_, i) => 256 * (i + 1)),
  )
  assert(rows.at(-1).audio - rows[0].audio > 60)
  const simultaneous = crossings.filter((r) => r.canopy && r.lake).length
  const residuals = Object.fromEntries(
    markers.map((marker) => [marker, rounded(peak(rows, (r) => error(r[marker])))]),
  )
  for (const marker of markers) assert(peak(rows, (r) => error(r[marker])) < 0.5)
  for (const k of ['root', 'eye', 'aim', 'interpolation']) assert(peak(rows, (r) => r[k]) < 1e-7)
  const canopy = peak(rows, (r) => phase(r.canopyPhase)),
    sun = peak(rows, (r) => phase(r.sunPhase))
  assert(sun < 1e-6)
  if (baseline) assert(canopy > 0.4 && simultaneous === 20)
  else assert(canopy < 1e-6 && simultaneous <= 4)
  const neighborhood = events.flatMap((i) => rows.slice(i - 1, i + 2))
  const stats = {
    frames: rows.length,
    residuals,
    canopy: rounded(canopy),
    sun: rounded(sun),
    simultaneous,
    total: timings(rows),
    atCrossing: timings(crossings),
    adjacent: timings(neighborhood),
  }
  return { rows, crossings, stats }
}
