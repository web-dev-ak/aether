import { startOnRoad } from './start-on-road.mjs'
import { newRun } from './run-output.mjs'
const outputDir = newRun('soak')
import { launchChromium } from './browser-launch.mjs'
import { strict as assert } from 'node:assert'
import fs from 'node:fs'
const browser = await launchChromium()
const samples = [],
  errors = []
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const fjord = process.argv.includes('--fjord')
const seconds = Number(process.argv[2] || 90)
try {
  await page.goto('http://127.0.0.1:5180/' + (fjord ? '?ride=fjord' : ''))
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 30000 })
  await startOnRoad(page, 'keyboard')
  await page.keyboard.press('f')
  await page.evaluate(() => {
    const a = window.aether
    a.ride.c.cruise = 132
    const audio = a.sound,
      analyser = audio.ctx.createAnalyser()
    analyser.fftSize = 4096
    audio.output.connect(analyser)
    const buf = new Float32Array(analyser.fftSize)
    window.peak = 0
    window.gaps = []
    let last = performance.now(),
      frame = a.metrics().frame
    function probe(now) {
      if (a.metrics().frame !== frame) {
        window.gaps.push(now - last)
        last = now
        frame = a.metrics().frame
        analyser.getFloatTimeDomainData(buf)
        for (const x of buf) window.peak = Math.max(window.peak, Math.abs(x))
      }
      requestAnimationFrame(probe)
    }
    requestAnimationFrame(probe)
  })
  const start = Date.now()
  for (let i = 0; Date.now() - start < seconds * 1000; i++) {
    await page.waitForTimeout(5000)
    const sample = await page.evaluate(() => {
      const { world: w, ride: r, renderer: g, metrics } = window.aether
      const gaps = window.gaps.splice(0).sort((a, b) => a - b)
      return {
        s: r.state.s,
        km: r.state.km,
        auto: r.state.auto,
        collisions: r.collisions,
        peak: window.peak,
        chunks: w.chunks.size,
        queue: w.pending.size,
        worker: w.ms,
        origin: metrics().origin,
        frames: gaps.length,
        mode: window.aether.sound.mode,
        drawCalls: g.info.render.calls,
        triangles: g.info.render.triangles,
        reduced: metrics().reduced,
        fps: (gaps.length * 1000) / gaps.reduce((a, b) => a + b, 0),
        p95: gaps[Math.floor(gaps.length * 0.95)],
        longest: gaps.at(-1),
        size: [g.domElement.width, g.domElement.height],
        ...g.info.memory,
      }
    })
    console.log(
      Math.round((Date.now() - start) / 1000) + 's',
      sample.km.toFixed(2) + ' km',
      sample.fps.toFixed(1) + ' fps',
      sample.geometries,
    )
    samples.push(sample)
    assert(sample.auto && sample.collisions === 0 && sample.chunks <= 9)
    if (i === 3) await page.evaluate(() => (window.aether.ride.c.weather = 5))
    if (i === 6) await page.evaluate(() => (window.aether.ride.c.weather = 12))
    if (i === 8) await page.evaluate(() => (window.aether.ride.c.weather = 0))
  }
  assert.equal(errors.length, 0)
  assert(samples.at(-1).peak > 0 && samples.at(-1).peak < 1)
} finally {
  const path = process.argv.includes('--load')
    ? outputDir + 'soak-load-v2.5.json'
    : fjord
      ? outputDir + 'soak-fjord-v2.5.json'
      : process.argv.includes('--stability')
        ? outputDir + 'soak-alpine-v2.5.json'
        : outputDir + 'soak.json'
  fs.writeFileSync(path, JSON.stringify({ seconds, samples, errors }, null, 2))
  await browser.close()
}
