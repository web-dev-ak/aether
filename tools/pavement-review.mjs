import { startOnRoad } from './start-on-road.mjs'
import { launchChromium } from './browser-launch.mjs'
import { preview } from 'vite'
import { newRun, saveJSON } from './run-output.mjs'
import assert from 'node:assert/strict'

const dir = newRun('pavement')
const browser = await launchChromium()
const server = await preview({
  build: { outDir: '.source/bench-build' },
  preview: { host: '127.0.0.1', port: 0 },
})
const errors = [],
  shots = [],
  crossings = []
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && errors.length < 5) errors.push(m.text().slice(-1150))
  })
  await page.addInitScript(() =>
    localStorage.setItem(
      'aether-1',
      JSON.stringify({
        biome: 0,
        seed: 8347291,
        quality: 2,
        shadow: 2,
        scale: 1,
        dynamic: false,
        time: 17.7,
        weather: 0,
        rate: 0,
        limit: 60,
        bike: 2,
        camera: 1,
      }),
    ),
  )
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 60000 })
  await startOnRoad(page, 'keyboard')
  await page.keyboard.press('Escape')
  await page.addStyleTag({ content: 'body > :not(canvas){display:none!important}' })
  async function stage(s, time, camera, weather, d = 2.05, height = 1) {
    await page.evaluate(
      ({ s, time, camera, weather, d, height }) => {
        const { ride, atm, view, bike } = window.aether
        ride.recover()
        Object.assign(ride.state, { s, d, v: 0, auto: false })
        Object.assign(ride.c, { camera, height, weather, time })
        view.instant = true
        atm.time = 8
        // Let each dry run start clear of previous wet or snow fixtures.
        if (weather === 0) atm.wet = atm.snow = 0
        atm.update(100, view.camera, bike.root.position, s, true, false, d)
      },
      { s, time, camera, weather, d, height },
    )
    await page.waitForFunction(
      (s) => {
        const { world, menu } = window.aether
        return (
          menu.mode === 'pause' &&
          world.last === Math.floor(s / 256) &&
          world.nearDetailReady() &&
          !world.pending.size
        )
      },
      s,
      { timeout: 20000 },
    )
    await page.waitForTimeout(520)
  }
  for (const [name, s, time, camera, weather, d, height] of [
    ['alpine', 0, 17.7, 1, 0],
    ['bend', 360, 17.7, 1, 0],
    ['seam', 252, 16.7, 0, 0, 1.3, 1.65],
    ['edge', 212, 13, 1, 0, 3.65, 1.45],
    ['noon', 360, 12, 2, 0],
    ['wet', 190, 15, 2, 12],
    ['glare', 360, 17.7, 1, 12],
    ['snow', 501, 14, 0, 9],
  ]) {
    await stage(s, time, camera, weather, d, height)
    const pose = await page.evaluate(() => {
      const { view, atm, renderer } = window.aether
      return {
        eye: view.camera.position.toArray(),
        wet: atm.wet,
        snow: atm.snow,
        draws: renderer.info.render.calls,
      }
    })
    await page.screenshot({ path: dir + name + '.jpg', quality: 95 })
    shots.push({ name, s, time, camera, weather, d, height, pose })
    assert.deepEqual(errors, [])
  }
  if (!process.argv.includes('--stills'))
    for (const weather of [0, 12])
      for (const speed of [30, 70, 100]) {
        await stage(242, 16.5, 1, weather)
        await page.evaluate((speed) => {
          const { ride } = window.aether
          Object.assign(ride.c, { cruise: speed, style: 3 })
          Object.assign(ride.state, {
            auto: true,
            v: speed / 3.6,
            gear: speed > 80 ? 3 : speed > 50 ? 2 : 1,
          })
        }, speed)
        await page.keyboard.press('Escape')
        const result = await page.evaluate(async () => {
          const { ride, world, atm, metrics } = window.aether
          let prev = metrics().origin,
            frameCount = 0,
            cross
          const begin = performance.now()
          while (ride.state.s < 270 && performance.now() - begin < 9000) {
            await new Promise(requestAnimationFrame)
            const { s, d, v } = ride.state,
              origin = metrics().origin
            frameCount++
            if (prev !== origin)
              cross = {
                s,
                d,
                kph: v * 3.6,
                origin,
                prev,
                wet: atm.wet,
                front: ride.state.waterF,
                rear: ride.state.waterR,
                ready: world.coversRide(s),
              }
            prev = origin
          }
          return { cross, frameCount, s: ride.state.s, collisions: ride.collisions }
        })
        await page.keyboard.press('Escape')
        crossings.push({ speed, weather, ...result })
        assert.ok(
          result.s >= 270 &&
            !result.collisions &&
            result.cross?.ready &&
            result.cross.origin === 256 &&
            result.cross.prev === 0,
          JSON.stringify(result),
        )
        assert.ok(Math.abs(result.cross.kph - speed) < 4, JSON.stringify(result))
        for (const water of [result.cross.front, result.cross.rear])
          assert.ok(weather ? water > 0.25 : water < 0.01, JSON.stringify(result))
        assert.deepEqual(errors, [])
      }
  console.log(
    'Checked',
    shots.length,
    'views,',
    crossings.length,
    'crossings',
    crossings.map((c) => c.cross.kph.toFixed(1)),
  )
} finally {
  saveJSON(dir + 'report.json', { shots, crossings, errors })
  await browser.close()
  await server.close()
}
