import { startOnRoad } from './start-on-road.mjs'
import { newRun } from './run-output.mjs'
const outputDir = newRun('fjord')
// Real-time local capture, including the actual motor and environmental mix.
import { launchChromium } from './browser-launch.mjs'
import assert from 'node:assert/strict'
const alpine = process.argv.includes('--alpine')
const fileName = alpine ? 'Alpine-Pass.webm' : 'Fjord-Road.webm'
const browser = await launchChromium()
const page = await browser.newPage({ viewport: { width: 1280, height: 768 }, acceptDownloads: true })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
try {
  await page.addInitScript(() =>
    localStorage.setItem(
      'aether-1',
      JSON.stringify({ dynamic: false, limit: 60, quality: 2, cruise: 108, style: 2 }),
    ),
  )
  await page.goto('http://127.0.0.1:5180/' + (alpine ? '' : '?ride=fjord'))
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 40000 })
  await startOnRoad(page, 'keyboard')
  await page.keyboard.press('r')
  await page.waitForFunction(() => window.aether.sound.mode === 'worklet')
  if (alpine)
    await page.evaluate(() => {
      window.aether.view.yaw = -0.965
      window.aether.view.pitch = -0.06
    })
  await page.waitForTimeout(1650)
  const download = page.waitForEvent('download', { timeout: 43000 })
  const report = await page.evaluate(
    async ({ alpine, fileName }) => {
      const { renderer, sound, ride, view, metrics } = window.aether
      const stream = renderer.domElement.captureStream(60)
      const output = sound.ctx.createMediaStreamDestination()
      sound.output.connect(output)
      stream.addTrack(output.stream.getAudioTracks()[0])
      const recorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp8,opus',
        videoBitsPerSecond: 12300000,
      })
      const parts = []
      recorder.ondataavailable = (e) => parts.push(e.data)
      recorder.onstop = () => {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob(parts, { type: recorder.mimeType }))
        a.download = fileName
        a.click()
      }
      const ease = (v) => {
        const x = Math.min(1, Math.max(0, v))
        return x * x * (3 - 2 * x)
      }
      const start = performance.now(),
        first = metrics().frame
      recorder.start()
      await new Promise((resolve) => {
        let rolling = false
        function run(t) {
          const time = (t - start) * 0.001
          if (time > 1.1 && !rolling) {
            ride.state.auto = true
            rolling = true
          }
          if (alpine) {
            view.yaw =
              -0.965 * (1 - ease((time - 1.45) / 4.95)) -
              0.43 * (ease((time - 10) / 1.86) - ease((time - 12) / 2.15))
            view.pitch = -0.06 * (1 - ease(time / 5.5))
          } else view.yaw = -0.49 * (ease((time - 8) / 2.25) - ease((time - 12) / 2.65))
          if (time < 19.6) requestAnimationFrame(run)
          else resolve()
        }
        requestAnimationFrame(run)
      })
      recorder.stop()
      return {
        km: ride.state.km,
        collisions: ride.collisions,
        frames: metrics().frame - first,
        gears: ride.state.gear,
        voice: sound.input.voice,
      }
    },
    { alpine, fileName },
  )
  const file = await download
  await file.saveAs(outputDir + fileName)
  console.log(report, errors)
  assert.equal(errors.length, 0)
  assert(report.km > 0.2 && (alpine || report.voice === 6) && report.collisions === 0)
} finally {
  await browser.close()
}
