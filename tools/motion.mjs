import { newRun } from './run-output.mjs'
const outputDir = newRun('motion')
// Record the real game canvas and the in-game audio bus using the browser.
// Runs in a temporary Playwright profile and leaves player saves alone.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
try {
  await page.goto('http://127.0.0.1:5180/')
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 28000 })
  await page.locator('[data-do="start"]').click()
  await page.keyboard.press('r')
  await page.evaluate(() => {
    const { ride, view } = window.aether
    Object.assign(ride.c, {
      camera: 0,
      distance: 0.818,
      height: 0.39,
      fov: 39,
      cruise: 125,
      style: 2,
      dynamic: false,
      blur: 0.29,
    })
    view.yaw = -1.46
    view.instant = true
  })
  await page.waitForTimeout(1400)
  await page.evaluate(() => {
    const { ride, view, sound, renderer } = window.aether
    const stream = renderer.domElement.captureStream(30)
    const audio = sound.ctx.createMediaStreamDestination()
    sound.output.connect(audio)
    stream.addTrack(audio.stream.getAudioTracks()[0])
    const recorder = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp8,opus',
      videoBitsPerSecond: 7500000,
    })
    const blobs = []
    recorder.ondataavailable = (e) => {
      if (e.data.size) blobs.push(e.data)
    }
    recorder.onstop = () => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob(blobs, { type: 'video/webm' }))
      a.download = 'AETHER-ride.webm'
      a.click()
    }
    const start = performance.now()
    const ease = (x) => {
      const t = Math.min(1, Math.max(0, x))
      return t * t * (3 - 2 * t)
    }
    window.telemetry = { maxLean: 0, maxSpeed: 0, poses: 0, largestGripError: 0 }
    const data = window.telemetry
    function move(time) {
      const t = (time - start) / 1000
      view.yaw = -1.46 + 1.8 * ease((t - 1.5) / 6) - 1.72 * ease((t - 9) / 5.6)
      ride.c.distance = 0.818 - 0.046 * Math.sin(Math.PI * ease((t - 1) / 14))
      ride.c.height = 0.39 + 0.39 * Math.sin(Math.PI * ease((t - 1) / 14))
      data.maxLean = Math.max(Math.abs(ride.state.lean), data.maxLean)
      data.maxSpeed = Math.max(ride.state.v, data.maxSpeed)
      data.poses++
      data.largestGripError = Math.max(data.largestGripError, window.aether.bike.pilot.gripError)
      if (t < 16.8) requestAnimationFrame(move)
      else recorder.stop()
    }
    recorder.start()
    requestAnimationFrame(move)
  })
  const download = page.waitForEvent('download', { timeout: 30000 })
  await page.waitForTimeout(880)
  await page.keyboard.press('f')
  await page.waitForTimeout(11100)
  await page.keyboard.down('s')
  const file = await download
  await page.keyboard.up('s')
  await file.saveAs(outputDir + 'AETHER-ride.webm')
  const data = await page.evaluate(() => ({
    ...window.telemetry,
    finalSpeed: window.aether.ride.state.v,
    collisions: window.aether.ride.collisions,
  }))
  console.log(data, errors)
  assert.equal(data.collisions, 0)
  assert(data.maxLean > 0.2 && data.maxSpeed > 18 && data.finalSpeed < 0.02)
  assert.equal(errors.length, 0)
} finally {
  await browser.close()
}
