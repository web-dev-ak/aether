import { startOnRoad } from './start-on-road.mjs'
import { newRun } from './run-output.mjs'
const outputDir = newRun('offroad')
import { launchChromium } from './browser-launch.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'

const browser = await launchChromium()
const page = await browser.newPage({ viewport: { width: 1440, height: 850 } })
const errors = []
const samples = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const ready = () => page.locator('#loading').waitFor({ state: 'detached', timeout: 45000 })
const click = (id) =>
  page
    .locator('[data-do="' + id + '"]')
    .last()
    .click({ timeout: 4800 })
const wait = (fn) => page.waitForFunction(fn, null, { timeout: 8500 })
async function sample(label) {
  const status = await page.evaluate(() => {
    const { ride, bike, metrics } = window.aether
    const { s, d, km, v, heading } = ride.state
    const { x, y, z } = ride.pose()
    return {
      s,
      d,
      km,
      v,
      heading,
      height: y,
      collisions: ride.collisions,
      error: Math.hypot(
        x - bike.root.position.x,
        y + 0.001 - bike.root.position.y,
        z + metrics().origin - bike.root.position.z,
      ),
      fps: metrics().fps,
    }
  })
  console.log(label, status)
  samples.push({ label, ...status })
  return status
}
const shot = (name) => page.screenshot({ path: outputDir + 'offroad-' + name + '.jpg', quality: 94 })
const key = page.keyboard
try {
  await page.goto(process.env.URL || 'http://127.0.0.1:5180/')
  await ready()
  await startOnRoad(page, 'keyboard')
  await key.down('w')
  await key.down('d')
  await wait(() => window.aether.ride.state.d > 7)
  await key.up('d')
  await wait(() => window.aether.ride.state.d > 20)
  await key.up('w')
  await shot('meadow')
  await key.down('s')
  await wait(() => window.aether.ride.state.v === 0)
  await key.up('s')
  await page.waitForTimeout(400)
  const parked = await sample('Stopped off-road')
  assert(parked.d > 20 && parked.error < 0.02 && !parked.collisions)
  assert.equal(await page.locator('#place').textContent(), 'Off-road')
  await key.press('Escape')
  await click('menu')
  await page.reload()
  await ready()
  await click('resume')
  await page.waitForTimeout(1000)
  const loaded = await sample('Loaded off-road')
  assert(Math.abs(loaded.d - parked.d) < 0.02)
  assert(Math.abs(loaded.s - parked.s) < 0.02)
  await key.press('Escape')
  await click('recover')
  await wait(() => !window.aether.ride.offRoad && window.aether.menu.mode === 'ride')
  const returned = await sample('Recovered')
  assert.equal(returned.km, loaded.km)
  assert.equal(returned.v, 0)
  await key.down('w')
  await key.down('a')
  await wait(() => window.aether.ride.state.d < -8)
  await key.up('a')
  await key.up('w')
  await key.down('d')
  await wait(() => window.aether.ride.state.heading > 0.52)
  await key.up('d')
  const turn = await sample('Turning back toward the road')
  assert(turn.d < -9)
  await shot('return')
  await key.down('w')
  await wait(() => window.aether.ride.state.d > -3.5)
  await key.up('w')
  const rejoined = await sample('Manual re-entry')
  assert(rejoined.d < 4 && rejoined.v > 0 && rejoined.km > turn.km && !rejoined.collisions)
  await key.down('d')
  await key.down('w')
  await wait(() => window.aether.ride.state.d > 7)
  await key.up('d')
  await key.up('w')
  await key.press('f')
  await wait(
    () => window.aether.ride.state.auto && !window.aether.ride.offRoad && window.aether.ride.state.v > 5,
  )
  await sample('Auto-ride after rejoining')
  await page.close()
  const phone = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  })
  phone.on('pageerror', (e) => errors.push(e.message))
  await phone.goto(process.env.URL || 'http://127.0.0.1:5180/')
  await phone.locator('#loading').waitFor({ state: 'detached', timeout: 45000 })
  const tap = (id) =>
    phone
      .locator('[data-do="' + id + '"]')
      .last()
      .tap({ timeout: 6500 })
  await tap('start')
  // Keep both steering and throttle depressed with separate touch contacts.
  const cdp = await phone.context().newCDPSession(phone)
  const touchPoints = await Promise.all(
    ['right', 'gas'].map(async (id, index) => {
      const box = await phone.locator('.touch [data-do="' + id + '"]').boundingBox()
      assert(box)
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, id: index + 1 }
    }),
  )
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints })
  await phone.waitForFunction(() => window.aether.ride.state.d > 9, null, { timeout: 7500 })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await tap('pause')
  const touch = await phone.evaluate(() => {
    const { s, d, km } = window.aether.ride.state
    return { s, d, km }
  })
  assert(touch.d > 9)
  samples.push({ label: 'Touch steering', ...touch })
  await tap('recover')
  await phone.waitForFunction(() => window.aether.menu.mode === 'ride' && !window.aether.ride.offRoad)
  assert.equal(await phone.evaluate(() => window.aether.ride.state.km), touch.km)
  console.log('Touch steering and recovery passed', touch)
  assert.deepEqual(errors, [])
} finally {
  writeFileSync(outputDir + 'offroad.json', JSON.stringify({ samples, errors }, null, 2))
  await browser.close()
}
