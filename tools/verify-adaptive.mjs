import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { inspectScale } from './adaptive-report.mjs'

const root = 'docs/benchmarks/m1-05/'
const read = (path) => JSON.parse(readFileSync(root + path, 'utf8'))
const tape = read('../m0-01/alpine-input.json')
const caps = [30, 45, 60, 75, 90, 105, 120]
const final = read('final/manifest.json')
const checks = read('checks/production-check.json')
assert.deepEqual(checks.errors, [])
assert(checks.tested.some(item => item.startsWith('Adaptive scale floor')))
const tests = read('checks/unit-results.json')
assert.equal(tests.numFailedTests, 0)
assert.equal(tests.numPassedTests, 71)
const table = []
const paths = {}
let reference
for (const set of ['before', 'trial', 'final']) {
  const manifest = read(set + '/manifest.json')
  assert.equal(manifest.seconds, 18)
  assert.equal(manifest.warmup, 5)
  assert.deepEqual(manifest.replay, tape)
  for (const k of ['browser', 'assets', 'dependencies']) assert.deepEqual(manifest[k], final[k])
  if (set === 'before')
    assert.deepEqual(manifest.build, read('../m1-04/final/curved/manifest.json').build)
  else assert.deepEqual(manifest.build, final.build)
  if (set === 'final')
    assert.deepEqual(
      manifest.variants.slice().sort(),
      caps.flatMap((i) => ['alpine-fixed-' + i, 'alpine-adaptive-' + i]).sort(),
    )
  for (const name of manifest.variants) {
    const raw = JSON.parse(gunzipSync(readFileSync(root + set + '/' + name + '.json.gz')))
    assert.deepEqual(raw.errors, [])
    const summary = inspectScale(raw, name, tape, manifest.warmup, set === 'before')
    assert.equal(raw.info.settings.quality, 2)
    assert.equal(raw.info.settings.scale, 1)
    if (set !== 'before') assert.equal(raw.info.settings.minScale, 75)
    assert(raw.checkpoints.length >= 18)
    reference ??= raw.checkpoints.slice(0, 18)
    assert.deepEqual(raw.checkpoints.slice(0, 18), reference, 'Physics changed during ' + name)
    assert(summary.fps <= summary.cap + 0.25)
    const changes = raw.frames
      .filter((f, i, frames) => i === 0 || f.scale !== frames[i - 1].scale)
      .map((f) => ({
        ms: Math.round(f.now - raw.frames[0].now),
        scale: f.scale,
        reason: f.adaptation?.reason,
      }))
    if (summary.mode === 'adaptive') paths[set + '-' + summary.cap] = changes
    table.push({ set, ...summary })
  }
}
const rows = table.filter((t) => t.set === 'final')
const lookup = (cap, mode = 'adaptive') => rows.find((t) => t.cap === cap && t.mode === mode)
assert(lookup(60).sharp >= 95)
assert(lookup(120).min >= 0.75)
assert(rows.some((t) => t.changes > 0) && rows.some((t) => t.recovery > 0))
const fixed = (n) => Number(n.toFixed(2))
console.table(
  table.map((s) => ({
    set: s.set,
    cap: s.cap,
    mode: s.mode,
    fps: fixed(s.fps),
    p95: fixed(s.p95),
    p99: fixed(s.p99),
    peak: fixed(s.peak),
    min: fixed(s.min),
    above80: fixed(s.sharp),
    changes: s.changes,
  })),
)
function plot() {
  const m = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1260" height="974" viewBox="0 0 1260 974" role="img" aria-labelledby="title desc">',
    '<title id="title">AETHER adaptive resolution by frame limit</title>',
    '<desc id="desc">Paired rides at seven FPS limits. Fixed mode renders at 1080p. Adaptive mode trades internal resolution for speed. The lower panels show every resize on the 60, 90 and 120 FPS rides before and after tuning.</desc>',
    '<rect width="1260" height="974" fill="#0d151e"/><g font-family="Segoe UI,Arial,sans-serif" font-variant-numeric="tabular-nums">',
  ]
  const mint = '#61dfd1',
    white = '#eef4f9',
    gray = '#a0b3c5',
    line = '#314352',
    gold = '#ffd191'
  const label = (x, y, t, size = 15, fill = gray, weight = 400, anchor = 'start') =>
    m.push(
      `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}">${t}</text>`,
    )
  const path = (d, color = line, width = 1, dash = '') =>
    m.push(
      `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none" ${dash ? 'stroke-dasharray="' + dash + '"' : ''}/>`,
    )
  label(45, 44, 'AETHER    /    M1.5     +     ALPINE PASS', 15, mint, 600)
  label(1215, 44, 'HIGH     /     1920 × 1080     /     EDGE', 15, gray, 600, 'end')
  label(44, 95, 'Frame rate and resolution across seven limits', 36, white, 600)
  label(45, 131, 'Mean FPS after a 5 s warm-up. Each pair repeats the same recorded controls.', 17)
  path('M895 126h32', gray, 7)
  label(938, 131, 'Fixed', 16, white)
  path('M1046 126h32', mint, 7)
  label(1090, 131, 'Adaptive', 16, white)
  label(45, 184, 'LIMIT', 14, gray, 600)
  for (const i of [0, 30, 60, 90, 120]) {
    label(177 + i * 5, 184, i, 14, gray, 400, 'middle')
    path('M' + (177 + i * 5) + ' 197v300')
  }
  label(905, 184, 'FIXED', 14, gray, 600, 'end')
  label(1052, 184, 'ADAPTIVE', 14, gray, 600, 'end')
  label(1215, 184, 'MIN SCALE', 14, gray, 600, 'end')
  for (const [j, cap] of caps.entries()) {
    const y = 215 + j * 44
    const a = lookup(cap),
      f = lookup(cap, 'fixed')
    label(45, y + 6, cap + ' FPS', 17, white, 600)
    path('M177 ' + (y - 5) + 'h' + fixed(5 * f.fps), gray, 7)
    path('M177 ' + (y + 6) + 'h' + fixed(5 * a.fps), mint, 7)
    label(905, y + 6, f.fps.toFixed(1), 17, white, 500, 'end')
    label(1052, y + 6, a.fps.toFixed(1), 17, mint, 600, 'end')
    label(1215, y + 6, Math.round(a.min * 100) + '%', 17, white, 500, 'end')
  }
  path('M45 530H1215')
  label(45, 576, 'Scale changes during each ride', 26, white, 600)
  label(46, 610, 'Percentage of 1080p width and height. The dashed line marks the 75% floor.', 16)
  path('M870 572h32', gold, 3)
  label(915, 577, 'Previous', 16, white)
  path('M1046 572h32', mint, 3)
  label(1090, 577, 'Updated', 16, white)
  for (const [j, cap] of [60, 90, 120].entries()) {
    const y = 656 + j * 99
    label(45, y + 34, cap + ' FPS', 17, white, 600)
    label(185, y + 5, '100%', 14, gray, 400, 'end')
    label(185, y + 43, '75%', 14, gray, 400, 'end')
    path('M207 ' + (y + 37.5) + 'H1197', line, 1.5, '5 4')
    for (let i = 0; i <= 18; i += 3) {
      path('M' + (207 + i * 55) + ' ' + (y - 5) + 'v74')
      if (j === 2) label(207 + i * 55, 952, i + ' s', 14, gray, 400, 'middle')
    }
    for (const set of ['before', 'final']) {
      const pts = paths[set + '-' + cap]
      const d =
        pts
          .map(
            (p, i) =>
              (i ? 'H' + fixed(207 + p.ms * 0.055) + 'V' : 'M207 ') +
              fixed(y + (1 - p.scale) * 150),
          )
          .join('') + 'H1197'
      path(d, set === 'final' ? mint : gold, 3)
    }
  }
  return m.join('\n') + '\n</g></svg>\n'
}
for (const [name, text] of [
  ['scale.svg', plot()],
  ['results.json', JSON.stringify({ table, paths }, null, 2) + '\n'],
]) {
  const file = root + name
  if (process.argv.includes('--write')) writeFileSync(file, text)
  else assert(readFileSync(file, 'utf8').replaceAll('\r', '') === text, 'Regenerate ' + name)
}
