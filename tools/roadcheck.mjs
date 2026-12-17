import { startOnRoad } from './start-on-road.mjs'
import { newRun } from './run-output.mjs'
const outputDir = newRun('roadcheck')
import { launchChromium } from './browser-launch.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b = await launchChromium()
const p = await b.newPage({ viewport: { width: 1440, height: 850 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(-1300))
})
try {
  await p.goto('http://127.0.0.1:5180/?ride=fjord')
  await p.locator('#loading').waitFor({ state: 'detached', timeout: 35000 })
  const shot = async (name) => p.screenshot({ path: outputDir + name + '.jpg', quality: 93 })
  await shot('fjord-menu')
  await startOnRoad(p, 'keyboard')
  await p.keyboard.press('f')
  await p.waitForTimeout(1600)
  const test = await p.evaluate(async () => {
    const { sound, ride, view, renderer, metrics } = window.aether
    const scope = sound.ctx.createAnalyser()
    sound.output.connect(scope)
    const v = new Float32Array(scope.fftSize)
    let peak = 0,
      count = 0,
      last = metrics().frame,
      t0 = performance.now()
    const gaps = []
    await new Promise((resolve) => {
      let prev
      function tick(t) {
        if (metrics().frame !== last) {
          last = metrics().frame
          scope.getFloatTimeDomainData(v)
          for (const x of v) peak = Math.max(peak, Math.abs(x))
          if (prev) gaps.push(t - prev)
          prev = t
          count++
        }
        if (t - t0 < 5500) requestAnimationFrame(tick)
        else resolve()
      }
      requestAnimationFrame(tick)
    })
    gaps.sort((a, b) => a - b)
    return {
      mode: sound.mode,
      voice: sound.input.voice,
      peak,
      station: ride.state.s,
      rate: (1000 * (count - 1)) / gaps.reduce((a, b) => a + b, 0),
      p95: gaps[Math.floor(gaps.length * 0.95)],
      triangles: renderer.info.render.triangles,
      width: renderer.domElement.width,
      draws: renderer.info.render.calls,
    }
  })
  console.log(test, errors.slice(0, 2))
  await shot('fjord-rider')
  for (const [s, name, yaw, cam] of [
    [184, 'fjord-water', -0.7, 2],
    [260, 'fjord-chase', 0, 0],
    [365, 'fjord-bend', 0, 2],
    [560, 'fjord-shore', -0.93, 0],
    [750, 'fjord-cliff', 0, 2],
  ]) {
    await p.evaluate(
      ([s, yaw, cam]) => {
        const { ride, view } = window.aether
        ride.state.s = s
        ride.c.camera = cam
        view.yaw = yaw
        view.instant = true
      },
      [s, yaw, cam],
    )
    await p.waitForTimeout(650)
    await shot(name)
  }
  await p.evaluate(() => {
    const a = window.aether
    a.ride.c.surface = 1
    a.ride.c.biome = 7
    a.world.reset()
    a.ride.c.camera = 0
    a.view.instant = true
    a.view.yaw = 0.81
    a.ride.state.s = 329
  })
  await p.waitForTimeout(3450)
  await shot('canyon-trail')
  fs.writeFileSync(outputDir + 'roadcheck.json', JSON.stringify({ test, errors }, null, 2))
  assert.equal(errors.length, 0)
  assert.equal(test.mode, 'worklet')
  assert(test.voice === 6 && test.peak > 0.01 && test.peak < 1)
  assert(test.station > 20)
} finally {
  console.log(errors.slice(0, 2))
  await b.close()
}
