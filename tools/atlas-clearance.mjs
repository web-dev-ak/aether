// Inspect real rider/Atlas meshes at both locks. This is an in-engine review,
// not an FPS benchmark. Geometry and control deltas live in the Vitest sweep.
import { startOnRoad } from './start-on-road.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import { hash, newRun, saveJSON } from './run-output.mjs'

const outDir = process.env.AETHER_BENCH_DIR || '.source/bench-build'
const dir = newRun('atlas-clearance')
const software = process.env.PW_SOFTWARE_WEBGL === '1'
const settings = {
  bike: 2,
  biome: 0,
  camera: 2,
  quality: software ? 0 : 3,
  film: !software,
  dynamic: false,
  scale: 1,
  shadow: software ? 0 : 2,
  weather: 0,
  time: 15.8,
  rate: 0,
  paint: 3,
  mute: true,
  limit: 30,
}
const viewport = software ? { width: 896, height: 504 } : { width: 1440, height: 810 }
const errors = [],
  checks = []
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await launchChromium()
  const page = await browser.newPage({ viewport })
  page.setDefaultTimeout(software ? 180000 : 60000)
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300))
  })
  await page.addInitScript((c) => localStorage.setItem('aether-1', JSON.stringify(c)), settings)
  console.log('Reviewing', server.resolvedUrls.local[0])
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#loading').waitFor({ state: 'detached' })
  await startOnRoad(page)
  await page.keyboard.press('p')
  await page.addStyleTag({ content: 'body > :not(canvas){display:none!important}' })
  await page.evaluate(() => {
    const { view, bike } = window.aether
    const update = view.update.bind(view)
    view.update = (...args) => {
      update(...args)
      const shot = window.atlasInspection
      if (!shot) return
      shot.frames++
      if (shot.cockpit) return
      const camera = view.camera
      const { side } = shot
      bike.chassis.localToWorld(camera.position.set(side * 1.57, 1.12, -0.47))
      camera.lookAt(bike.chassis.localToWorld(view.target.set(side * 0.17, 0.96, 0.035)))
      camera.fov = 50
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
    }
  })
  for (const side of [-1, 1])
    for (const [label, v, load] of [
      ['stop', 0, 0],
      ['brake', 4, -1],
      ['launch', 1.5, 1],
      ['cockpit', 4, -1],
    ]) {
      const bar = side * 0.47,
        cockpit = label === 'cockpit',
        name = (side < 0 ? 'left-' : 'right-') + label
      await page.evaluate(
        (shot) => {
          const { ride, menu, view, bike } = window.aether
          const { v, load, bar, cockpit } = shot
          const brake = +(load < 0),
            gas = +(load > 0)
          window.atlasInspection = { ...shot, frames: 0 }
          Object.assign(ride.state, {
            s: 10,
            d: 1.5,
            heading: 0,
            v,
            gear: 1,
            bar,
            lean: v ? bar * 0.46 : 0,
            clock: 0,
            acc: gas * 7 - brake * 8,
            brake,
            gas,
            frontBrake: brake,
            rearBrake: brake,
            fork: brake ? 0.078 : gas ? -0.043 : 0,
            forkRate: 0,
            shock: 0,
            shockRate: 0,
          })
          ride.shiftDelay = brake * 0.09
          bike.mount = 0
          Object.assign(menu, { mode: cockpit ? 'pause' : 'photo', hideRider: false })
          Object.assign(view, { instant: true, aperture: 0, look: 0 })
        },
        { side, v, load, bar, cockpit },
      )
      await page.waitForFunction(() => window.atlasInspection.frames >= 2)
      const pose = await page.evaluate(() => {
        const { bike, ride } = window.aether,
          pilot = bike.pilot,
          q = bike.steer.quaternion
        const toLocal = (joint) =>
          bike.chassis
            .worldToLocal(pilot.joints[joint].bone.getWorldPosition(bike.root.position.clone()))
            .toArray()
        return {
          model: ride.bike.id,
          onboard: bike.onboard,
          bar: -2 * Math.atan2(q.y * Math.cos(0.44) + q.z * Math.sin(0.44), q.w),
          grip: pilot.gripError,
          peg: pilot.pegError,
          limbs: Object.fromEntries(
            ['KneeL', 'KneeR', 'ArmL', 'ArmR'].map((key) => [key, toLocal(key)]),
          ),
        }
      })
      assert.equal(pose.model, 'atlas')
      assert.equal(pose.onboard, cockpit)
      assert.ok(Math.abs(pose.bar - bar) < 0.00001, JSON.stringify(pose))
      assert.ok(pose.grip < 0.002 && pose.peg < 0.01, JSON.stringify(pose))
      assert.ok(Object.values(pose.limbs).flat().every(Number.isFinite))
      await page.screenshot({ path: dir + name + '.jpg', quality: 94 })
      checks.push({ name, ...pose })
      console.log('Captured', name)
    }
  assert.deepEqual(errors, [])
} finally {
  saveJSON(dir + 'review.json', {
    settings,
    viewport,
    software,
    checks,
    errors,
    hashes: Object.fromEntries(
      ['atlas', 'rider'].map((k) => [k, hash(readFileSync(outDir + '/assets/' + k + '.glb'))]),
    ),
  })
  await browser?.close()
  await server.close()
}
