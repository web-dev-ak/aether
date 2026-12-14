import { newRun } from './run-output.mjs'
const outputDir = newRun('highlands', process.env.STUDY ? '.source' : undefined)
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
const page = await b.newPage({ viewport: { width: 1536, height: 864 } })
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text().slice(0, 1200))
  }
})
const base = process.env.URL || 'http://127.0.0.1:5180/'
const shot = async (name) => {
  await page.waitForTimeout(350)
  await page.screenshot({
    path: outputDir + 'range-' + name + '.jpg',
    quality: 95,
  })
  console.log(name, await page.evaluate(() => window.aether.metrics()))
  assert.equal(await page.evaluate(() => window.aether.renderer.getContext().getError()), 0, name)
}
async function go(url) {
  await page.goto(base + url)
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 45000 })
  assert.equal(
    await page.evaluate(() =>
      performance.getEntriesByType('resource').some((x) => /lago_disola|alps_field/.test(x.name)),
    ),
    false,
  )
  assert.equal(
    await page.evaluate(() =>
      window.aether.atm.peaks.tiles.some((m) => m.visible && m.geometry.index.count > 1000),
    ),
    true,
  )
}
async function frame(name, s, yaw = 0, camera = 0, pitch = 0, hour = undefined, weather = 0) {
  await page.evaluate(
    ({ s, yaw, camera, pitch, hour, weather }) => {
      const { ride, view, atm } = window.aether
      ride.state.s = s
      ride.c.camera = camera
      ride.c.weather = weather
      if (hour !== undefined) ride.c.time = hour
      view.yaw = yaw
      view.pitch = pitch
      view.instant = true
      atm.update(0, view.camera, view.camera.position.clone(), s, true)
    },
    { s, yaw, camera, pitch, hour, weather },
  )
  await page.waitForFunction(
    () =>
      window.aether.world.pending.size === 0 &&
      window.aether.world.last === Math.floor(window.aether.ride.state.s / 256),
    null,
    { timeout: 14000 },
  )
  await shot(name)
}
try {
  await go('')
  await shot('menu')
  await page.locator('nav [data-do=start]').click()
  await page.waitForTimeout(1630)
  await frame('pass', 0)
  await frame('lake', 0, -0.92, 0, -0.053)
  await frame('bend', 148, 0, 2)
  await frame('summit', 480, 0, 0, 0, 13.5)
  await frame('bridge', 1230, -0.75, 0, 0, 17.3)
  if (!process.env.QUICK) {
    await frame('mist', 2660, 0, 0, 0, 16, 7)
    await frame('blue', 12314, 0, 0, 0, 19.2)
    await go('?ride=fjord')
    await page.locator('nav [data-do=start]').click()
    await frame('fjord', 23, -0.39, 2, 0, 16.55)
    await frame('shore', 265, -1.19, 0, 0.02)
    await go('?biome=8&time=16.5')
    await page.locator('nav [data-do=start]').click()
    await frame('winter', 0, 0, 0, 0, 16.5)
    await go('?biome=7&time=17.4')
    await page.locator('nav [data-do=start]').click()
    await frame('mesa', 60, 0, 0, 0, 17.4)
    await go('?biome=4&time=13.5')
    await page.locator('nav [data-do=start]').click()
    await frame('coast', 50, -0.39, 0, 0, 13.5)
    await page.addInitScript(() =>
      localStorage.setItem('aether-1', JSON.stringify({ quality: 0, shadow: 0, film: false })),
    )
    await go('?biome=0')
    await page.locator('nav [data-do=start]').click()
    await frame('low', 132, 0, 0, 0, 17.7)
    const status = await page.evaluate(() => {
      const a = window.aether
      return [a.world.firs.visible, a.renderer.getContext().getError()]
    })
    assert.deepEqual(status, [false, 0])
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
