// Exercise the actual Garage, steering and surface changes on the two Atlas routes.
import { startOnRoad } from './start-on-road.mjs'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import { newRun, saveJSON } from './run-output.mjs'

const dir = newRun('atlas-field')
const server = await preview({
  build: { outDir: '.source/bench-build' },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await launchChromium()
const checks = [],
  errors = []
try {
  for (const winter of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
    const route = winter ? 'winter' : 'canyon'
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 300))
    })
    await page.addInitScript((winter) => {
      if (!localStorage.getItem('aether-1'))
        localStorage.setItem(
          'aether-1',
          JSON.stringify({
            biome: winter ? 8 : 7,
            weather: winter ? 9 : 1,
            paint: winter ? 3 : 4,
            bike: 2,
            camera: 1,
            quality: 3,
            shadow: 2,
            scale: 1,
            dynamic: false,
            limit: 60,
            time: winter ? 16.6 : 16.9,
            rate: 0,
          }),
        )
    }, winter)
    const click = (key) =>
      page
        .locator('[data-do="' + key + '"]')
        .last()
        .click({ timeout: 5000 })
    const wait = (cb) => page.waitForFunction(cb, null, { timeout: 12000 })
    const shot = (name) => page.screenshot({ path: dir + route + '-' + name + '.jpg', quality: 95 })
    const ready = () => page.locator('#loading').waitFor({ state: 'detached', timeout: 55000 })
    await page.goto(server.resolvedUrls.local[0])
    await ready()
    const toggle = page.locator('input[data-key="panniers"]')
    const checkCases = async (expected) => {
      const status = await page.evaluate(() => {
        const { bike, ride } = window.aether
        return [
          ride.c.panniers,
          ...['leftCase', 'rightCase'].map((k) => bike.model.getObjectByName(k).visible),
        ]
      })
      assert.deepEqual(status, [expected, expected, expected])
    }
    await click('garage')
    const options = page.locator('details[data-garage-options]')
    await options.locator('summary').click()
    assert(await toggle.isVisible())
    assert(await toggle.isChecked())
    if (winter) {
      await toggle.uncheck({ timeout: 4000 })
      await checkCases(false)
      await page.reload()
      await ready()
      await checkCases(false)
      await click('garage')
      if (!(await options.evaluate((el) => el.open))) await options.locator('summary').click()
      assert(await toggle.isVisible())
      assert(!(await toggle.isChecked()))
    }
    await click('next')
    assert.equal(await toggle.count(), 0)
    await click('prev')
    await checkCases(!winter)
    await page.waitForTimeout(600)
    await shot('garage')
    await click('back')
    await startOnRoad(page)
    await page.addStyleTag({ content: 'body > :not(canvas){display:none!important}' })
    await page.keyboard.down('w')
    if (winter) await wait(() => window.aether.ride.state.v > 16)
    else {
      await page.keyboard.down('d')
      await wait(() => window.aether.ride.state.d > 5.2)
      await page.keyboard.up('d')
    }
    await wait(() => window.aether.bike.assets.atlasResidue.value.length() > 0.35)
    await page.keyboard.up('w')
    const status = await page.evaluate(() => {
      const { bike, ride } = window.aether
      return {
        station: ride.state.s,
        speed: ride.state.v,
        offset: ride.state.d,
        offRoad: ride.offRoad,
        collisions: ride.collisions,
        load: bike.assets.atlasResidue.value.toArray(),
        mount: bike.screen.parent.name,
        grip: bike.pilot.gripError,
        peg: bike.pilot.pegError,
      }
    })
    console.log(route, status)
    checks.push({ route, ...status })
    assert(status.load[+winter] > 0.34)
    assert(status.speed > 1)
    assert.equal(status.collisions, 0)
    assert.equal(status.mount, 'body')
    assert.equal(status.offRoad, !winter)
    await shot('chase')
    await page.keyboard.press('c')
    await page.waitForTimeout(460)
    await shot('rider')
    await page.keyboard.press('p')
    await page.evaluate((winter) => {
      const { menu, view } = window.aether
      Object.assign(menu, { mode: 'photo', hideRider: false })
      Object.assign(view, {
        zoom: 0.82,
        yaw: (winter ? 0.57 : 2.56) + 0.76,
        pitch: 0.117,
        lift: 0.22,
        instant: true,
        aperture: 0,
      })
    }, winter)
    await page.waitForTimeout(360)
    await shot('detail')
    await checkCases(!winter)
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  saveJSON(dir + 'field.json', { checks, errors })
  await browser.close()
  await server.close()
}
