import { newRun } from './run-output.mjs'
const outputDir = newRun('production')
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import { strict as assert } from 'node:assert'
import fs from 'node:fs'
const srv = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = srv.resolvedUrls.local[0]
const browser = await launchChromium()
const softwareWebGL = process.env.PW_SOFTWARE_WEBGL === '1'
// This is a functional smoke test, not a startup performance benchmark.
const loadTimeout = softwareWebGL ? 120000 : 30000
const errors = [],
  tested = []
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 },
      hasTouch: touch,
      isMobile: touch,
    })
    await page.addInitScript(() => {
      const Native = window.AudioWorkletNode
      window.AudioWorkletNode = class extends Native {
        constructor(...args) {
          super(...args)
          if (args[1] === 'aether-combustion') {
            window.motor = true
            this.addEventListener('processorerror', () => (window.motor = false))
          }
        }
      }
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('request', (r) => {
      if (!r.url().startsWith(url) && /^https?:/.test(r.url()))
        errors.push('Off-site request ' + r.url())
    })
    await page.goto(url)
    await page.locator('#loading').waitFor({ state: 'detached', timeout: loadTimeout })
    const btn = (id) => page.locator('[data-do="' + id + '"]').last()
    const click = async (id) => btn(id).click({ timeout: 4200 })
    const expand = async (selector) => {
      const details = page.locator(selector)
      if (!(await details.evaluate((el) => el.open))) {
        const summary = details.locator('summary')
        if (touch) await summary.tap()
        else await summary.click()
      }
    }
    const settingsAdvanced = () => expand('[data-settings-advanced]')
    const key = (k) => page.keyboard.press(k)
    const screenshot = async (name) =>
      page.screenshot({ path: outputDir + name + '.jpg', quality: 90, animations: 'disabled' })
    assert(await page.evaluate(() => !window.aether))
    if (touch) {
      await btn('settings').tap()
      await btn('tab1').tap()
      await settingsAdvanced()
      const minimum = page.locator('[data-key="minScale"]')
      await minimum.scrollIntoViewIfNeeded()
      assert.equal(await minimum.inputValue(), '75')
      assert(
        await page
          .locator('.menu-settings')
          .evaluate((panel) => panel.scrollWidth <= panel.clientWidth + 1),
      )
      await screenshot('touch-display')
      await btn('back').tap()
      await btn('world-onroad').tap()
      await btn('world-ride').tap()
      assert(await btn('gas').isVisible())
      await page.locator('.touch [data-do="auto"]').tap()
      await page.waitForTimeout(2400)
      assert(+(await page.locator('#speed').textContent()) > 15)
      await screenshot('touch-landscape')
      await page.setViewportSize({ width: 390, height: 844 })
      await page.waitForTimeout(450)
      await screenshot('touch-portrait')
      await btn('pause').tap()
      await btn('world').tap()
      await expand('.atlas-setup')
      await btn('fjord').tap()
      await page.getByRole('button', { name: 'Use this world' }).tap()
      await page.getByRole('button', { name: 'Resume ride' }).tap()
      await page.waitForTimeout(650)
      assert(await btn('pause').isVisible())
      await screenshot('touch-fjord')
      await btn('pause').tap()
      assert(await btn('menu').isVisible())
      tested.push('touch auto-ride, landscape and portrait resize, Fjord Road, minimal HUD pause')
    } else {
      await click('settings')
      await settingsAdvanced()
      const motion = page.locator('input[data-key="reducedMotion"]')
      const zoom = page.locator('input[data-key="speedFov"]')
      assert.equal(await zoom.inputValue(), '10')
      assert.equal(await motion.isChecked(), false)
      await motion.check()
      await zoom.press('Home')
      const floor = page.locator('input[data-key="minScale"]')
      const dynamic = page.locator('input[data-key="dynamic"]')
      const limit = page.locator('input[data-key="limit"]')
      await click('tab1')
      await settingsAdvanced()
      assert.equal(await floor.inputValue(), '75')
      await dynamic.uncheck()
      assert(await floor.isDisabled())
      await dynamic.check()
      assert(await floor.isEnabled())
      await screenshot('display')
      await floor.press('ArrowRight')
      await page.reload()
      await page
        .locator('#loading')
        .waitFor({ state: 'detached', timeout: Math.max(loadTimeout, 60000) })
      await click('settings')
      await settingsAdvanced()
      assert(await motion.isChecked())
      assert.equal(await zoom.inputValue(), '0')
      await click('tab1')
      await settingsAdvanced()
      assert.equal(await floor.inputValue(), '80')
      await click('back')
      tested.push('Reduced camera motion and zero speed FOV boost persisted across reload')
      await click('keys')
      await expand('details[data-menu-details="keys"]')
      await click('bind0')
      await key('KeyI')
      await click('back')
      await click('world-onroad')
      await click('world-ride')
      const began = Date.now()
      await page.keyboard.down('i')
      await page.waitForTimeout(2000)
      await page.keyboard.up('i')
      console.log(
        'Rebound throttle',
        Date.now() - began,
        'ms',
        await page.locator('#speed').textContent(),
        'km/h',
      )
      assert(+(await page.locator('#speed').textContent()) > 20)
      await key('f')
      await key('h')
      await key('h')
      await key('h')
      await click('quick')
      await click('quick-camera-2')
      assert.equal(await btn('quick-camera-2').getAttribute('aria-pressed'), 'true')
      await click('back')
      await page.waitForTimeout(1800)
      await screenshot('production')
      await key('p')
      await key('h')
      await key('h')
      await expand('details:has(input[data-key="resolution"])')
      await page.locator('[data-key="resolution"]').focus()
      await key('ArrowRight')
      const download = page.waitForEvent('download', { timeout: 9000 })
      await click('capture')
      const png = fs.readFileSync(await (await download).path())
      assert.equal(png.readUInt32BE(16), 2560)
      assert.equal(png.readUInt32BE(20), 1440)
      await key('Escape')
      await key('Escape')
      await click('menu')
      assert(await btn('resume').isVisible())
      await click('settings')
      await click('tab1')
      await settingsAdvanced()
      await floor.press('ArrowRight')
      await limit.press('ArrowLeft')
      await click('back')
      await click('resume')
      await page.waitForTimeout(700)
      await click('quick')
      await click('settings')
      await click('tab1')
      await settingsAdvanced()
      assert.equal(await floor.inputValue(), '85')
      assert.equal(await limit.inputValue(), '45')
      await limit.press('ArrowRight')
      await floor.press('ArrowLeft')
      await floor.press('ArrowLeft')
      await click('back')
      await click('back')
      await key('Escape')
      await click('menu')
      tested.push(
        'Adaptive scale floor, fixed-mode lock, reload and device display settings after resuming an older ride',
      )
      await click('world-onroad')
      const beforeFjord = await page.evaluate(() => JSON.parse(localStorage.getItem('aether-1')))
      await page.locator('.atlas-setup summary').click()
      await click('fjord')
      assert.equal(
        await page.locator('.atlas-strip [data-world="11"]').getAttribute('aria-pressed'),
        'true',
      )
      assert.equal(
        await page.evaluate(() => JSON.parse(localStorage.getItem('aether-1')).biome),
        beforeFjord.biome,
      )
      await click('world-apply')
      await page.locator('#ui.menu').waitFor({ state: 'visible' })
      assert.equal(
        await page.evaluate(() => JSON.parse(localStorage.getItem('aether-1')).biome),
        11,
      )
      await click('garage')
      await expand('[data-garage-options]')
      assert.equal(await page.locator('select[data-key="voice"]').inputValue(), '1')
      await click('rev')
      await page.waitForTimeout(500)
      await click('back')
      await click('world-onroad')
      assert.equal(
        await page.locator('.atlas-strip [data-world="11"]').getAttribute('aria-pressed'),
        'true',
      )
      await click('world-ride')
      await key('f')
      await page.waitForTimeout(2400)
      assert(+(await page.locator('#speed').textContent()) > 10)
      await screenshot('production-fjord')
      tested.push('Fjord Road preset, 270° profile in garage and new ride')
      tested.push('rebind, throttle, auto, HUD, quick camera, 2x PNG 2560x1440, save & exit')
    }
    assert(
      await page.evaluate(() => window.motor),
      'Audio worklet failed to run in the production site',
    )
    await page.close()
  }
} finally {
  await browser.close()
  await srv.close()
  fs.writeFileSync(
    outputDir + 'production-check.json',
    JSON.stringify({ tested, errors, ...(softwareWebGL && { softwareWebGL: true }) }, null, 2),
  )
}
console.log(tested, errors)
assert.equal(errors.length, 0)
