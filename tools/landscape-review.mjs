import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { newRun, saveJSON } from './run-output.mjs'
import assert from 'node:assert/strict'
import { defaults, JOURNEY, region } from '../src/config.ts'

const dir = newRun('landscapes')
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
const server = await preview({
  build: { outDir: '.source/bench-build' },
  preview: { host: '127.0.0.1', port: 0 },
})
const errors = [],
  shots = [],
  runs = []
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
        biome: 10,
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
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  const hidden = await page.addStyleTag({ content: 'body > :not(canvas){display:none!important}' })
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
  for (const [name, s, time] of [
    ['pass', 0, 16],
    ['wood', 655, 12],
    ['plains', 1370, 16.5],
    ['mesa', 2110, 15],
    ['shore', 2720, 17.5],
    ['autumn', 3420, 14],
    ['ridge', 4390, 16.3],
    ['winter', 5040, 14],
    ['orchard', 5800, 13],
    ['flowers', 6640, 16.2],
    ['ghats', 7370, 13],
    ['moor', 8120, 17],
  ]) {
    await stage(s, time, 0, 0, 1.8, 1.32)
    const pose = await page.evaluate(() => {
      const { view, atm, renderer, world } = window.aether
      return {
        eye: view.camera.position.toArray(),
        draws: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        near: world.firs.count + world.deciduous.count,
        snow: atm.snow,
      }
    })
    await page.screenshot({ path: dir + name + '.jpg', quality: 93 })
    shots.push({ name, s, time, pose })
    console.log(name, pose.draws, pose.near)
    assert.deepEqual(errors, [])
  }
  if (!process.argv.includes('--stills')) {
    // Cross the centre of every seeded blend, including the block join.
    const settings = { ...defaults, biome: JOURNEY, seed: 8347291 }
    for (let centre = 1; centre <= 8960; centre++) {
      if (region(centre - 1, settings) === region(centre, settings)) continue
      const s = centre - 36
      await stage(s, 15, 0, 0)
      await page.evaluate(() => {
        const { ride } = window.aether
        Object.assign(ride.c, { cruise: 102, style: 3 })
        Object.assign(ride.state, { v: 102 / 3.6, auto: true, gear: 3 })
      })
      await page.keyboard.press('Escape')
      const run = await page.evaluate(async (start) => {
        const { ride, world, atm } = window.aether,
          begin = performance.now()
        let missing = 0,
          maxJump = 0,
          last = atm.peaks.scaleY.value,
          samples = 0
        while (ride.state.s < start + 72 && performance.now() - begin < 9000) {
          await new Promise(requestAnimationFrame)
          if (!world.coversRide(ride.state.s)) missing++
          maxJump = Math.max(maxJump, Math.abs(last - atm.peaks.scaleY.value))
          last = atm.peaks.scaleY.value
          samples++
        }
        return { start, end: ride.state.s, samples, missing, maxJump, collisions: ride.collisions }
      }, s)
      await page.keyboard.press('Escape')
      runs.push({ ...run, centre, from: region(s, settings), to: region(run.end, settings) })
      assert.ok(
        !run.missing && !run.collisions && run.end >= s + 72 && run.maxJump < 0.04,
        JSON.stringify(run),
      )
      assert.deepEqual(errors, [])
    }
    assert.equal(runs.length,12)
    console.log('Checked', runs.length, 'moving rides')
    await hidden.evaluate((el) => el.remove())
    await page.locator('[data-do="world"]').click()
    for (const biome of [12, 13, 14, 10]) {
      if (biome === 10) await page.locator('[data-do="journey"]').click()
      else await page.locator('select[data-key="biome"]').selectOption(String(biome))
      await page.waitForFunction(
        (b) => window.aether.ride.c.biome === b && !window.aether.world.rebuilding,
        biome,
      )
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('aether-1')).biome), biome)
      assert.deepEqual(errors, [])
    }
    console.log('Checked Worlds selection and persistence')
  }
} finally {
  saveJSON(dir + 'report.json', { shots, runs, errors })
  await browser.close()
  await server.close()
}
