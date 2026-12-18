// npm run build:benchmark && node tools/stone-study.mjs
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import { startOnRoad } from './start-on-road.mjs'

const server = await preview({
  build: { outDir: '.source/bench-build' },
  preview: { host: '127.0.0.1', port: 0 },
})
const errors = []
let browser
try {
  browser = await launchChromium()
  const page = await browser.newPage({ viewport: { width: 1000, height: 650 } })
  page.setDefaultTimeout(90000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await page.addInitScript(() =>
    localStorage.setItem(
      'aether-1',
      JSON.stringify({
        seed: 8347291,
        biome: 0,
        bike: 0,
        quality: 0,
        shadow: 0,
        mute: true,
        dynamic: false,
        scale: 0.5,
        weather: 0,
        bends: 0,
        hills: 0,
        assist: false,
        handling: 1,
        limit: 60,
      }),
    ),
  )
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#loading').waitFor({ state: 'detached' })
  await startOnRoad(page)
  const results = []
  for (const speed of [16, 4, 32]) {
    const result = await page.evaluate(
      (speed) =>
        new Promise((resolve, reject) => {
          const { ride: r, world, bike } = window.aether,
            m = r.state
          const at = 165.35639810282737,
            d = -19.303685462500642
          if (!world.obstacles.get(0) || r.c.seed !== 8347291 || r.c.bends !== 0)
            return reject(Error('Missing test world'))
          const tick = r.tick,
            hits = r.collisions
          const timer = setTimeout(() => reject(Error('Ride tick timeout')), 60000)
          Object.assign(m, {
            s: at - 3,
            d,
            v: speed,
            wheelF: speed,
            wheelR: speed,
            gear: speed === 4 ? 1 : speed === 16 ? 3 : 4,
            heading: 0,
            auto: false,
            lean: 0,
            side: 0,
            yawRate: 0,
            rollRate: 0,
            steer: 0,
            bar: 0,
            gas: 0,
            acc: 0,
            transfer: 0,
            fork: 0,
            shock: 0,
            forkRate: 0,
            shockRate: 0,
            frontRise: 0,
            rearRise: 0,
          })
          r.cancelFlight()
          let ticks = 0,
            min = speed,
            front = 0,
            rear = 0,
            fork = 0,
            shock = 0,
            air = 0,
            tf = 0,
            tr = 0
          // Observe actual GLB axle centres relative to the interpolated contact chord.
          const update = bike.update
          let frames = 0,
            maxError = 0
          bike.update = function (visual, ...args) {
            update.call(bike, visual, ...args)
            if (!(visual.state.stoneF || visual.state.stoneR)) return
            frames++
            const pose = visual.pose()
            const angle = Math.atan(pose.grade)
            for (const [part, arm] of [
              [bike.front, 0.72],
              [bike.rear, -0.715],
            ]) {
              const wheel = part.getWorldPosition(part.position.clone())
              const expected = pose.y + arm * Math.sin(angle) + 0.314 * Math.cos(angle)
              maxError = Math.max(maxError, Math.abs(wheel.y - expected))
            }
          }
          r.tick = function (input, wet, snow, dt) {
            min = Math.min(min, m.v)
            if (m.stoneF > front) {
              front = m.stoneF
              tf = ticks
            }
            if (m.stoneR > rear) {
              rear = m.stoneR
              tr = ticks
            }
            fork = Math.max(fork, m.fork)
            shock = Math.max(shock, m.shock)
            air = Math.max(air, m.lift)
            if (m.s >= at + 2.5 || ticks >= Math.ceil(840 / speed)) {
              clearTimeout(timer)
              r.tick = tick
              bike.update = update
              resolve({
                speed,
                ticks,
                frames,
                maxError,
                min,
                front,
                rear,
                tf,
                tr,
                fork,
                shock,
                air,
                hits: r.collisions - hits,
                beyond: m.s - at,
              })
              return tick.call(r, input, wet, snow, dt)
            }
            ticks++
            tick.call(r, { turn: 0, gas: 0.25, brake: 0, rear: 0 }, wet, snow, dt)
          }
        }),
      speed,
    )
    console.log(JSON.stringify(result))
    results.push(result)
  }
  assert.deepEqual(errors, [])
  assert.ok(results.some((result) => result.frames > 0))
  for (const result of results) {
    assert.ok(result.maxError < 0.01)
    assert.equal(result.hits, 0)
    assert.equal(result.air, 0)
    assert.ok(result.min > result.speed * 0.6 && result.beyond >= 2.5)
    assert.ok(result.front > 0.04 && result.rear > 0.04 && result.tf < result.tr)
    assert.ok(result.fork > 0 && result.shock > 0)
  }
} finally {
  await browser?.close()
  await server.close()
}
