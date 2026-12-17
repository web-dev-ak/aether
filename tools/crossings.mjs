import { startOnRoad } from './start-on-road.mjs'
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import { gzipSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { newRun, identify, inventory, saveJSON } from './run-output.mjs'
import { checkRide } from './crossing-report.mjs'

import { observe } from './observe-ride.mjs'

const straight = process.argv.includes('--straight')
const count = 20
const outDir = '.source/bench-build'
const dir = newRun('crossings')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
const browser = await launchChromium()
const errors = []
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const settings = {
    quality: 2,
    shadow: 2,
    camera: 0,
    dynamic: false,
    scale: 1,
    limit: 60,
    style: 2,
    cruise: 152,
    ...(straight && { bends: 0, hills: 0 }),
  }
  saveJSON(dir + 'manifest.json', {
    ...identify(),
    build: inventory(outDir),
    browser: browser.version(),
    straight,
    count,
    settings,
  })
  await page.addInitScript((c) => localStorage.setItem('aether-1', JSON.stringify(c)), settings)
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 60000 })
  await page.waitForFunction(() => !!window.aether?.probe && !window.aether.world.pending.size)
  await page.evaluate(observe, { straight, count })
  await startOnRoad(page, 'keyboard')
  for (let i = 0; i < 60 && !errors.length; i++) {
    const done = await page
      .waitForFunction(() => window.completed, null, { timeout: 10000 })
      .catch(() => false)
    if (done) break
    console.log('Frames, crossings, station', await page.evaluate(() => window.progress()))
  }
  if (errors.length) throw Error(errors.join('\n'))
  const trace = await page.evaluate(() => JSON.stringify(window.capture))
  if (!trace) throw Error('Ride incomplete')
  writeFileSync(dir + 'ride.json.gz', gzipSync(trace), { flag: 'wx' })
  const { stats } = checkRide(JSON.parse(trace), straight)
  saveJSON(dir + 'summary.json', stats)
  console.log(stats)
  await page.screenshot({ path: dir + 'finish.jpg', quality: 89 })
} finally {
  saveJSON(dir + 'errors.json', errors)
  await browser.close()
  await server.close()
}
