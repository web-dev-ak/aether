import { startOnRoad } from './start-on-road.mjs'
import { launchChromium } from './browser-launch.mjs'
import { preview } from 'vite'
import { newRun, saveJSON } from './run-output.mjs'
import assert from 'node:assert/strict'

const dir = newRun('light')
const browser = await launchChromium()
const server = await preview({
  build: { outDir: '.source/bench-build' },
  preview: { host: '127.0.0.1', port: 0 },
})
const errors = [],
  shots = [],
  rebase = []
try {
  for (const biome of [0, 11]) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
    page.on('pageerror', (e) => {
      errors.push(e.message)
      if (errors.length < 3) console.error(e.message)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-900))
    })
    await page.addInitScript(
      (biome) =>
        localStorage.setItem(
          'aether-1',
          JSON.stringify({
            biome,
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
            ...(biome === 11 ? { seed: 8347291, width: 7, bends: 0.8, hills: 0.88 } : {}),
          }),
        ),
      biome,
    )
    await page.goto(server.resolvedUrls.local[0])
    await page.locator('#loading').waitFor({ state: 'detached', timeout: 60000 })
    await startOnRoad(page, 'keyboard')
    await page.keyboard.press('Escape')
    await page.addStyleTag({ content: 'body > :not(canvas){display:none!important}' })
    const views =
      biome === 0
        ? [
            ['alpine', 0, 17.7, 1, 0],
            ['bend', 360, 17.7, 1, 0],
            ['noon', 360, 12, 2, 0],
            ['wet', 190, 15, 2, 12],
            ['night', 0, 22, 1, 0],
          ]
        : [
            ['fjord', 180, 16.55, 2, 0],
            ['shore', 510, 17.8, 1, 0],
            ['overcast', 510, 14, 1, 3],
          ]
    for (const [name, s, time, camera, weather] of views) {
      const setup = { name, s, time, camera, weather, biome }
      await page.evaluate(({ s, time, camera, weather }) => {
        const { ride, atm, view } = window.aether
        ride.recover()
        Object.assign(ride.state, { s, v: 0 })
        Object.assign(ride.c, { time, camera, weather })
        view.instant = true
        atm.time = 8
        atm.update(100, view.camera, window.aether.bike.root.position, s, true, false, ride.state.d)
      }, setup)
      await page.waitForFunction(
        (s) => {
          const { world } = window.aether
          return world.last === Math.floor(s / 256) && !world.pending.size
        },
        s,
        { timeout: 30000 },
      )
      await page.waitForTimeout(500)
      const pose = await page.evaluate(() => {
        const { view, atm, renderer, ride } = window.aether
        return {
          camera: view.camera.position.toArray(),
          sun: atm.sun.toArray(),
          wet: atm.wet,
          drawCalls: renderer.info.render.calls,
          biome: ride.c.biome,
        }
      })
      assert.equal(pose.biome, biome)
      await page.screenshot({ path: dir + name + '.jpg', quality: 95 })
      shots.push({ setup, pose })
      if (name === 'alpine') {
        // Render just the live mountain mesh at one fixed eye point, expressed
        // relative to each floating origin. Exclude animated trees and sky.
        rebase.push(
          ...(await page.evaluate(() => {
            const { atm, view, renderer } = window.aether
            const { peaks, u } = atm
            const gl = renderer.getContext(),
              cam = view.camera.clone()
            const width = gl.drawingBufferWidth,
              height = gl.drawingBufferHeight
            const draw = (origin) => {
              cam.position.z = view.camera.position.z + origin
              cam.updateMatrixWorld()
              u.stationOffset.value = origin % 32768
              peaks.update(origin, cam, false, 1, 0)
              peaks.updateMatrixWorld()
              renderer.render(peaks, cam)
              const rgba = new Uint8Array(width * height * 4)
              gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
              return rgba
            }
            const baseline = draw(0)
            const results = [-256, 256, 1024].map((origin) => {
              const current = draw(origin)
              let sum = 0,
                count = 0,
                outliers = 0
              for (let i = 0; i < baseline.length; i += 4) {
                if (baseline[i] + baseline[i + 1] + baseline[i + 2] < 8) continue
                const delta = Math.max(
                  ...[0, 1, 2].map((c) => Math.abs(baseline[i + c] - current[i + c])),
                )
                count++
                sum += delta
                if (delta > 8) outliers++
              }
              return { origin, count, mean: sum / count, outliers }
            })
            draw(0)
            return results
          })),
        )
        for (const r of rebase)
          assert.ok(r.count > 10000 && r.mean < 1 && r.outliers < r.count * 0.01, JSON.stringify(r))
      }
      if (errors.length) break
    }
    await page.close()
    assert.deepEqual(errors, [])
  }
  console.log('Checked', shots.length, 'views')
} finally {
  saveJSON(dir + 'report.json', { shots, errors, rebase })
  await browser.close()
  await server.close()
}
