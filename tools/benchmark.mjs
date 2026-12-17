import { startOnRoad } from './start-on-road.mjs'
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import { gzipSync } from 'node:zlib'
import { writeFileSync, readFileSync } from 'node:fs'
import { newRun, identify, inventory, saveJSON } from './run-output.mjs'
import { installTrace } from './trace-page.mjs'
import { summarize } from './trace-report.mjs'
import { inspectScale } from './adaptive-report.mjs'
const caps = process.argv.includes('--caps')
const seconds = caps ? 18 : Number(process.env.SECONDS_PER_RUN || 24)
const warmup = Number(process.env.WARMUP || 5)
if (!(seconds > warmup + 1 && warmup >= 0 && seconds <= 300)) throw Error('Invalid timing window')
const folder = newRun('benchmark')
const control = process.argv.includes('--control')
const outDir = control ? '.source/m1-03-control' : '.source/bench-build'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await launchChromium()
const base = server.resolvedUrls.local[0]
const recording = !caps && process.env.RECORD_INPUT === '1'
const replay = caps
  ? JSON.parse(readFileSync('docs/benchmarks/m0-01/alpine-input.json', 'utf8'))
  : recording
    ? null
    : process.env.TAPE
      ? JSON.parse(readFileSync(process.env.TAPE, 'utf8'))
      : [{ tick: 0, auto: true, gas: 0, turn: 0, rear: 0, brake: 0, weather: 0 }]
if (
  replay &&
  (!Array.isArray(replay) ||
    replay[0]?.tick !== 0 ||
    replay.some(
      (e, i) =>
        !Number.isInteger(e.tick) ||
        (i > 0 && e.tick <= replay[i - 1].tick) ||
        typeof e.auto !== 'boolean' ||
        ![e.turn, e.gas, e.brake, e.rear, e.weather].every(Number.isFinite),
    ))
)
  throw Error('Expected ordered input events beginning at tick zero')
const variants = process.argv.slice(2).filter((arg) => arg !== '--control' && arg !== '--caps')
if (caps && !variants.length)
  for (const limit of [60, 120, 30, 45, 75, 90, 105])
    variants.push('alpine-fixed-' + limit, 'alpine-adaptive-' + limit)
if (!variants.length)
  variants.push('alpine-fixed', 'fjord-adaptive', 'fjord-fixed', 'alpine-adaptive')
