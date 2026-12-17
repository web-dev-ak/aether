import { startOnRoad } from './start-on-road.mjs'
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import { gzipSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { newRun, identify, inventory, saveJSON } from './run-output.mjs'
import { observe } from './observe-ride.mjs'
import { checkMotion } from './verify-bike-motion.mjs'

const dir = newRun('bike-motion')
const outDir = '.source/bench-build'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
const browser = await launchChromium()
const errors = [],
  results = {}
try {
  saveJSON(dir + 'manifest.json', {
    ...identify(),
    browser: browser.version(),
    build: inventory(outDir),
  })
  for (const [camera, scene] of [
    [1, 'R2'],
    [2, 'R3'],
    [4, 'R8'],
  ])
    for (const active of [true, false]) {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
      const label = scene + (active ? '-motion' : '-off')
      page.on('pageerror', (e) => {
        console.error(e.message)
        errors.push(e.message)
      })
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      try {
        const settings = {
          bike: 0,
          camera,
          quality: 2,
          shadow: 2,
          limit: 60,
          dynamic: false,
          scale: 1,
          cruise: 152,
          style: 2,
          ...(active ? {} : { speedFov: 0, reducedMotion: true, blur: 0 }),
        }
        await page.addInitScript(
          (c) => localStorage.setItem('aether-1', JSON.stringify(c)),
          settings,
        )
        await page.goto(server.resolvedUrls.local[0])
        await page.locator('#loading').waitFor({ state: 'detached', timeout: 60000 })
        await page.waitForFunction(
          () => !!window.aether?.probe && !window.aether.world.pending.size,
        )
        await page.evaluate(observe, { straight: false, count: 1, motion: true })
        // Read the final rendered frame after the timing window closes. No pixel
        // readbacks or screenshots during the crossing or on the approach.
        await page.evaluate(() => {
          const { probe, renderer } = window.aether
          const finish = probe.finish
          probe.finish = (...args) => {
            finish(...args)
            if (window.completed && !window.still)
              window.still = renderer.domElement.toDataURL('image/jpeg', 0.96)
          }
        })
        await startOnRoad(page, 'keyboard')
        await page.waitForFunction(() => window.still, null, { timeout: 45000 })
        const { capture, still } = await page.evaluate(() => ({
          capture: window.capture,
          still: window.still,
        }))
        writeFileSync(dir + label + '.json.gz', gzipSync(JSON.stringify(capture)), { flag: 'wx' })
        writeFileSync(dir + label + '.jpg', Buffer.from(still.split(',')[1], 'base64'), {
          flag: 'wx',
        })
        if (errors.length) throw Error(errors.join('\n'))
        const result = (results[label] = checkMotion(capture, camera, active))
        console.log(
          label,
          result.frames,
          result.error,
          'px',
          result.height,
          'm',
          result.worst,
          'ms',
        )
      } finally {
        await page.close()
      }
    }
  saveJSON(dir + 'summary.json', results)
} finally {
  saveJSON(dir + 'errors.json', errors)
  await browser.close()
  await server.close()
}
