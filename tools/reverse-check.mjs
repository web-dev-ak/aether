// npm run build:benchmark && node tools/reverse-check.mjs
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import { startOnRoad } from './start-on-road.mjs'

const server = await preview({
  build: { outDir: '.source/bench-build' },
  preview: { host: '127.0.0.1', port: 0 },
})
const errors = []
let browser
try {
  browser = await launchChromium()
  for (const off of [true, false]) {
    const page = await browser.newPage(
      off
        ? { viewport: { width: 1000, height: 650 } }
        : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    )
    page.setDefaultTimeout(90000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await page.addInitScript(() =>
      localStorage.setItem(
        'aether-1',
        JSON.stringify({
          seed: 8347291,
          biome: 0,
          bike: 0,
          quality: 0,
          shadow: 0,
          mute: true,
          dynamic: false,
          scale: 0.5,
          weather: 0,
          bends: 0,
          hills: 0,
          assist: false,
          handling: 1,
          limit: 60,
        }),
      ),
    )
    await page.goto(server.resolvedUrls.local[0])
    await page.locator('#loading').waitFor({ state: 'detached' })
    if (off) {
      for (const name of ['world-offroad', 'offroad-pick-2', 'world-ride'])
        await page
          .locator('#ui [data-do="' + name + '"]')
          .last()
          .click()
      await page.locator('#ui.ride').waitFor({ state: 'visible' })
    } else await startOnRoad(page, 'touch')
    const state = () =>
      page.evaluate(() => {
        const r = window.aether.ride,
          m = r.state
        return {
          s: m.s,
          d: m.d,
          h: m.heading,
          v: m.v,
          back: m.backSpeed,
          gear: document.querySelector('#gear')?.textContent,
          grade: r.pose().grade,
          hits: r.collisions,
          region: r.c.offroad,
        }
      })
    const wait = (fn) => page.waitForFunction(fn, null, { timeout: 20000 })
    const key = page.keyboard
    if (off) {
      await page.evaluate(() => {
        const r = window.aether.ride
        Object.assign(r.state, {
          s: 60,
          d: -48,
          heading: 0,
          v: 3,
          wheelF: 3,
          wheelR: 3,
          gear: 1,
          auto: false,
          lean: 0,
          side: 0,
          yawRate: 0,
          rollRate: 0,
          steer: 0,
          gas: 0,
        })
        r.cancelFlight()
      })
      await wait(() => window.aether.ride.state.backSpeed > 0.5)
      const hill = await state()
      console.log('rollback', hill)
      assert.equal(hill.region, 2)
      assert.ok(hill.grade > 0.12)
      await key.down('s')
      await wait(() => window.aether.ride.state.backSpeed === 0)
      const held = await state()
      await key.down('a')
      await wait(() => window.aether.ride.state.heading < -0.45)
      await key.up('a')
      const left = await state()
      assert.ok(Math.abs(left.s - held.s) < 0.03)
      await key.down('d')
      await wait(() => window.aether.ride.state.heading > 0.2)
      await key.up('d')
      const right = await state()
      console.log('pivot', left.h, right.h)
      await key.down('b')
      await key.up('s')
      await key.down('a')
      await wait(
        () =>
          window.aether.ride.state.backSpeed > 1 &&
          document.querySelector('#gear')?.textContent === 'R',
      )
      await page.waitForFunction((s) => window.aether.ride.state.s < s - 1, held.s, {
        timeout: 15000,
      })
      const backing = await state()
      console.log('backing', backing)
      assert.ok(backing.h > right.h)
      await key.up('a')
      await key.up('b')
      await key.down('s')
      await wait(() => window.aether.ride.state.backSpeed === 0)
      // Turn across the slope, then ride downhill without invoking recovery.
      await key.down('d')
      await wait(() => window.aether.ride.pose().grade < -0.12)
      await key.up('d')
      await key.up('s')
      await key.down('w')
      await wait(() => window.aether.ride.state.v > 2)
      const escape = await state()
      console.log('forward', escape)
      assert.equal(escape.hits, 0)
      assert.equal(escape.back, 0)
      assert.ok(Math.abs(escape.d) > 30)
      await key.up('w')
    } else {
      const start = await state()
      const client = await page.context().newCDPSession(page)
      const press = async (name) => {
        const box = await page.locator('.touch [data-do="' + name + '"]').boundingBox()
        assert.ok(box && box.x >= 0 && box.x + box.width <= 391 && box.y + box.height <= 845)
        await client.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
        })
      }
      const release = () =>
        client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await press('brake')
      await wait(() => window.aether.ride.state.v === 0)
      await release()
      const stopped = await state()
      await press('reverse')
      await wait(
        () =>
          window.aether.ride.state.backSpeed > 1 &&
          document.querySelector('#gear')?.textContent === 'R',
      )
      const moving = await state()
      await release()
      await wait(() => window.aether.ride.state.backSpeed === 0)
      const done = await state()
      console.log('touch', start.s, stopped.s, moving, done.s)
      assert.ok(done.s < stopped.s - 0.25)
      assert.equal(done.region, 0)
      await page.locator('#ui.ride').waitFor({ state: 'visible' })
    }
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
