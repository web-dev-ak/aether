import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { checkRide, markers, peak, phase } from './crossing-report.mjs'

const base = 'docs/benchmarks/m1-04/'
const read = (file) => JSON.parse(readFileSync(base + file, 'utf8'))
function verify(label) {
  const dir = label + '/'
  const manifest = read(dir + 'manifest.json')
  const trace = JSON.parse(gunzipSync(readFileSync(base + dir + 'ride.json.gz')))
  assert.deepEqual(read(dir + 'errors.json'), [])
  assert.equal(manifest.straight, label.endsWith('straight'))
  assert.equal(manifest.count, 20)
  const result = checkRide(trace, manifest.straight, label === 'original')
  if (label.startsWith('final/')) assert.deepEqual(read(dir + 'summary.json'), result.stats)
  return { ...result, manifest }
}
const original = verify('original')
const first = verify('curved')
const control = verify('straight')
const curved = verify('final/curved')
const straight = verify('final/straight')
assert.deepEqual(first.manifest.build, control.manifest.build)
assert.deepEqual(curved.manifest.build, straight.manifest.build)
assert.deepEqual(original.manifest.settings, curved.manifest.settings)
const table = []
for (const [label, run] of Object.entries({ original, first, control, curved, straight })) {
  for (const key of ['assets', 'dependencies', 'browser'])
    assert.deepEqual(original.manifest[key], run.manifest[key])
  const { frames, residuals, canopy, simultaneous, total, adjacent } = run.stats
  table.push({
    label,
    frames,
    maxPx: Math.max(...Object.values(residuals)),
    canopy,
    simultaneous,
    ...total,
    crossingWindowMs: adjacent.worst,
  })
}
console.table(table)
for (const file of ['checks/stability-v2.5-high.json', 'final/stability-v2.5-high.json']) {
  const { result, errors } = read(file)
  assert.deepEqual(errors, [])
  assert(result.minHeight > 1.2 && result.spreadPx < 2 && result.s > 256 && result.samples > 10)
}
const suite = read('unit-results.json')
assert.equal(suite.numPassedTests, 61)
assert.equal(suite.numFailedTests, 0)
const production = read('checks/production-check.json')
assert.deepEqual(production.errors, [])
assert(production.tested.length >= 4)
for (const label of ['before', 'control', 'no-blur', 'after', 'repeat']) {
  const { results, errors, build } = read('edit-' + label + '/streaming.json')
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
  if (label === 'after' || label === 'repeat') {
    assert.equal(build, curved.manifest.build['index.html'])
    assert(results[0].maxDrawGapMs < 50)
  }
  for (const r of results) {
    assert(r.auto && r.newWidth === r.target)
    assert.equal(r.mixed + r.hiddenTicks + r.hiddenDistance + r.collisions, 0)
    if (r.relocate) assert(r.heldDistance === 0 && r.skipped > 0 && r.resumeDistance > 0)
    else assert(r.skipped === 0 && r.heldDistance > 0 && r.activated > r.heldFrames)
    if (label !== 'before') {
      assert.equal(r.frames.length, r.drawn)
      assert.equal(
        peak(r.frames, (f) => f.gap ?? 0),
        r.maxDrawGapMs,
      )
    }
  }
  console.log('First terrain edit', label, results[0].maxDrawGapMs.toFixed(1), 'ms')
}

