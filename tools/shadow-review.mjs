import { startOnRoad } from './start-on-road.mjs'
import sharp from 'sharp'
import { writeFileSync } from 'node:fs'
import { launchChromium } from './browser-launch.mjs'
import { preview } from 'vite'
import { newRun, saveJSON } from './run-output.mjs'
import assert from 'node:assert/strict'

import { surfaceReview } from './surface-review.mjs'
const surfaces = process.argv.includes('--surfaces')
const dir = newRun(surfaces ? 'surfaces' : 'shadows')
const browser = await launchChromium()
const server = await preview({
  build: { outDir: '.source/bench-build' },
  preview: { host: '127.0.0.1', port: 0 },
})
const errors = [],
  shots = [],
  runs = [],
  calibration = []
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && errors.length < 5) errors.push(m.text().slice(-1150))
  })
  await page.addInitScript(() =>
    localStorage.setItem(
      'aether-1',
      JSON.stringify({
        biome: 0,
        seed: 8347291,
        quality: 2,
        shadow: 2,
        scale: 1,
        dynamic: false,
        time: 17.7,
        weather: 0,
        rate: 0,
        limit: 60,
        bike: 2,
        camera: 1,
      }),
    ),
  )
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 60000 })
  await startOnRoad(page, 'keyboard')
  await page.keyboard.press('Escape')
  await page.addStyleTag({ content: 'body > :not(canvas){display:none!important}' })
  async function stage(s, time, camera, weather, d = 2.05, height = 1) {
    await page.evaluate(
      ({ s, time, camera, weather, d, height }) => {
        const { ride, atm, view, bike } = window.aether
        ride.recover()
        Object.assign(ride.state, { s, d, v: 0, auto: false })
        Object.assign(ride.c, { camera, height, weather, time })
        view.instant = true
        atm.time = 8
        // Let each dry run start clear of previous wet or snow fixtures.
        if (weather === 0) atm.wet = atm.snow = 0
        atm.update(100, view.camera, bike.root.position, s, true, false, d)
      },
      { s, time, camera, weather, d, height },
    )
    await page.waitForFunction(
      (s) => {
        const { world, menu } = window.aether
        return (
          menu.mode === 'pause' &&
          world.last === Math.floor(s / 256) &&
          world.nearDetailReady() &&
          !world.pending.size
        )
      },
      s,
      { timeout: 20000 },
    )
    await page.waitForTimeout(520)
  }
  await page.evaluate(() => {
    const { view, bike } = window.aether
    const update = view.update.bind(view)
    view.update = (...args) => {
      update(...args)
      const pose = window.pose
      if (!pose) return
      const camera = view.camera
      const local = (a) => bike.root.localToWorld(camera.position.clone().fromArray(a))
      camera.position.copy(local(pose.eye))
      camera.lookAt(local(pose.target))
      camera.fov = pose.fov
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
    }
  })
  if (surfaces) {
    await surfaceReview(page, dir, stage, shots, runs)
    assert.deepEqual(errors, [])
  } else await reviewShadows(page, stage)
} finally {
  saveJSON(dir + 'report.json', { shots, calibration, runs, errors })
  await browser.close()
  await server.close()
}