const results = {}
let reference
try {
  saveJSON(folder + 'manifest.json', {
    ...identify(),
    ...(control && { sources: inventory('.source/m1-03-control-src'), trackedDiff: null }),
    browser: browser.version(),
    ...(process.env.PW_SOFTWARE_WEBGL === '1' && { softwareWebGL: true }),
    seconds,
    warmup,
    variants,
    build: inventory(outDir),
    replay,
  })
  for (const variant of variants) {
    const limit = caps ? Number(variant.split('-')[2]) : 60
    const valid = caps
      ? /^alpine-(fixed|adaptive)-(30|45|60|75|90|105|120)$/
      : /^(alpine|fjord|journey|forest|canyon|coast|spiti|ghats|atlas|atlasCockpit)-(fixed|adaptive)(-(light|lake|mirrors|cloth|canopy|film|shadows|foliage|prefetch|visibility|rain|bridge))?$/
    if (!valid.test(variant) || results[variant]) throw Error(variant)
    const [route, quality, option] = variant.split('-')
    const omit = caps ? undefined : option
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    })
    const errors = []
    page.on('pageerror', (e) => {
      console.error(e.message)
      errors.push(e.message)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    try {
      await page.addInitScript(
        ({ dynamic, limit, route }) =>
          localStorage.setItem(
            'aether-1',
            JSON.stringify({
              quality: 2,
              biome:
                { journey: 10, forest: 13, canyon: 7, coast: 4, spiti: 1, ghats: 2 }[route] ?? 0,
              shadow: 2,
              dynamic,
              scale: 1,
              limit,
              cruise: 132,
              ...(route.startsWith('atlas')
                ? { bike: 2, paint: 3, camera: route === 'atlas' ? 1 : 2, panniers: true }
                : {}),
            }),
          ),
        { dynamic: quality === 'adaptive', limit, route },
      )
      await page.goto(base + (route === 'fjord' ? '?ride=fjord' : ''))
      await page.locator('#loading').waitFor({ state: 'detached', timeout: 60000 })
      await page.waitForFunction(
        () => window.aether?.probe && window.aether.world.pending.size === 0,
        null,
        { timeout: 15000 },
      )
      const start = omit === 'rain' ? 1670 : omit === 'bridge' ? 930 : 0
      let tape = replay
      if (start) {
        if (recording || process.env.TAPE) throw Error('This scenario uses its own built-in tape')
        if (omit === 'rain') tape = [replay[0], { ...replay[0], tick: 360, weather: 5 }]
        await page.evaluate((s) => {
          window.aether.ride.state.s = s
        }, start)
        await page.waitForFunction(
          (station) => {
            const { world } = window.aether
            return (
              world.last === Math.floor(station / 256) &&
              world.nearDetailReady() &&
              !world.pending.size
            )
          },
          start,
          { timeout: 30000 },
        )
      }
      await page.evaluate(installTrace, { seconds, detail: omit !== 'light', omit, tape, start })
      await startOnRoad(page, 'keyboard')
      if (recording) await recordRide(page)
      await page.waitForFunction(() => window.traceReady, null, { timeout: seconds * 1000 + 30000 })
      await page.waitForTimeout(200)
      const raw = await page.evaluate(() => window.collectTrace())
      saveJSON(folder + variant + '-input.json', raw.controls)
      const result = summarize(raw, warmup)
      if (
        omit === 'rain' &&
        seconds >= 24 &&
        (!raw.frames.some((f) => f.raining) ||
          !raw.frames.some((f) => f.s > 1864 && f.s < 2008 && !f.raining) ||
          !raw.frames.some((f) => f.s >= 2008 && f.raining))
      )
        errors.push('Incomplete rain/tunnel ride')
      if (omit === 'bridge') {
        const deck = raw.frames.filter((f) => f.s >= 1152 && f.s < 1312)
        result.crossing = { start, end: raw.frames.at(-1).s, deckSamples: deck.length }
        if (!deck.length || result.crossing.end < 1312) errors.push('Incomplete bridge ride')
      }
      results[variant] = result
      if (raw.info.end.mode !== 'worklet' || raw.info.end.audioState !== 'running')
        errors.push('No live worklet')
      if (
        quality === 'fixed' &&
        (result.resolutions.length !== 1 || result.resolutions[0] !== '1920x1080')
      )
        errors.push('Invalid fixed resolution')
      raw.errors = errors
      result.errors = errors
      writeFileSync(folder + variant + '.json.gz', gzipSync(JSON.stringify(raw)), { flag: 'wx' })
      if (caps) {
        result.scaling = inspectScale(raw, variant, tape, warmup)
        const state = JSON.stringify(raw.checkpoints.slice(0, 18))
        reference ??= state
        if (state !== reference) throw Error('Physics changed between frame caps')
      }
      saveJSON(folder + variant + '.json', result)
      await page.screenshot({ path: folder + variant + '.jpg', quality: 89 })
      console.log(
        variant,
        raw.info.renderer,
        'GPU timers',
        raw.info.gpuTimer,
        result.fps.toFixed(1),
        'fps p95',
        result.metrics.interval.p95.toFixed(2),
        'p99',
        result.metrics.interval.p99.toFixed(2),
        'ms',
        result.resolutions,
        errors,
      )
      if (errors.length) process.exitCode = 1
    } catch (error) {
      saveJSON(folder + variant + '-failure.json', { errors, message: error.message })
      throw error
    } finally {
      await page.close()
    }
  }
} finally {
  saveJSON(folder + 'report.json', results)
  await browser.close()
  await server.close()
}

// Drive through the open Alpine turnout using the real keyboard bindings.
// The resulting tick-indexed tape can be replayed without Playwright input latency.
async function recordRide(page) {
  const key = page.keyboard
  const until = (fn) => page.waitForFunction(fn, null, { timeout: 18000 })
  await key.down('w')
  await key.down('a')
  await until(() => window.aether.ride.state.d < -8)
  await key.up('a')
  await key.up('w')
  await key.down('d')
  await until(() => window.aether.ride.state.heading > 0.52)
  await key.up('d')
  await key.down('w')
  await until(() => window.aether.ride.state.d > -3.5)
  await key.up('w')
  await key.press('f')
  await until(() => window.aether.ride.state.s > 130)
  await key.down('s')
  await until(() => window.aether.ride.state.v < 8)
  await key.up('s')
  await key.press('f')
}
