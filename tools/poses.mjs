import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (err) => {
  console.log(err)
  errors.push(err.message)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    console.log(m.text().slice(0, 1200))
    errors.push(m.text())
  }
})
const shot = async (name) => {
  await page.waitForTimeout(360)
  await page.screenshot({ path: 'previews/' + name + '.jpg', quality: 94 })
}
try {
  await page.goto('http://127.0.0.1:5180/')
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 18000 })
  await page.locator('[data-do="start"]').click()
  await page.keyboard.press('f')
  await page.evaluate(() => {
    window.aether.ride.c.quality = 3
  })
  await page.waitForTimeout(1400)
  await page.keyboard.press('c')
  await shot('follow')
  await page.keyboard.press('c')
  await shot('cockpit')
  await page.keyboard.press('p')
  await page.addStyleTag({ content: 'body > :not(canvas){display:none!important}' })
  const results = []
  for (let [id, v, lean, yaw, brake] of [
    [0, 18, 0, -0.8, 0],
    [0, 0, 0, -0.77, 1],
    [2, 25, -0.15, 2.24, 0],
    [5, 22, 0, -1.21, 0],
    [1, 46, 0.56, 1.11, 0],
    [3, 26, -0.31, 3.31, 1],
    [4, 43, -0.46, 0.33, 0],
    [0, 30, 0, 3.2, 0],
  ]) {
    const name = await page.evaluate(
      ([id, v, lean, yaw, brake]) => {
        const { view, ride, bike } = window.aether
        ride.c.bike = id
        bike.select()
        view.zoom = 0.753
        view.yaw = yaw
        view.pitch = 0.133
        view.lift = 0.21
        view.instant = true
        Object.assign(ride.state, {
          v,
          lean,
          gas: brake ? 0 : 0.7,
          acc: brake && v ? -8 : 0,
          brake,
          heading: 0,
          bar: lean * 0.06,
          frontBrake: brake,
        })
        return ride.bike.id
      },
      [id, v, lean, yaw, brake],
    )
    await shot('pose-' + name + '-' + v)
    results.push(
      await page.evaluate(() => {
        const { bike, ride } = window.aether
        const p = bike.pilot
        const feet = [[], []]
        const sole = p.parts.find((o) => o.material.name === 'Sole'),
          pt = bike.root.position.clone()
        const positions = sole.geometry.attributes.position
        sole.skeleton.update()
        for (let i = 0; i < positions.count; i++) {
          pt.fromBufferAttribute(positions, i)
          sole.applyBoneTransform(i, pt)
          if (
            (Math.abs(pt.z - 0.208) < 0.025 && Math.abs(pt.x) < 0.28 && Math.abs(pt.x) > 0.173) ||
            !ride.state.v
          )
            feet[+(pt.x > 0)].push(pt.y)
        }
        return {
          feet: feet.map((a) => Math.min(...a)),
          ...{
            bike: ride.bike.id,
            speed: ride.state.v,
            grip: p.gripError,
            peg: p.pegError,
            bones: Object.keys(p.joints).length,
            head: p.joints.Head.position.toArray(),
            toe: p.joints.ToeL.position.toArray(),
          },
        }
      }),
    )
  }
  await page.evaluate(() => {
    const { view, ride, atm } = window.aether
    Object.assign(view, {
      zoom: 0.82,
      yaw: -0.37,
      pitch: 0.103,
      lift: 0.2,
      instant: true,
      aperture: 0.55,
    })
    ride.c.weather = 5
    atm.wet = 1
    atm.rain = 0.86
    atm.haze = 0.49
    atm.clouds = 0.87
  })
  await shot('wet-pass')
  assert(
    results.every((p) =>
      p.speed === 0 ? Math.abs(p.feet[0]) < 0.006 : p.feet.every((v) => Math.abs(v - 0.372) < 0.006),
    ),
  )
  const sweep = await page.evaluate(() => {
    const { ride, bike } = window.aether,
      p = bike.pilot
    const poses = []
    for (let i = 0; i < 6; i++) {
      ride.c.bike = i
      bike.select()
      let maxGrip = 0,
        maxPeg = 0,
        bad = 0,
        observations = 0,
        worst
      for (let v of [0, 0.8, 1.5, 3.3, 8, 18, 40, 65]) {
        for (let side of [-1, 0, 1])
          for (let acc of [-8, 0, 7]) {
            const lean = side * Math.min(0.78, Math.atan((0.26 * v * v) / 9.81))
            const bar =
              side * Math.min(0.37, (1.47 * 9.81 * Math.tan(Math.abs(lean))) / Math.max(3, v * v))
            Object.assign(ride.state, {
              v,
              lean,
              acc,
              bar,
              gas: +(acc > 0),
              frontBrake: +(acc < 0),
              clock: observations * 0.067,
            })
            bike.update(ride, 0, 0, false, false, false, side * 1.2)
            observations++
            if (p.gripError > maxGrip) worst = { v, lean, acc, bar }
            maxGrip = Math.max(maxGrip, p.gripError)
            maxPeg = Math.max(maxPeg, p.pegError)
            if (!Object.values(p.joints).every((j) => Math.abs(1 - j.attitude.length()) < 1e-4)) bad++
          }
      }
      poses.push({ name: ride.bike.id, observations, bad, maxGrip, maxPeg, worst })
    }
    return poses
  })
  fs.writeFileSync('previews/sweep.json', JSON.stringify(sweep, null, 2))
  assert(sweep.every((p) => p.bad === 0 && p.maxGrip < 0.002 && p.maxPeg < 0.002))
  console.log(
    'Checked',
    sweep.reduce((n, s) => n + s.observations, 0),
    'poses',
  )
  console.log(results.map((p) => [p.bike, p.speed, p.feet]))
  fs.writeFileSync('previews/poses.json', JSON.stringify(results, null, 2))
  assert.equal(errors.length, 0)
  assert(results.every((p) => p.bones === 23 && p.grip < 0.012 && p.peg < 0.012))
} finally {
  await browser.close()
}
