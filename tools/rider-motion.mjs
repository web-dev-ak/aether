// A live ride through the benchmark build, following the bike with the
// game's photo camera. Only the inspection camera is scripted.
import { startOnRoad } from './start-on-road.mjs'
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import assert from 'node:assert/strict'
import { newRun, saveJSON } from './run-output.mjs'
const dir = newRun('rider-motion')
const server = await preview({
  build: { outDir: '.source/bench-build' },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await launchChromium()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 750))
  })
  await page.addInitScript(() =>
    localStorage.setItem(
      'aether-1',
      JSON.stringify({
        bike: 2,
        camera: 1,
        biome: 0,
        weather: 0,
        time: 16.7,
        rate: 0,
        paint: 3,
        cruise: 121,
        scale: 1,
        dynamic: false,
        quality: 3,
        shadow: 2,
        limit: 60,
        panniers: false,
        blur: 0,
      }),
    ),
  )
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 60000 })
  await startOnRoad(page, 'keyboard')
  await page.keyboard.press('f')
  await page.waitForFunction(() => window.aether.ride.state.v > 14, null, { timeout: 18000 })
  const download = page.waitForEvent('download')
  const stats = await page.evaluate(async () => {
    const { view, renderer, bike, ride } = window.aether
    const hood = bike.pilot.parts.find((o) => o.material.name === 'Hood')
    const original = view.update.bind(view)
    const stream = renderer.domElement.captureStream(30)
    const mimeType = ['video/mp4;codecs=avc1.42001f', 'video/webm;codecs=vp9', 'video/webm'].find(
      (m) => MediaRecorder.isTypeSupported(m),
    )
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 7200000 })
    const chunks = [],
      samples = []
    recorder.ondataavailable = (e) => chunks.push(e.data)
    const stopped = new Promise((resolve, reject) => {
      recorder.onstop = resolve
      recorder.onerror = () => reject(new Error('Recorder failed'))
    })
    const start = ride.state.clock + 0.45
    const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, t)))
    view.instant = true
    view.update = (r, b, dt) => {
      const t = r.state.clock - start
      const pan = ease(t / 6.7),
        zoom = ease(t / 4.25) - ease((t - 5.45) / 3.55)
      view.yaw = 0.76 + 2.32 - 2.58 * pan
      view.pitch = 0.17 + 0.21 * zoom
      view.lift = 0.235 + 0.348 * zoom
      view.zoom = 0.762 - 0.336 * zoom
      original(r, b, dt, 'photo', false)
      if (t >= 0 && recorder.state === 'recording') {
        samples.push([t, r.state.s, r.state.v, ...hood.morphTargetInfluences])
      }
    }
    await new Promise((resolve) => {
      const watch = () => {
        const t = ride.state.clock - start
        if (t >= 0 && recorder.state === 'inactive') recorder.start()
        if (t >= 9.25) {
          recorder.stop()
          resolve()
        } else requestAnimationFrame(watch)
      }
      requestAnimationFrame(watch)
    })
    await stopped
    stream.getTracks().forEach((t) => t.stop())
    view.update = original
    const url = URL.createObjectURL(new Blob(chunks, { type: mimeType }))
    const video = document.createElement('video')
    video.src = url
    video.muted = true
    await video.play()
    await new Promise((resolve) => video.requestVideoFrameCallback(resolve))
    video.pause()
    const link = document.createElement('a')
    link.download = 'rider.' + (mimeType.includes('mp4') ? 'mp4' : 'webm')
    link.href = url
    link.click()
    return {
      mimeType,
      width: video.videoWidth,
      height: video.videoHeight,
      collisions: ride.collisions,
      samples,
    }
  })
  const clip = await download
  await clip.saveAs(dir + clip.suggestedFilename())
  saveJSON(dir + 'motion.json', stats)
  assert.deepEqual(errors, [])
  assert.equal(stats.width, 1280)
  assert.equal(stats.height, 720)
  assert.equal(stats.collisions, 0)
  assert(stats.samples.length > 180)
  for (const i of [3, 4, 5, 6]) {
    const values = stats.samples.map((row) => row[i])
    assert(Math.max(...values) - Math.min(...values) > 0.015, 'Static shape ' + i)
  }
  console.log(
    clip.suggestedFilename(),
    stats.samples.length,
    stats.samples[0],
    stats.samples.at(-1),
  )
} finally {
  await browser.close()
  await server.close()
}