async function reviewShadows(page, stage) {
  for (const [name, s, time, weather, d, eye, target, fov, lean = 0] of [
    ['side', 0, 12, 0, 2, [3, 0.4, 1.2], [0, 0.56, 0], 31],
    ['low', 0, 17.7, 0, 2, [2.24, 0.68, 3.26], [0, 0.79, 0], 35],
    ['shade', 360, 17.7, 0, 2],
    ['rail', 94, 13, 0, 3, [0.7, 0.65, 2.85], [1, 0.57, -1.45], 41],
    ['forest', 353, 13, 0, 2, [1.5, 1.7, 3], [6, 1, -3], 48],
    ['lean', 252, 15, 3, 1, [2.7, 0.43, -1.46], [0, 0.54, 0], 31, 0.46],
    ['rain', 360, 17.7, 12, 2],
    ['portal', 1869, 12, 0, 2],
  ]) {
    await page.evaluate(({ eye, target, fov }) => (window.pose = eye ? { eye, target, fov } : null), {
      eye,
      target,
      fov,
    })
    await stage(s, time, 1, weather, d)
    await page.evaluate((lean) => {
      window.aether.ride.state.lean = lean
    }, lean)
    await page.waitForTimeout(350)
    const pose = await page.evaluate(() => {
      const { view, atm, renderer, bike } = window.aether
      return {
        eye: view.camera.position.toArray(),
        sun: atm.sun.toArray(),
        draws: renderer.info.render.calls,
        roll: bike.chassis.rotation.z,
      }
    })
    await page.screenshot({ path: dir + name + '.jpg', quality: 95 })
    shots.push({ name, s, time, weather, d, pose })
    assert.deepEqual(errors, [])
  }
  await page.evaluate(() => (window.pose = null))
  for (const [name, time, weather] of [
    ['noon', 12, 0],
    ['sunset', 17.7, 0],
    ['cloud', 12, 3],
  ]) {
    await stage(0, time, 1, weather)
    const { image, cards, spaces, exposure } = await page.evaluate(() => window.aether.lightStudy())
    const png = Buffer.from(image.split(',')[1], 'base64')
    writeFileSync(dir + name + '.png', png)
    assert.deepEqual(spaces, ['srgb', '', '', ''])
    const values = []
    for (const [x, y] of cards) {
      const { channels } = await sharp(
        await sharp(png)
          .extract({
            left: Math.floor(1600 * x) - 5,
            top: Math.floor(900 * y) - 5,
            width: 10,
            height: 10,
          })
          .png()
          .toBuffer(),
      ).stats()
      values.push(channels.slice(0, 3).map((c) => Math.round(c.mean)))
    }
    calibration.push({ name, time, weather, spaces, exposure, values })
    console.log(name, values)
    assert.ok(
      values.every((v, i) => !i || v.every((c, j) => c > values[i - 1][j])),
      'Lost reflectance steps',
    )
    assert.deepEqual(errors, [])
  }
  // Follow the live directional shadow projection, anchored to an
  // absolute world point. At fixed sun the phase should only change by
  // whole texels, even if the floating origin has shifted.
  for (const [bikeId, time] of [
    [2, 17.7],
    [0, 12],
    [1, 16],
    [3, 8],
    [4, 14],
    [5, 6.5],
  ]) {
    await page.evaluate((bikeId) => {
      const { ride, bike } = window.aether
      ride.c.bike = bikeId
      bike.select()
    }, bikeId)
    await stage(238, time, 1, 0)
    await page.evaluate(() => {
      const { ride } = window.aether
      Object.assign(ride.c, { cruise: 80, style: 3 })
      Object.assign(ride.state, { v: 80 / 3.6, auto: true, gear: 2 })
    })
    await page.keyboard.press('Escape')
    const run = await page.evaluate(async () => {
      const { atm, bike, world, ride, metrics } = window.aether
      const shadow = atm.key.shadow
      const start = performance.now()
      let phase,
        first,
        origin,
        samples = 0,
        drift = 0,
        spanMin = Infinity,
        spanMax = 0,
        updates = 0,
        version
      while (ride.state.s < 287 && performance.now() - start < 8000) {
        await new Promise(requestAnimationFrame)
        origin = metrics().origin
        first ??= origin
        const pos = bike.root.position.clone().set(0, 0, origin).applyMatrix4(shadow.matrix)
        const coords = [pos.x * shadow.mapSize.x, pos.y * shadow.mapSize.y]
        phase ??= coords
        for (const [i, p] of coords.entries()) {
          const delta = p - phase[i]
          drift = Math.max(drift, Math.abs(delta - Math.round(delta)))
        }
        const { x, y, z, w } = world.groundShade.wheels
        const span = Math.hypot(x - z, y - w)
        spanMin = Math.min(spanMin, span)
        spanMax = Math.max(spanMax, span)
        if (version !== world.groundShade.texture.version) updates++
        version = world.groundShade.texture.version
        samples++
      }
      return {
        samples,
        first,
        origin,
        drift,
        spanMin,
        spanMax,
        updates,
        station: ride.state.s,
        collisions: ride.collisions,
      }
    })
    await page.keyboard.press('Escape')
    runs.push({ bikeId, time, ...run })
    console.log(bikeId, run)
    assert.ok(run.first === 0 && run.origin === 256 && run.station >= 287 && !run.collisions)
    assert.ok(
      run.drift < 0.01 && run.spanMin > 1.3 && run.spanMax < 1.7 && run.updates < run.samples / 3,
    )
    assert.deepEqual(errors, [])
  }
}
