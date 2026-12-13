import { preview } from 'vite'
import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import fs from 'node:fs'
const srv = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = srv.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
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
    await page.locator('#loading').waitFor({ state: 'detached', timeout: 30000 })
    const btn = (id) => page.locator('[data-do="' + id + '"]').last()
    const click = async (id) => btn(id).click({ timeout: 4200 })
    const key = (k) => page.keyboard.press(k)
    const screenshot = async (name) =>
      page.screenshot({ path: 'previews/' + name + '.jpg', quality: 90 })
    assert(await page.evaluate(() => !window.aether))
    if (touch) {
      await btn('start').tap()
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
      await click('keys')
      await click('bind0')
      await key('KeyI')
      await click('back')
      await click('start')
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
      await page.locator('select[data-key="camera"]').selectOption('2')
      await click('back')
      await page.waitForTimeout(1800)
      await screenshot('production')
      await key('p')
      await key('h')
      await key('h')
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
      await click('world')
      await click('fjord')
      assert.equal(await page.locator('select[data-key="biome"]').inputValue(), '11')
      await click('back')
      await click('garage')
      assert.equal(await page.locator('select[data-key="voice"]').inputValue(), '1')
      await click('rev')
      await page.waitForTimeout(500)
      await click('back')
      await click('start')
      await key('f')
      await page.waitForTimeout(2400)
      assert(+(await page.locator('#speed').textContent()) > 10)
      await screenshot('production-fjord')
      tested.push('Fjord Road preset, 270° profile in garage and new ride')
      tested.push('rebind, throttle, auto, HUD, quick camera, 2x PNG 2560x1440, save & exit')
    }
    assert(await page.evaluate(() => window.motor), 'Audio worklet failed to run in the production site')
    await page.close()
  }
} finally {
  await browser.close()
  await srv.close()
  fs.writeFileSync('previews/production-check.json', JSON.stringify({ tested, errors }, null, 2))
}
console.log(tested, errors)
assert.equal(errors.length, 0)
