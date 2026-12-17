import { startOnRoad } from './start-on-road.mjs'
import { newRun } from './run-output.mjs'
const outputDir = newRun('play')
import { launchChromium } from './browser-launch.mjs'
const browser = await launchChromium({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message.slice(0, 1200))
})
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
  if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 1800))
})
const wait = (t) => page.waitForTimeout(t)
const shot = async (name, t = 750) => {
  await wait(t)
  await page.screenshot({ path: outputDir + name + '.jpg', quality: 91 })
}
const click = async (id) => page.locator('[data-do="' + id + '"]').click({ timeout: 3500 })
const press = (key) => page.keyboard.press(key)
const metrics = () =>
  page.evaluate(() => {
    const a = window.aether
    return a
      ? {
          ...a.metrics(),
          ...a.renderer.info.render,
          m: a.ride.state,
          mode: a.menu.mode,
          mem: a.renderer.info.memory,
          chunks: a.world.chunks.size,
        }
      : document.body.innerText
  })
try {
  await page.goto(process.env.URL || 'http://127.0.0.1:5180/', { waitUntil: 'domcontentloaded' })
  await page
    .locator('#loading')
    .waitFor({ state: 'detached', timeout: 23000 })
    .catch(() => {})
  console.log(await metrics())
  await shot('menu')
  if (process.argv[2] !== 'menu') {
    await startOnRoad(page)
    await press('f')
    await shot('ride', 3200)
    console.log(await metrics())
    await press('c')
    await shot('close')
    await press('c')
    await shot('rider')
    await press('g')
    await shot('garage')
    await click('next')
    await shot('spectre-game')
    await press('Escape')
    await press('m')
    await shot('settings')
  }
} finally {
  await browser.close()
}
if (errors.length) process.exitCode = 1
