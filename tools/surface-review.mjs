import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { measureEdges } from './foliage-review.mjs'

// Keep each camera fixed to isolate the wheel's rotation. The reference
// uses the same angular speed and projection at every phase.
function rotate({ axle, speed }) {
  const { film, world, renderer, view, bike, atm } = window.aether
  const gl = renderer.getContext(),
    w = gl.drawingBufferWidth,
    h = gl.drawingBufferHeight
  const front = bike.front,
    rear = bike.rear
  const original = [front.rotation.x, rear.rotation.x]
  const spin = { front, rear, wheelF: axle === 'rear' ? 0 : speed, wheelR: speed }
  let previous,
    frame,
    err = 0,
    total = 0,
    large = 0
  try {
    for (let k = 0; k < 13; k++) {
      rear.rotation.x = (-speed * k) / (60 * 0.314)
      front.rotation.x = axle === 'rear' ? 0 : rear.rotation.x
      film.draw(world.scene, view.camera, atm, 0, 10, 0, 0, bike.root.quaternion, world.origin, spin)
      if (k === 5) frame = renderer.domElement.toDataURL('image/jpeg', 0.96).split(',')[1]
      const a = new Uint8Array(400 * 400 * 4)
      gl.readPixels(w / 2 - 200, h / 2 - 200, 400, 400, gl.RGBA, gl.UNSIGNED_BYTE, a)
      if (previous) {
        for (let i = 1; i < a.length; i += 4) {
          const d = Math.abs(a[i] - previous[i])
          err += d * d
          if (d > 24) large++
          total++
        }
      }
      previous = a
    }
  } finally {
    front.rotation.x = original[0]
    rear.rotation.x = original[1]
  }
  return { frame, rms: Math.sqrt(err / total), large, total }
}

export async function surfaceReview(page, dir, stage, shots, runs) {
  const road = { bottom: 8, height: 0.36, left: 440, right: 1160 }
  const rail = { bottom: 380, height: 0.2, left: 720, right: 1590 }
  for (const [name, s, time, weather, d, eye, target, fov, area, axle, speed] of [
    ['wet', 360, 17.7, 12, 1.9, [0.28, 0.82, -1.21], [0, 0.1, -5], 54, road],
    ['glare', 212, 16.7, 12, 2, [0.25, 1.32, -0.85], [0, 0, -6], 57, road],
    ['paint', 252, 15, 12, 1.7, [0, 0.66, -0.93], [0, 0, -3.5], 55, road],
    ['rail', 94, 13, 0, 3, [0.7, 0.65, 2.85], [1, 0.57, -1.45], 41, rail],
    ['posts', 125, 17.4, 0, 3, [0.68, 0.92, 1.22], [1.6, 0.51, -3.4], 43, rail],
    ['front', 0, 14, 0, 2, [1.82, 0.46, -0.96], [0, 0.314, -0.785], 36, null, 'front', 100 / 3.6],
    ['rear', 0, 16, 0, 2, [1.78, 0.54, 1.14], [0, 0.314, 0.76], 36, null, 'rear', 76 / 3.6],
    ['parked', 0, 14, 0, 2, [1.82, 0.46, -0.96], [0, 0.314, -0.785], 36, null, 'front', 0],
  ]) {
    await page.evaluate((pose) => (window.pose = pose), { eye, target, fov })
    await stage(s, time, 1, weather, d)
    let metrics
    if (axle) {
      const { frame, ...rest } = await page.evaluate(rotate, { axle, speed })
      writeFileSync(dir + name + '.jpg', Buffer.from(frame, 'base64'))
      metrics = rest
      if (!speed) assert.equal(metrics.rms, 0)
    } else {
      await page.screenshot({ path: dir + name + '.jpg', quality: 96 })
      metrics = await page.evaluate(measureEdges, area)
    }
    shots.push({ name, s, time, weather, eye, target, area, speed, metrics })
    console.log(name, metrics.rms)
  }
  // Drive past the wet guardrail on the real render loop with each bike.
  await page.evaluate(() => (window.pose = null))
  for (const id of [2, 0, 1, 3, 4, 5]) {
    await page.evaluate((id) => {
      const { ride, bike } = window.aether
      ride.c.bike = id
      bike.select()
    }, id)
    await stage(94, 16, 1, 12)
    await page.evaluate(() => {
      const { ride } = window.aether
      Object.assign(ride.state, { v: 24, auto: true, gear: 3 })
    })
    await page.keyboard.press('Escape')
    const run = await page.evaluate(async () => {
      const { film, world, bike, ride } = window.aether
      let frames = 0,
        missing = 0,
        maxError = 0
      const start = performance.now()
      while (ride.state.s < 117 && performance.now() - start < 7000) {
        await new Promise(requestAnimationFrame)
        if (!world.coversRide(ride.state.s)) missing++
        if (ride.state.s < 96) continue
        for (const [u, speed] of [
          [film.uniforms.frontHub, bike.wheelF],
          [film.uniforms.rearHub, bike.wheelR],
        ]) {
          maxError = Math.max(maxError, Math.abs(u.value.w - (speed * ride.c.blur) / (120 * 0.314)))
        }
        frames++
      }
      return {
        id: ride.bike.id,
        frames,
        missing,
        maxError,
        collisions: ride.collisions,
        end: ride.state.s,
      }
    })
    await page.keyboard.press('Escape')
    runs.push(run)
    console.log(run.id, run.frames, run.maxError)
    assert.ok(
      run.frames > 0 && !run.missing && !run.collisions && run.end >= 117 && run.maxError < 0.00001,
      JSON.stringify(run),
    )
  }
}
