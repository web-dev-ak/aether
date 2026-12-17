import { startOnRoad } from './start-on-road.mjs'
import { newRun } from './run-output.mjs'
const outputDir = newRun('accept')
import { launchChromium } from './browser-launch.mjs'
import { strict as assert } from 'node:assert'
import fs from 'node:fs'
const browser = await launchChromium()
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  acceptDownloads: true,
})
const errors = [],
  results = {}
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(e.message))
const record = (k, v) => {
  results[k] = v
  console.log(k, JSON.stringify(v))
}
const wait = (t) => page.waitForTimeout(t)
const press = (k) => page.keyboard.press(k)
const click = async (id) =>
  page
    .locator('[data-do="' + id + '"]')
    .last()
    .click({ timeout: 5000 })
const shoot = async (name, t = 500) => {
  await wait(t)
  await page.screenshot({ path: outputDir + name + '.jpg', quality: 92 })
}
const ready = () => page.locator('#loading').waitFor({ state: 'detached', timeout: 25000 })
const select = (name, v) => page.locator('select[data-key="' + name + '"]').selectOption(String(v))
const info = () =>
  page.evaluate(() => {
    const { renderer, world, metrics, ride, menu } = window.aether
    const { calls, triangles } = renderer.info.render
    return {
      mode: menu.mode,
      km: ride.state.km,
      s: ride.state.s,
      speed: ride.state.v,
      auto: ride.state.auto,
      lean: ride.state.lean,
      position: ride.state.d,
      crashes: ride.collisions,
      bike: ride.bike.id,
      chunks: world.chunks.size,
      queue: world.pending.size,
      calls,
      triangles,
      buffer: [renderer.domElement.width, renderer.domElement.height],
      ...metrics(),
      ...renderer.info.memory,
    }
  })
const settled = async () => {
  await page.waitForFunction(
    () => window.aether.world.pending.size === 0 && window.aether.world.chunks.size >= 6,
    null,
    { timeout: 12000 },
  )
}
try {
  await page.goto(process.env.URL || 'http://127.0.0.1:5180/')
  await ready()
  await shoot('menu')
  record(
    'gpu',
    await page.evaluate(() => {
      const g = window.aether.renderer.getContext()
      return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }),
  )
  await startOnRoad(page)
  await page.keyboard.down('w')
  await wait(1750)
  await page.keyboard.up('w')
  const before = await info()
  assert(before.speed > 4)
  await press('f')
  await wait(4300)
  await shoot('ride')
  const auto = await info()
  record('riding', auto)
  assert(auto.auto && auto.speed > before.speed)
  await page.keyboard.down('a')
  await wait(250)
  await page.keyboard.up('a')
  const manual = await info()
  assert(!manual.auto)
  assert(manual.position < auto.position)
  await page.keyboard.down('s')
  await wait(600)
  await page.keyboard.up('s')
  record('manualBrake', [manual.speed, (await info()).speed])
  assert((await info()).speed < manual.speed)
  await press('r')
  await press('f')
  await press('c')
  await shoot('close', 2200)
  await press('c')
  await shoot('rider', 2400)
  record('cockpit', await info())
  await press('g')
  for (let i = 0; i < 18; i++) {
    if (i < 6) await shoot('garage-' + (await info()).bike)
    await click('next')
    await wait(120)
    if (i % 6 === 5) record('garage' + (i + 1), await info())
  }
  assert.equal(results.garage6.geometries, results.garage18.geometries)
  assert.equal(results.garage6.textures, results.garage18.textures)
  await click('paint3')
  await click('back')
  await press('c')
  await press('c')
  await press('c')
  await press('p')
  await shoot('photo')
  const download = page.waitForEvent('download', { timeout: 8000 })
  await click('capture')
  const file = await download
  await file.saveAs(outputDir + 'export.png')
  record('photoBytes', fs.statSync(outputDir + 'export.png').size)
  await press('Escape')
  for (const i of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0]) {
    await press('m')
    const option = page.locator('.atlas-strip [data-world="' + i + '"]')
    await option.click()
    assert.equal(await option.getAttribute('aria-pressed'), 'true')
    await click('world-apply')
    await settled()
    await wait(270)
    if ([3, 4, 7, 8, 9].includes(i)) await shoot('world-' + i, 220)
    const a = await info()
    record('world' + i, [a.chunks, a.geometries, a.textures])
  }
  await press('m')
  await page.locator('.atlas-setup summary').click()
  await select('weather', 5)
  await click('world-apply')
  await shoot('rain', 4300)
  record('rain', await info())
  await press('Escape')
  const saved = await info()
  await page.reload()
  await ready()
  await click('resume')
  await wait(320)
  const resumed = await info()
  assert(Math.abs(resumed.km - saved.km) < 0.05 && resumed.auto)
  record('resume', [saved.km, resumed.km])
  await press('Escape')
  await click('settings')
  await click('tab1')
  await select('quality', 0)
  await click('back')
  await click('back')
  await page.setViewportSize({ width: 1024, height: 650 })
  await wait(3300)
  record('low', await info())
  await page.setViewportSize({ width: 390, height: 844 })
  await shoot('mobile-ride')
  await press('Escape')
  await click('menu')
  await shoot('mobile')
  await page.setViewportSize({ width: 1366, height: 768 })
  await click('resume')
  for (const s of [255.4, 1151, 1233, 1323, 1840, 1920, 32100, 1000000]) {
    await page.evaluate((s) => {
      window.aether.ride.state.s = s
      window.aether.ride.state.v = 22
    }, s)
    await wait(180)
    await settled()
    await wait(380)
    const status = await info()
    assert(status.chunks <= 9 && status.s > s && status.crashes === 0)
    if (s === 1233) await shoot('bridge-ride')
    if (s === 1840) await shoot('tunnel-entry', 50)
    if (s === 1920) await shoot('tunnel')
    record('stream' + s, [
      status.chunks,
      status.geometries,
      status.textures,
      status.origin,
      status.crashes,
    ])
  }
} finally {
  record(
    'errors',
    errors.map((e) => e.slice(0, 450)),
  )
  fs.writeFileSync(outputDir + 'measurements.json', JSON.stringify(results, null, 2))
  await browser.close()
}
assert.equal(errors.length, 0)
