// npm run build:benchmark && node tools/impact-study.mjs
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
  for (const off of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 650 } })
    page.setDefaultTimeout(60000)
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
    if (!off) await startOnRoad(page)
    else {
      for (const action of ['world-offroad', 'offroad-pick-2', 'world-ride'])
        await page
          .locator('#ui [data-do="' + action + '"]')
          .last()
          .click()
      await page.locator('#ui.ride').waitFor({ state: 'visible' })
    }
    for (const [kind, speed, angle] of off
      ? [
          ['crest', 10, 0],
          ['crest', 24, 0],
        ]
      : [
          ['scenery', 32, 90],
          ['rail', 4, 5],
          ['rail', 32, 5],
          ['rail', 32, 90],
        ]) {
      const report = await page.evaluate(
        ({ kind, speed, angle }) =>
          new Promise((resolve, reject) => {
            const { ride: r, world } = window.aether,
              m = r.state
            const tick = r.tick
            const timeout = setTimeout(() => reject(new Error('Ride tick timed out')), 60000)
            const h = kind === 'rail' ? (angle * Math.PI) / 180 : 0
            let s = 418,
              d = 75
            if (kind === 'rail') {
              s = 1232
              d = r.c.width / 2 + 0.65 - 0.351 - (speed * Math.sin(h)) / 240
            } else if (kind === 'scenery') {
              const o = [...world.obstacles.get(0).cells.values()]
                .flat()
                .find(
                  (p) =>
                    p.r > 0.36 &&
                    p.r < 0.65 &&
                    Math.abs(p.x) > 7 &&
                    Math.abs(p.x) < 30 &&
                    p.z < -15,
                )
              if (!o || r.c.bends !== 0)
                return reject(new Error('No straight-road scenery target: ' + r.c.bends))
              s = -o.z - o.r - speed / 120 + 0.02
              d = o.x
            }
            Object.assign(m, {
              s,
              d,
              heading: h,
              v: speed,
              gear: 4,
              wheelF: speed,
              wheelR: speed,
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
            const hits = r.collisions
            let count = 0,
              max = 0,
              before,
              landing
            // Observe the state after the game's own collision pass on the next fixed tick.
            r.tick = function (input, wet, snow, dt) {
              if (max && !m.lift && !landing)
                landing = [m.s, m.loadF, m.loadR, m.forkRate, m.shockRate]
              max = Math.max(max, m.lift)
              if (++count > (kind === 'crest' ? 210 : 1)) {
                r.tick = tick
                clearTimeout(timeout)
                resolve({
                  kind,
                  speed,
                  angle,
                  s,
                  d,
                  seed: r.c.seed,
                  region: r.c.offroad,
                  max,
                  landing,
                  hits: r.collisions - hits,
                  before,
                  after: [Math.hypot(m.v, m.side), m.heading, m.yawRate],
                })
                return tick.call(r, input, wet, snow, dt)
              }
              tick.call(
                r,
                { turn: 0, gas: kind === 'crest' ? 0.25 : 0, brake: 0, rear: 0 },
                wet,
                snow,
                dt,
              )
              before = [Math.hypot(m.v, m.side), m.heading, m.yawRate]
            }
          }),
        { kind, speed, angle },
      )
      console.log(JSON.stringify(report))
      assert.equal(report.seed, 8347291)
      if (off) {
        assert.equal(report.region, 2)
        if (speed === 24) {
          assert.ok(report.max > 0.3 && report.landing)
          assert.ok(report.landing[1] > 0 && report.landing[2] === 0 && report.landing[3] > 0)
        } else assert.equal(report.max, 0)
      } else {
        assert.equal(report.hits, 1)
        assert.equal(report.max, 0)
        assert.ok(Math.abs(report.before[1] - report.after[1]) < 1e-5)
        assert.ok(report.after[0] < report.before[0])
        if (angle === 90) assert.ok(report.after[0] < 0.1)
        else assert.ok(report.after[0] > 0.97 * report.before[0] && report.after[2] > 0)
      }
    }
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
