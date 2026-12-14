import { newRun } from './run-output.mjs'
const outputDir = newRun('menu')
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
const errors = []
const corners = ['top-right', 'top-left', 'bottom-right', 'bottom-left']

try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 850 },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: 'reduce',
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const button = (id) => page.locator(`[data-do="${id}"]`).last()
    const press = (k) => page.keyboard.press(k)
    const hit = (target) => (touch ? target.tap({ timeout: 5000 }) : target.click({ timeout: 5000 }))
    const click = (id) => hit(button(id))
    const meter = page.locator('#fps-meter')
    const option = (key) => page.locator(`select[data-key="${key}"]`)
    const set = (key, index) => option(key).selectOption(String(index))
    const ready = async () => {
      await page.locator('#loading').waitFor({ state: 'detached', timeout: 45000 })
      await page.waitForFunction(() => Number(document.querySelector('#fps').textContent) > 0)
    }
    const shot = async (name) => {
      await page.waitForTimeout(1050)
      await page.mouse.move(1, 1)
      await page.screenshot({ path: `${outputDir}${name}.jpg`, quality: 94 })
    }
    async function check(corner) {
      const issues = await page.evaluate((corner) => {
        const problems = []
        const el = document.querySelector('#fps-meter')
        const r = el.getBoundingClientRect()
        if (
          !r.width ||
          !r.height ||
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') !== el
        )
          problems.push('unreachable meter')
        if (
          document.documentElement.dataset.corner !== corner ||
          (corner.endsWith('left') ? r.left : innerWidth - r.right) > innerWidth * 0.06 ||
          (corner.startsWith('top') ? r.top : innerHeight - r.bottom) > innerHeight * 0.08
        )
          problems.push('wrong corner')
        const targets = [
          ...document.querySelectorAll(
            '.panel, .place, .tools, .picker, nav button, #auto, #dial, aside, .touch button, #fps-meter',
          ),
        ].filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden')
        const label = (x) => x.id || x.dataset.do || x.className || x.tagName
        for (const [i, x] of targets.entries()) {
          const a = x.getBoundingClientRect()
          if (
            a.left < -0.5 ||
            a.top < -0.5 ||
            a.right > innerWidth + 0.5 ||
            a.bottom > innerHeight + 0.5
          )
            problems.push(label(x) + ' clipped')
          for (const y of targets.slice(i + 1)) {
            const b = y.getBoundingClientRect()
            if (
              Math.min(a.right, b.right) > Math.max(a.left, b.left) + 1 &&
              Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 1
            )
              problems.push(label(x) + ' overlaps ' + label(y))
          }
        }
        return problems
      }, corner)
      assert.deepEqual(issues, [], JSON.stringify({ corner, screen: page.viewportSize(), issues }))
    }
    await page.goto(server.resolvedUrls.local[0])
    await ready()
    await check(corners[0])
    await shot(touch ? 'menu-mobile' : 'menu-desktop')
    await click('next')
    assert.match(await page.locator('.picker').textContent(), /Spectre/)
    await click('prev')
    if (!touch) {
      await press('ArrowRight')
      await press('ArrowRight')
      await press('Enter')
      assert(await page.locator('#ui.garage').isVisible())
      await press('Escape')
    }
    await click('settings')
    await click('tab3')
    await set('fpsStyle', 1)
    assert.equal(
      await meter.locator(':scope > span').evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgba(0, 0, 0, 0)',
    )
    await set('fpsStyle', 2)
    await set('fpsSize', 2)
    await set('fpsColor', 2)
    assert.match(await page.locator('#frame-time').textContent(), /^\d+\.\d ms$/)
    assert.equal(
      await page.locator('#fps').evaluate((el) => getComputedStyle(el).color),
      'rgb(255, 202, 113)',
    )
    if (!touch) await shot('menu-fps')
    await click('back')
    await click('start')
    await click('pause')
    await click('menu')
    assert(await button('resume').isVisible())
    for (const [i, corner] of corners.entries()) {
      if (touch)
        await page.setViewportSize(i % 2 ? { width: 844, height: 390 } : { width: 320, height: 568 })
      await hit(meter)
      await set('fpsCorner', i)
      await check(corner)
      await click('back')
      await check(corner)
      await click('resume')
      if (i === 0) await hit(page.locator(touch ? '.touch [data-do="auto"]' : '#auto'))
      await page.waitForFunction(() => document.getElementById('auto')?.classList.contains('enabled'))
      await check(corner)
      await click('pause')
      await check(corner)
      await click('menu')
      assert.equal(await page.locator('#note.show').count(), 0)
    }
    if (touch) {
      for (const [width, height] of [
        [375, 667],
        [667, 375],
        [768, 1024],
        [844, 390],
      ]) {
        await page.setViewportSize({ width, height })
        await check(corners[3])
      }
      await shot('menu-landscape')
      await click('resume')
      await hit(meter)
      await set('hud', 2)
      await click('back')
      assert(await button('pause').isVisible())
      await check(corners[3])
      await click('pause')
    } else {
      await hit(meter)
      await set('fpsCorner', 1)
      await set('fpsSize', 1)
      await set('fpsColor', 3)
      await click('back')
      await page.reload()
      await ready()
      await check(corners[1])
      await press('Enter')
      await check(corners[1])
      await page.waitForTimeout(2400)
      await shot('menu-ride')
      await press('h')
      await check(corners[1])
      await press('h')
      assert(await page.locator('#dial').isHidden())
      await check(corners[1])
      await press('p')
      await press('h')
      assert.equal(await page.locator('#ui').evaluate((el) => getComputedStyle(el).opacity), '0')
      await check(corners[1])
      await press('Escape')
      await press('Escape')
      await hit(meter)
      for (const [key, value] of Object.entries({
        fpsCorner: '1',
        fpsStyle: '2',
        fpsSize: '1',
        fpsColor: '3',
      }))
        assert.equal(await option(key).inputValue(), value)
      await click('back')
      assert(await page.locator('#ui.ride').isVisible())
    }
    console.log(touch ? 'Touch' : 'Desktop', 'menu, FPS options, corner clearance and resume passed')
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
