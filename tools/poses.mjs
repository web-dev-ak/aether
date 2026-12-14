import { newRun } from './run-output.mjs'
const outputDir = newRun('poses')
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL || 'msedge',
})
const server = process.argv.includes('--preview')
  ? await preview({
      build: { outDir: '.source/bench-build' },
      preview: { host: '127.0.0.1', port: 0 },
    })
  : null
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
  await page.screenshot({ path: outputDir + name + '.jpg', quality: 94 })
}
try {
  await page.goto(server?.resolvedUrls.local[0] ?? 'http://127.0.0.1:5180/')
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
  await page.addStyleTag({
    content: 'body > :not(canvas){display:none!important}',
  })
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
      p.speed === 0
        ? Math.abs(p.feet[0]) < 0.006
        : p.feet.every((v) => Math.abs(v - 0.372) < 0.006),
    ),
  )
  const sweep = await page.evaluate(() => {
    const { ride, bike } = window.aether,
      p = bike.pilot
    const poses = []
    // Project the bottom vertices of the seat panel onto the actual saddle
    // triangles. This catches a floating rider even with perfect grip IK.
    function seatSurface() {
      bike.chassis.updateWorldMatrix(true, true)
      const local = bike.chassis.matrixWorld.clone().invert()
      const triangles = []
      bike.model.traverse((o) => {
        if (!o.isMesh || o.material.name !== 'saddle') return
        const transform = local.clone().multiply(o.matrixWorld)
        const { index, attributes } = o.geometry
        const vertices = Array.from({ length: attributes.position.count }, (_, i) =>
          bike.root.position
            .clone()
            .fromBufferAttribute(attributes.position, i)
            .applyMatrix4(transform),
        )
        for (let i = 0; i < index.count; i += 3) {
          const a = vertices[index.getX(i)],
            b = vertices[index.getX(i + 1)],
            c = vertices[index.getX(i + 2)]
          if (Math.max(a.z, b.z, c.z) > 0.13 && Math.min(a.z, b.z, c.z) < 0.43)
            triangles.push([a, b, c])
        }
      })
      return ({ x, z }) => {
        let h = -Infinity
        for (const [a, b, c] of triangles) {
          const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z)
          if (Math.abs(det) < 1e-10) continue
          const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / det
          const v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / det
          if (u >= 0 && v >= 0 && u + v <= 1) h = Math.max(h, u * a.y + v * b.y + (1 - u - v) * c.y)
        }
        return h
      }
    }
    for (let i = 0; i < 6; i++) {
      ride.c.bike = i
      bike.select()
      const height = seatSurface()
      const seat = p.parts.find((o) => o.material.name === 'SeatPanel')
      const contact = []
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
            if (v >= 3.3) {
              // SkinnedMesh refreshes the inverse bind matrix in updateMatrixWorld.
              bike.root.updateMatrixWorld(true)
              seat.skeleton.update()
              const pt = bike.root.position.clone()
              let gap = Infinity
              const xyz = seat.geometry.attributes.position
              for (let k = 0; k < xyz.count; k++) {
                if (xyz.getY(k) > 0.8) continue
                seat.applyBoneTransform(k, pt.fromBufferAttribute(xyz, k))
                gap = Math.min(gap, pt.y - height(pt))
              }
              contact.push(gap)
            }
            observations++
            if (p.gripError > maxGrip) worst = { v, lean, acc, bar }
            maxGrip = Math.max(maxGrip, p.gripError)
            maxPeg = Math.max(maxPeg, p.pegError)
            if (!Object.values(p.joints).every((j) => Math.abs(1 - j.attitude.length()) < 1e-4))
              bad++
          }
      }
      const controls = []
      if (i === 0 || i === 2 || i === 3) {
        // Move one control at a time and release. Compare local rotations so
        // steering, lean and suspension cannot accidentally satisfy the test.
        const parts = [bike.throttle, bike.frontLever, bike.rearPedal, bike.clutch, bike.shiftPedal]
        for (const input of ['rest', 'gas', 'frontBrake', 'rearBrake', 'shift', 'release']) {
          Object.assign(ride.state, {
            gas: +(input === 'gas'),
            frontBrake: +(input === 'frontBrake'),
            rearBrake: +(input === 'rearBrake'),
            bar: 0,
            lean: 0,
          })
          ride.shiftDelay = input === 'shift' ? 0.16 : 0
          bike.update(ride, 0, 0, false, false, false, 0)
          controls.push({
            input,
            fingers: ['IndexL', 'MiddleL', 'IndexR', 'MiddleR'].map((name) => [
              p.joints[name].bone.rotation.x,
              p.joints[name + 'Tip'].bone.rotation.x,
            ]),
            angles: parts.map((o) => 2 * Math.acos(Math.min(1, Math.abs(o.quaternion.w)))),
          })
        }
      }
      poses.push({
        name: ride.bike.id,
        observations,
        bad,
        maxGrip,
        maxPeg,
        worst,
        controls,
        seat: [Math.min(...contact), Math.max(...contact)],
      })
    }
    return poses
  })
  fs.writeFileSync(outputDir + 'sweep.json', JSON.stringify(sweep, null, 2))
  console.log(sweep.map((p) => [p.name, ...p.seat]))
  assert(sweep.every((p) => p.seat[1] < 0.003 && p.seat[0] > -0.026))
  assert(sweep.every((p) => p.bad === 0 && p.maxGrip < 0.002 && p.maxPeg < 0.002))
  const articulated = sweep.filter((p) => p.controls.length)
  assert.deepEqual(
    articulated.map((p) => p.name),
    ['vortex', 'atlas', 'nomad'],
  )
  for (const bike of articulated) {
    for (const { input, angles, fingers } of bike.controls) {
      fingers.forEach(([a, b], i) => {
        const [x, y] = bike.controls[0].fingers[i]
        const moving = i < 2 ? input === 'shift' : input === 'gas' || input === 'frontBrake'
        const change = Math.abs(x - a) + Math.abs(y - b)
        assert(moving ? change > 0.04 : change < 1e-5, bike.name + ' ' + input + ' finger ' + i)
      })
      const expected = ['gas', 'frontBrake', 'rearBrake', 'shift', 'shift']
      angles.forEach((a, i) =>
        assert(
          expected[i] === input ? a > 0.05 && a < 0.5 : a < 1e-5,
          bike.name + ' ' + input + ' joint ' + i,
        ),
      )
    }
  }
  console.log(
    'Checked',
    sweep.reduce((n, s) => n + s.observations, 0),
    'poses',
  )
  console.log(results.map((p) => [p.bike, p.speed, p.feet]))
  fs.writeFileSync(outputDir + 'poses.json', JSON.stringify(results, null, 2))
  assert.equal(errors.length, 0)
  assert(results.every((p) => p.bones === 31 && p.grip < 0.012 && p.peg < 0.012))
} finally {
  await browser.close()
  await server?.close()
}
