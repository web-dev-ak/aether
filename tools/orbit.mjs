import { newRun } from './run-output.mjs'
const outputDir = newRun('orbit')
// Exercise the recorded low side orbit, both direction changes and a chunk seam.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
const page = await browser.newPage({ viewport: { width: 1920, height: 911 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
try {
  await page.addInitScript(() =>
    localStorage.setItem(
      'aether-1',
      JSON.stringify({
        quality: 4,
        shadow: 3,
        scale: 1.28,
        density: 1.5,
        stats: true,
        dynamic: true,
        camera: 0,
        limit: 60,
        cruise: 104,
        style: 2,
        film: true,
        hud: 2,
      }),
    ),
  )
  await page.goto('http://127.0.0.1:5180/')
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 40000 })
  await page.locator('[data-do=start]').click()
  await page.keyboard.press('f')
  await page.evaluate(() => {
    const { view, ride, renderer } = window.aether
    window.clearedFrames = 0
    const original = renderer.render.bind(renderer)
    renderer.render = (scene, camera) => {
      original(scene, camera)
      if (!renderer.getRenderTarget()) window.drawnWidth = renderer.domElement.width
    }
    view.pitch = -0.34
    view.instant = true
    Object.assign(ride.state, { s: 35, v: 27, wheelF: 27, wheelR: 27, gear: 3 })
  })
  await page.waitForTimeout(2000)
  await page.evaluate(() => {
    const { view, ride, bike, renderer, metrics } = window.aether
    const t0 = performance.now()
    let tick = metrics().frame
    window.observations = []
    window.done = false
    const frame = (now) => {
      const t = (now - t0) / 1000
      const u = Math.min(t / 12, 1)
      view.yaw = u * Math.PI * 2
      view.pitch = -0.34 + 0.86 * Math.max(0, Math.min(1, (t - 6) / 4))
      if (metrics().frame !== tick) {
        if (window.drawnWidth !== renderer.domElement.width) window.clearedFrames++
        const point = bike.root.position.clone()
        const height = view.camera.position.y - point.y
        point.y += 0.78
        point.project(view.camera)
        window.observations.push([
          now,
          point.x * innerWidth * 0.5,
          point.y * innerHeight * 0.5,
          height,
          ride.state.s,
          renderer.domElement.width,
          metrics().origin,
        ])
        tick = metrics().frame
      }
      if (t < 12.1) requestAnimationFrame(frame)
      else window.done = true
    }
    requestAnimationFrame(frame)
  })
  const pictures = []
  for (const [name, at] of [
    ['right', 3000],
    ['front', 6000],
    ['left', 9000],
    ['back', 11900],
  ]) {
    await page.waitForFunction(
      (ms) => window.done || window.observations.at(-1)?.[0] - window.observations[0]?.[0] >= ms,
      at,
      { polling: 40 },
    )
    pictures.push(await page.screenshot({ path: outputDir + 'orbit-v2.2-' + name + '.jpg', quality: 88 }))
  }
  await page.waitForFunction(() => window.done)
  for (const pic of pictures) {
    const { channels } = await sharp(pic)
      .extract({ left: 600, top: 210, width: 720, height: 500 })
      .stats()
    assert(channels[1].stdev > 8, 'A resize cleared the rendered view')
  }
  const data = await page.evaluate(() => window.observations)
  const diff = (col) => data.slice(1).map((f, i) => Math.abs(f[col] - data[i][col]))
  const gaps = diff(0).sort((a, b) => a - b)
  const summary = {
    frames: data.length,
    clearedFrames: await page.evaluate(() => window.clearedFrames),
    meanFps: (1000 * gaps.length) / (data.at(-1)[0] - data[0][0]),
    p95ms: gaps[Math.floor(gaps.length * 0.95)],
    maxMs: gaps.at(-1),
    peakHorizontalOffsetPx: Math.max(...data.map((p) => Math.abs(p[1]))),
    peakVerticalOffsetPx: Math.max(...data.map((p) => Math.abs(p[2]))),
    largestHorizontalJumpPx: Math.max(...diff(1)),
    originChanges: [...new Set(data.map((p) => p[6]))],
    widths: [...new Set(data.map((p) => p[5]))],
    errors,
  }
  console.log(summary)
  fs.writeFileSync(outputDir + 'orbit-v2.2.json', JSON.stringify(summary, null, 2))
  assert.equal(errors.length, 0)
  assert.equal(summary.clearedFrames, 0)
  assert(summary.peakHorizontalOffsetPx < 15)
  assert(summary.peakVerticalOffsetPx < 275)
  assert(summary.originChanges.length >= 2)
} finally {
  await browser.close()
}
