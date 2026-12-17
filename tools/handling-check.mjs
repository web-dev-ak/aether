import { startOnRoad } from './start-on-road.mjs'
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import assert from 'node:assert/strict'
import { newRun, saveJSON } from './run-output.mjs'

const dir = newRun('handling')
const server = await preview({
  build: { outDir: '.source/bench-build' },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await launchChromium()
const errors = [],
  report = { errors }
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 400))
  })
  await page.addInitScript(() =>
    localStorage.setItem(
      'aether-1',
      JSON.stringify({
        quality: 2,
        shadow: 2,
        scale: 1,
        dynamic: false,
        limit: 60,
        time: 14,
        rate: 0,
        camera: 1,
        weather: 0,
      }),
    ),
  )
  const wait = (fn) => page.waitForFunction(fn, null, { timeout: 15000 })
  const shot = (name) => page.screenshot({ path: dir + name + '.jpg', quality: 94 })
  const key = page.keyboard
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 60000 })
  await startOnRoad(page, 'keyboard')
  await key.down('s')
  await wait(() => window.aether.ride.state.v === 0)
  await key.down('w')
  await wait(() => window.aether.ride.state.burnout > 0.97)
  await page.waitForTimeout(1150)
  report.burn = await page.evaluate(() => {
    const { s, d, v, wheelF, wheelR, gear, rpm } = window.aether.ride.state
    return {
      s,
      d,
      v,
      wheelF,
      wheelR,
      gear,
      rpm,
      indicator: document.querySelector('#auto').textContent,
    }
  })
  await shot('burnout')
  assert.equal(report.burn.v, 0)
  assert.equal(report.burn.wheelF, 0)
  assert.ok(report.burn.wheelR > 8)
  assert.equal(report.burn.indicator, 'Burnout')
  await key.up('s')
  await wait(() => window.aether.ride.state.v > 13)
  await key.down('a')
  await key.down('Space')
  await wait(() => document.querySelector('#auto').textContent === 'Drifting')
  await wait(() => {
    const { v, side } = window.aether.ride.state
    return side > v * 0.12
  })
  report.slide = await page.evaluate(() => {
    const { v, d, lean, side, bar, drift } = window.aether.ride.state
    return { v, d, lean, side, bar, drift }
  })
  await shot('drift')
  await key.up('Space')
  await key.up('a')
  await key.up('w')
  await wait(
    () =>
      Math.abs(window.aether.ride.state.drift) < 0.01 && Math.abs(window.aether.ride.state.side) < 0.8,
  )
  await key.press('r')
  await wait(() => !window.aether.ride.offRoad && window.aether.ride.state.v === 0)
  await key.press('Escape')
  await page.addStyleTag({ content: 'body > :not(canvas){display:none!important}' })
  await page.evaluate(() => {
    window.aether.ride.state.s = 1840
  })
  await wait(() => window.aether.world.last === 7 && !window.aether.world.pending.size)
  report.lighting = []
  for (const s of [1852, 1864, 1873, 1884, 1894, 1936, 1978, 1999, 2008, 2020]) {
    await page.evaluate((s) => {
      window.aether.ride.state.s = s
      window.aether.view.instant = true
    }, s)
    await page.waitForTimeout(250)
    report.lighting.push(
      await page.evaluate(() => {
        const { ride, atm, bike } = window.aether
        return {
          s: ride.state.s,
          key: atm.key.intensity,
          fill: atm.fill.intensity,
          headlight: bike.headlight.intensity,
        }
      }),
    )
    if ([1852, 1864, 1884, 1936, 1999, 2020].includes(s)) await shot('tunnel-' + s)
  }
  const keys = report.lighting.map((r) => r.key)
  assert.ok(keys[0] > keys[1] && keys[1] > keys[2] && keys[2] > keys[3] && keys[3] > keys[4])
  assert.ok(keys[6] < keys[7] && keys[7] < keys[8] && keys[8] < keys[9])
  const lights = report.lighting.map((r) => r.headlight)
  assert.ok(
    lights[0] < lights[1] && lights[1] < lights[2] && lights[2] < lights[3] && lights[3] < lights[4],
  )
  assert.ok(lights[6] > lights[7] && lights[7] > lights[8] && lights[8] > lights[9])
  await page.close()
  const phone = await browser.newPage({
    viewport: { width: 360, height: 780 },
    isMobile: true,
    hasTouch: true,
  })
  phone.on('pageerror', (e) => errors.push(e.message))
  await phone.goto(server.resolvedUrls.local[0])
  await phone.locator('#loading').waitFor({ state: 'detached', timeout: 60000 })
  await startOnRoad(phone, 'touch')
  const cdp = await phone.context().newCDPSession(phone)
  const press = async (...ids) => {
    const touchPoints = await Promise.all(
      ids.map(async (id, index) => {
        const box = await phone.locator('.touch [data-do=' + id + ']').boundingBox()
        assert.ok(box && box.x >= 0 && box.x + box.width <= 360)
        return { x: box.x + box.width / 2, y: box.y + box.height / 2, id: index + 1 }
      }),
    )
    await cdp.send('Input.dispatchTouchEvent', {
      type: ids.length ? 'touchStart' : 'touchEnd',
      touchPoints,
    })
  }
  await press('brake', 'gas')
  await phone.waitForFunction(() => window.aether.ride.state.burnout > 0.95)
  await phone.screenshot({ path: dir + 'touch.jpg', quality: 92 })
  await press()
  await press('gas')
  await phone.waitForFunction(() => window.aether.ride.state.v > 12)
  await press()
  await press('right', 'rear')
  await phone.waitForFunction(() => window.aether.ride.state.drift > 0.9)
  await press()
  await phone.waitForFunction(() => window.aether.ride.state.drift < 0.01)
  report.touch = true
  assert.deepEqual(errors, [])
  console.log(JSON.stringify(report))
} finally {
  saveJSON(dir + 'handling.json', report)
  await browser.close()
  await server.close()
}