function plot() {
  const { rows, crossings } = curved
  const cyan = '#61dfd1',
    gold = '#ffd191',
    white = '#eef4f9',
    muted = '#a0b3c5'
  const markup = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1320 1200" width="1320" height="1200" role="img" aria-labelledby="title desc">
<title id="title">AETHER camera and shadow continuity</title>
<desc id="desc">The projected front axle, rear axle, tank and horizon match an unshifted control at all twenty changes of origin. The old forest shadow grid moved by nearly half a texel. The new grid stays fixed. Timing spikes remain during startup and towards the end of the ride.</desc>
<rect width="1320" height="1200" fill="#0d151e"/>
<g font-family="Segoe UI, Arial, sans-serif" font-variant-numeric="tabular-nums">`,
  ]
  const n = (v) => Number(v.toFixed(2))
  const label = (x, y, str, size = 15, color = muted, weight = 400, anchor = 'start') =>
    markup.push(
      `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${color}">${str}</text>`,
    )
  const line = (x, y, x2, y2, color = '#304253', w = 1) =>
    markup.push(`<path d="M${x} ${y} L${x2} ${y2}" stroke="${color}" stroke-width="${w}"/>`)
  const dot = (x, y, c = gold) =>
    markup.push(
      `<circle cx="${n(x)}" cy="${n(y)}" r="4.1" stroke="${c}" stroke-width="2" fill="#0d151e"/>`,
    )
  const X = (r) => 204 + (1040 * r.s) / 5120
  label(46, 46, 'AETHER    /    M1.4     +     RIDE TELEMETRY', 15, cyan, 600)
  label(1272, 46, 'ALPINE     /     HIGH     /     1920 × 1080', 15, muted, 600, 'end')
  label(44, 99, 'One ride across 20 world shifts', 38, white, 600)
  label(
    46,
    134,
    `${rows.length.toLocaleString('en-US')} frames   ·   Vertical position in pixels from the top of the screen   ·   Each row has its own scale`,
    17,
  )
  line(46, 176, 86, 176, cyan, 3)
  label(98, 181, 'Continuous world coordinates', 16, white)
  dot(390, 176)
  label(404, 181, 'Live projection at each shift', 16, white)
  label(1272, 181, 'Maximum 2D difference below 0.001 px', 16, cyan, 600, 'end')
  for (let i = 0; i <= 20; i++) {
    const x = 204 + i * 52
    line(x, 211, x, 651)
    if (i % 4 === 0) label(x, 681, (i * 256).toString(), 14, muted, 400, 'middle')
  }
  label(46, 681, 'Road station (m)', 15, white, 600)
  markers.forEach((marker, i) => {
    const y = 214 + i * 112
    const min = Math.floor(Math.min(...rows.map((r) => r[marker][1])) / 5) * 5
    const max = Math.ceil(peak(rows, (r) => r[marker][1]) / 5) * 5
    const Y = (value) => y + 7 + (82 * (value - min)) / (max - min)
    label(46, y + 42, ['Front axle', 'Rear axle', 'Tank', 'Horizon'][i], 19, white, 600)
    label(46, y + 67, `${min}–${max} px`)
    line(204, y + 48, 1244, y + 48, '#20313f')
    const path = rows
      .filter((r, j) => j % 6 === 0 || j === rows.length - 1)
      .map((r) => n(X(r)) + ',' + n(Y(r[marker][1])))
      .join(' ')
    markup.push(
      `<polyline points="${path}" fill="none" stroke="${cyan}" stroke-width="2.25" stroke-linejoin="round"/>`,
    )
    for (const r of crossings) dot(X(r), Y(r[marker][3]))
  })
  line(46, 704, 1274, 704)
  label(46, 746, 'Forest shadow alignment', 24, white, 600)
  label(46, 776, 'Largest absolute grid offset at each crossing, in shadow texels', 16)
  line(956, 742, 981, 742, gold, 6)
  label(994, 748, 'Before', 16, white)
  dot(1116, 742, cyan)
  label(1130, 748, 'Updated', 16, white)
  label(46, 820, '0.50 texel', 15)
  label(46, 901, 'Aligned', 15, cyan, 600)
  line(204, 815, 1244, 815)
  line(204, 895, 1244, 895, cyan)
  original.crossings.forEach((r, i) => {
    const x = 256 + i * 52
    line(x, 895, x, n(895 - 160 * phase(r.canopyPhase)), gold, 14)
    dot(x, 895 - 160 * phase(crossings[i].canopyPhase), cyan)
    label(x, 929, i + 1, 14, muted, 400, 'middle')
  })
  label(46, 929, 'Crossing', 15, white, 600)
  line(46, 951, 1274, 951)
  label(46, 988, 'Frame pacing', 24, white, 600)
  label(46, 1016, 'Longest interval per 5 m of road station', 16)
  dot(905, 984, gold)
  label(920, 990, curved.stats.total.over33 + ' frames above 33.4 ms', 16, white)
  const bins = new Map()
  const Y = (ms) => 1142 - 1.5 * ms
  for (const r of rows) {
    const b = Math.floor(r.s / 5)
    if (r.interval > (bins.get(b) ?? 0)) bins.set(b, r.interval)
  }
  for (const ms of [60, 33.4, 0]) {
    label(46, Y(ms) + 5, ms + ' ms', 15, ms === 33.4 ? gold : muted)
    line(204, Y(ms), 1244, Y(ms))
  }
  for (const [b, ms] of bins) {
    const x = n(204 + (b * 5 * 1040) / 5120)
    line(x, Y(0), x, n(Y(ms)), ms > 33.4 ? gold : '#398580', 1.2)
  }
  for (const r of rows) if (r.interval > 33.4) dot(X(r), Y(r.interval))
  label(46, 1175, 'Road station (m)', 15, white, 600)
  for (let i = 0; i <= 20; i += 4) label(204 + i * 52, 1175, i * 256, 14, muted, 400, 'middle')
  return markup.join('\n') + '\n</g></svg>\n'
}
const chart = base + 'motion.svg'
if (process.argv.includes('--write')) writeFileSync(chart, plot())
else assert(readFileSync(chart, 'utf8').replaceAll('\r', '') === plot(), 'M1.4 chart is stale')
