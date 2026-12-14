import { newRun } from './run-output.mjs'
const outputDir = newRun('stability')
// Repeatable moving-camera check in a fresh Edge profile at the recorded viewport.
import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import fs from 'node:fs'
import { preview } from 'vite'
const server = process.argv.includes('--preview')
  ? await preview({
      build: { outDir: '.source/bench-build' },
      preview: { host: '127.0.0.1', port: 0 },
    })
  : null
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
const page = await browser.newPage({ viewport: { width: 1920, height: 911 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const before = process.argv.includes('--before')
const high = process.argv.includes('--high')
const dynamic = high || process.argv.includes('--adaptive')
const label = before ? 'before' : high ? 'high' : dynamic ? 'adaptive' : 'fixed'
try {
  await page.addInitScript(
    ({ dynamic, high }) =>
      localStorage.setItem(
        'aether-1',
        JSON.stringify({
          quality: high ? 2 : 4,
          shadow: high ? 2 : 3,
          scale: high ? 1 : 1.28,
          density: high ? 1 : 1.5,
          stats: true,
          dynamic,
          camera: 0,
          limit: 60,
          hills: 0,
          bends: 0,
          cruise: 94,
          style: 1,
          film: true,
        }),
      ),
    { dynamic, high },
  )
  await page.goto(server?.resolvedUrls.local[0] ?? 'http://127.0.0.1:5180/')
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 40000 })
  await page.locator('[data-do=start]').click()
  await page.keyboard.press('f')
  await page.evaluate(() => {
    const { view, ride } = window.aether
    view.yaw = Math.PI / 2
    view.pitch = -0.31
    view.instant = true
    Object.assign(ride.state, { s: 80, v: 26, wheelF: 26, wheelR: 26, gear: 3 })
  })
  await page.waitForTimeout(1750)
  const result = await page.evaluate(async () => {
    const { view, bike, ride, renderer, metrics } = window.aether
    const x = [],
      gaps = [],
      sizes = new Set(),
      start = performance.now()
    let last = metrics().frame,
      t0,
      lastZ,
      minHeight = Infinity
    await new Promise((resolve) => {
      function sample(t) {
        if (metrics().frame !== last) {
          const p = bike.root.position.clone()
          minHeight = Math.min(minHeight, view.camera.position.y - p.y)
          p.y += 0.75
          p.project(view.camera)
          x.push(((p.x + 1) * innerWidth) / 2)
          if (t0) gaps.push(t - t0)
          t0 = t
          last = metrics().frame
          lastZ = bike.root.position.z
          sizes.add(renderer.domElement.width + 'x' + renderer.domElement.height)
        }
        if (t - start < 6500) requestAnimationFrame(sample)
        else resolve()
      }
      requestAnimationFrame(sample)
    })
    const sorted = gaps.slice().sort((a, b) => a - b)
    return {
      samples: x.length,
      minHeight,
      spreadPx: Math.max(...x) - Math.min(...x),
      maxJumpPx: Math.max(...x.slice(1).map((v, i) => Math.abs(v - x[i]))),
      meanFps: (1000 * gaps.length) / gaps.reduce((s, t) => s + t, 0),
      p95ms: sorted[Math.floor(gaps.length * 0.95)],
      worstMs: sorted.at(-1),
      sizes: [...sizes],
      triangles: renderer.info.render.triangles,
      reduced: metrics().reduced,
      s: ride.state.s,
      lastZ,
    }
  })
  await page.screenshot({ path: outputDir + 'side-v2.5-' + label + '.jpg', quality: 88 })
  console.log(label, result, errors)
  fs.writeFileSync(
    outputDir + 'stability-v2.5-' + label + '.json',
    JSON.stringify({ result, errors }, null, 2),
  )
  assert.equal(errors.length, 0)
  if (!before) {
    assert(result.samples > 10 && result.s > 170)
    assert(result.spreadPx < 2)
    assert(result.minHeight > 1.2)
  }
} finally {
  await browser.close()
  await server?.close()
}
