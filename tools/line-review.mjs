// In-engine inspection cameras, in chassis metres. Keep lighting and surface shaders live.
import { preview } from 'vite'
import { chromium } from '@playwright/test'
import { newRun, saveJSON, hash } from './run-output.mjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const dir = newRun('atlas-lines')
const outDir = '.source/bench-build'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300))
  })
  await page.addInitScript(() =>
    localStorage.setItem(
      'aether-1',
      JSON.stringify({
        bike: 2,
        camera: 3,
        quality: 3,
        dynamic: false,
        scale: 1.25,
        shadow: 2,
        weather: 0,
        time: 16.5,
        rate: 0,
        paint: 3,
      }),
    ),
  )
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 60000 })
  await page.locator('[data-do=start]').click()
  await page.keyboard.press('p')
  await page.addStyleTag({ content: 'body > :not(canvas){display:none!important}' })
  await page.evaluate(() => {
    const { view, bike } = window.aether
    const update = view.update.bind(view)
    view.update = (...args) => {
      update(...args)
      const shot = window.inspection
      if (!shot?.eye) return
      const c = view.camera
      bike.chassis.localToWorld(c.position.fromArray(shot.eye))
      c.lookAt(bike.chassis.localToWorld(view.target.fromArray(shot.aim)))
      c.fov = shot.fov
      c.updateProjectionMatrix()
      c.updateMatrixWorld()
    }
  })
  const stats = []
  const barEye = [0.33, 1.46, -0.245],
    barAim = [0.104, 1.13, -0.47]
  const forkEye = [0.94, 0.54, -0.435],
    forkAim = [0.13, 0.545, -0.625]
  for (const [name, bar, fork, eye, aim, fov, hands] of [
    ['bars', 0, 0, null, null, null, true],
    ['lines', 0, 0, barEye, barAim, 32, false],
    ['left', -0.47, 0, barEye, barAim, 42, true],
    ['right', 0.47, 0, barEye, barAim, 42, true],
    ['frame', 0, 0, [0.68, 0.643, 0.292], [0.148, 0.656, 0.292], 32, false],
    ['rebound', 0, -0.043, forkEye, forkAim, 32, false],
    ['dive', 0, 0.078, forkEye, forkAim, 32, false],
  ]) {
    await page.evaluate(
      (shot) => {
        window.inspection = shot
        const { ride, view, menu } = window.aether
        Object.assign(ride.state, {
          s: 10,
          d: 1.5,
          v: 1.5,
          gear: 1,
          acc: 0,
          bar: shot.bar,
          lean: 0,
          heading: 0,
          gas: 0,
          frontBrake: +!!shot.bar,
          fork: shot.fork,
          clock: 0,
        })
        ride.shiftDelay = shot.bar ? 0.09 : 0
        Object.assign(menu, { mode: shot.eye ? 'photo' : 'pause', hideRider: !shot.hands })
        view.instant = true
      },
      { bar, fork, eye, aim, fov, hands },
    )
    await page.waitForTimeout(name === 'bars' ? 900 : 400)
    await page.screenshot({ path: dir + name + '.jpg', quality: 96 })
    stats.push(
      await page.evaluate((name) => {
        const { bike } = window.aether
        const mesh = bike.model.getObjectByName('hydraulics')
        return { name, weights: mesh?.morphTargetInfluences, grip: bike.pilot.gripError }
      }, name),
    )
  }
  saveJSON(dir + 'review.json', {
    stats,
    errors,
    sha256: hash(readFileSync(outDir + '/assets/atlas.glb')),
  })
  assert.deepEqual(errors, [])
  if (!process.argv.includes('--baseline')) {
    for (const [name, index] of [
      ['left', 0],
      ['right', 2],
      ['rebound', 6],
      ['dive', 4],
    ]) {
      const r = stats.find((s) => s.name === name)
      assert.ok(r.weights?.[index] > 0.99, JSON.stringify(r))
      assert.ok(r.grip < 0.002)
    }
  }
  console.log('Atlas controls', stats.length, 'views')
} finally {
  await browser.close()
  await server.close()
}
