// Matched in-engine stills. Hold the pose on the pause/photo path, no camera or lighting overrides.
import { preview } from 'vite'
import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import fs from 'node:fs'
import { newRun, hash } from './run-output.mjs'
const atlas = process.argv.includes('--atlas')
const cloth = process.argv.includes('--cloth')
const rider = cloth || process.argv.includes('--rider')
const dir = newRun(
  cloth ? 'cloth-review' : rider ? 'rider-review' : atlas ? 'atlas-review' : 'bike-review',
)
const bikes = cloth ? [2, 0] : atlas ? [2] : rider ? [2, 0, 3] : [0, 3]
const path = '.source/bench-build'
const server = await preview({
  build: { outDir: path },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL || 'msedge',
})
const errors = [],
  stats = []
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text().slice(0, 1000))
      errors.push(m.text())
    }
  })
  await page.addInitScript(() =>
    localStorage.setItem(
      'aether-1',
      JSON.stringify({
        dynamic: false,
        quality: 4,
        shadow: 3,
        scale: 1.25,
        time: 16.5,
        rate: 0,
        limit: 60,
      }),
    ),
  )
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 38000 })
  await page.locator('[data-do=start]').click()
  await page.keyboard.press('p')
  await page.addStyleTag({
    content: 'body > :not(canvas){display:none!important}',
  })
  for (const id of bikes) {
    const inspection = [
      ['back', 0.47, 0.51, 0.347, true, 0.55],
      ['reach', 1.57, 0.309, 0.45, true, 0.395],
      ['helmet', 2.61, 0.592, 0.344, true, 0.594],
      ['turn', -0.58, 0.26, 0.62, true, 0.25],
      ['brake', 1.84, 0.55, 0.28, true, 0.34, 0.263],
      ['cockpit', 0, 0, 1, true],
    ]
    if (cloth)
      inspection.push(
        ['full-left', -1.84, 0.61, 0.41, true, 0.37, -0.24],
        ['full-right', 1.84, 0.61, 0.41, true, 0.37, 0.24],
        ['rain-gear', 0.47, 0.51, 0.347, true, 0.55],
        ['rain-visor', 2.84, 0.6, 0.349, true, 0.61],
      )
    for (const [shot, yaw, pitch, zoom, withRider = false, lift, pan = 0] of rider
      ? inspection
      : [
          ['profile', 1.57, 0.062, 0.51],
          ['front', 2.42, 0.13, 0.55],
          ['tail', 0.61, 0.19, 0.53],
          ['chase', 0.46, 0.1, 0.69, true],
          ['cockpit', 0, 0, 1, true],
          ['bars', 0, 0, 1, true],
          ['rain', 0, 0, 1, true],
          ['sunset', -0.82, 0.138, 0.62, true],
          ...(atlas
            ? [
                ['rack', 0.59, 0.145, 0.64, false],
                ['trail', 2.56, 0.09, 0.72, true],
              ]
            : []),
        ]) {
      const name = await page.evaluate(
        ({ id, shot, yaw, pitch, zoom, withRider, lift, pan }) => {
          const { view, ride, bike, menu, atm } = window.aether
          const onboard = ['cockpit', 'bars', 'rain'].includes(shot)
          const lock = shot.startsWith('full-')
          const wet = shot.startsWith('rain')
          Object.assign(ride.c, {
            bike: id,
            paint: id === 0 ? 0 : id === 2 ? 3 : 5,
            panniers: shot !== 'rack',
            camera: onboard ? (shot === 'bars' ? 3 : 2) : 0,
            time: shot === 'sunset' ? 17.75 : 16.5,
            weather: wet ? 12 : 0,
          })
          atm.wet = wet ? 0.92 : 0
          Object.assign(ride.state, {
            s: 10,
            d: 1.5,
            v: lock ? 1.5 : shot === 'turn' ? 40 : 28,
            gear: 3,
            gas: shot === 'brake' || lock ? 0 : 0.52,
            rpm: 6410,
            lean: shot === 'turn' ? -0.48 : shot === 'chase' ? 0.28 : shot === 'trail' ? -0.19 : 0,
            heading: 0,
            bar: lock ? (shot === 'full-left' ? -0.47 : 0.47) : 0,
            brake: +(shot === 'brake' || lock),
            frontBrake: +(shot === 'brake' || lock),
            acc: shot === 'brake' ? -7 : 0,
            clock: lock ? 0 : 2,
          })
          ride.shiftDelay = lock ? 0.09 : 0
          Object.assign(menu, {
            mode: onboard ? 'pause' : 'photo',
            hideRider: !withRider,
          })
          Object.assign(view, {
            zoom: id === 2 && !onboard && lift === undefined ? zoom * 1.22 : zoom,
            yaw: yaw + 0.76,
            pitch,
            lift:
              lift !== undefined
                ? lift + (id === 2 ? 0.115 : 0)
                : shot === 'chase'
                  ? 0.19
                  : id === 2
                    ? withRider
                      ? 0.24
                      : 0.08
                    : 0.006,
            pan,
            instant: true,
            aperture: 0,
          })
          if (onboard) view.reset()
          bike.select()
          return ride.bike.id + '-' + shot
        },
        { id, shot, yaw, pitch, zoom, withRider, lift, pan },
      )
      await page.waitForTimeout(shot === 'profile' || shot === 'back' ? 720 : 320)
      await page.screenshot({ path: dir + name + '.jpg', quality: 96 })
      const item = await page.evaluate((rider) => {
        const { bike, renderer } = window.aether
        let triangles = 0,
          meshes = 0
        const model = rider ? bike.rider : bike.model
        model.traverse((o) => {
          if (o.isMesh) {
            triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
            meshes++
          }
        })
        return {
          triangles,
          meshes,
          grip: bike.pilot.gripError,
          peg: bike.pilot.pegError,
          width: renderer.domElement.width,
        }
      }, rider)
      stats.push({ name, ...item })
      if (withRider) assert(item.grip < 0.005 && item.peg < 0.005, JSON.stringify(item))
    }
  }
  assert.deepEqual(errors, [])
  const assets = (rider ? ['rider'] : atlas ? ['atlas'] : ['vortex', 'nomad']).map((id) => {
    const b = fs.readFileSync(path + '/assets/' + id + '.glb')
    return { id, bytes: b.length, sha256: hash(b) }
  })
  fs.writeFileSync(dir + 'review.json', JSON.stringify({ assets, stats }, null, 2) + '\n')
  console.log(stats.filter((x) => x.name.endsWith(rider ? 'back' : 'chase')))
} finally {
  await browser.close()
  await server.close()
}
