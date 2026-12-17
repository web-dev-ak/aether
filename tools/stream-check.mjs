import { startOnRoad } from './start-on-road.mjs'
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import assert from 'node:assert/strict'
import { newRun, saveJSON, inventory } from './run-output.mjs'
const folder = newRun('streaming')
const server = await preview({
  build: { outDir: '.source/bench-build' },
  preview: { host: '127.0.0.1', port: 0 },
})
const results = []
const errors = []
let browser
try {
  browser = await launchChromium()
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 60000 })
  if (process.argv.includes('--legacy-panel'))
    await page.addStyleTag({ content: '.panel {background:#111617df;backdrop-filter:blur(25px)}' })
  await startOnRoad(page, 'keyboard')
  await page.keyboard.press('f')
  await page.waitForFunction(() => window.aether?.ride.state.v > 12, null, { timeout: 20000 })
  for (const [relocate, delay] of [
    [false, 100],
    [false, 250],
    [true, 100],
    [true, 250],
  ]) {
    await page.waitForFunction(() => {
      const { world } = window.aether
      return world.pending.size === 0 && !world.rebuilding
    })
    if (!relocate) {
      await page.keyboard.press('m')
      await page.locator('input[data-key="width"]').waitFor()
      if (process.argv.includes('--preview-panel') && delay === 100) {
        await page.waitForTimeout(400)
        await page.screenshot({ path: folder + 'worlds.jpg', quality: 88 })
      }
    }
    const result = await page.evaluate(
      async ({ delay, relocate }) => {
        const { ride, probe, world, metrics } = window.aether
        const before = { ...ride.state }
        const initialWidth = ride.c.width
        const target = relocate ? initialWidth : delay === 100 ? 8.6 : 8.2
        const old = world.chunks
        const previous = world.worker.onmessage
        const queue = []
        const gaps = []
        const frames = []
        let begin, raf
        probe.begin = (t) => {
          begin = performance.now()
          raf = t
        }
        let skipped = 0,
          hiddenDistance = 0,
          hiddenTicks = 0,
          lastKm = before.km,
          lastClock = before.clock,
          drawn = 0,
          mixed = 0,
          activated = -1,
          resumed = 0,
          lastDraw
        const start = performance.now()
        world.worker.onmessage = (e) => queue.push(e)
        probe.finish = (submitted) => {
          if (!submitted) {
            skipped++
            hiddenDistance = Math.max(hiddenDistance, 1000 * (ride.state.km - lastKm))
            hiddenTicks = Math.max(hiddenTicks, Math.round((ride.state.clock - lastClock) * 120))
            return
          }
          const now = performance.now()
          if (lastDraw) gaps.push(now - lastDraw)
          frames.push({
            at: now - start,
            cpu: now - begin,
            callbackLag: begin - raf,
            gap: lastDraw ? now - lastDraw : null,
            old: world.chunks === old,
          })
          if (!drawn) resumed = 1000 * (ride.state.km - before.km)
          lastDraw = now
          lastKm = ride.state.km
          lastClock = ride.state.clock
          drawn++
          if (world.chunks !== old && activated === -1) activated = drawn
          if (
            ride.c.width !== (world.chunks === old ? initialWidth : target) ||
            world.width.value !== ride.c.width * 0.5 ||
            world.origin !== metrics().origin ||
            !world.chunks.has(world.last) ||
            !world.chunks.has(world.last - 1)
          )
            mixed++
        }
        if (relocate) {
          // A restored trip cannot use the old terrain. Force the cold path.
          world.reset(ride.c, true)
        } else {
          // Submit the real Worlds form and resume before the worker can reply.
          const width = document.querySelector('input[data-key="width"]')
          width.value = String(target)
          width.dispatchEvent(new Event('change', { bubbles: true }))
          document.querySelector('button[data-do="back"].primary').click()
        }
        await new Promise((resolve) => setTimeout(resolve, delay))
        const heldMs = performance.now() - start
        const heldFrames = drawn
        const heldDistance = 1000 * (ride.state.km - before.km)
        world.worker.onmessage = previous
        for (const event of queue) previous.call(world.worker, event)
        await new Promise((resolve, reject) => {
          function check() {
            if (activated > 0 && drawn >= activated + 6) resolve()
            else if (performance.now() - start > 15000) reject(Error('No completed terrain change'))
            else requestAnimationFrame(check)
          }
          check()
        })
        probe.begin = probe.finish = () => {}
        return {
          delay,
          relocate,
          heldFrames,
          heldDistance,
          mixed,
          activated,
          drawn,
          frames,
          maxDrawGapMs: Math.max(...gaps),
          oldWidth: initialWidth,
          newWidth: ride.c.width,
          target,
          heldMs,
          skipped,
          hiddenDistance,
          hiddenTicks,
          resumeDistance: resumed,
          speed: before.v,
          collisions: ride.collisions,
          auto: ride.state.auto,
        }
      },
      { delay, relocate },
    )
    results.push(result)
    const { frames, ...summary } = result
    console.log(
      summary,
      frames.find((f) => f.gap === result.maxDrawGapMs),
    )
    await page.waitForTimeout(750)
  }
  if (!process.argv.includes('--observe')) {
    assert.deepEqual(errors, [])
    for (const r of results) {
      assert(r.auto && !r.collisions)
      assert.equal(r.mixed, 0)
      assert.equal(r.newWidth, r.target)
      assert.equal(r.hiddenTicks, 0)
      assert.equal(r.hiddenDistance, 0)
      if (r.relocate) {
        assert(r.skipped > 0)
        assert.equal(r.heldDistance, 0)
        assert(r.resumeDistance > 0 && r.resumeDistance < r.speed * 0.05)
      } else {
        assert.equal(r.skipped, 0)
        assert(r.heldFrames > 0 && r.heldDistance > 0)
        assert(r.activated > r.heldFrames)
      }
    }
  }
} finally {
  saveJSON(folder + 'streaming.json', {
    results,
    errors,
    legacyPanel: process.argv.includes('--legacy-panel'),
    previewPanel: process.argv.includes('--preview-panel'),
    build: inventory('.source/bench-build')['index.html'],
  })
  await browser?.close()
  await server.close()
}
