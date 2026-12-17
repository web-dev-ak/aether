import { startOnRoad } from './start-on-road.mjs'
import { launchChromium } from './browser-launch.mjs'
import { preview } from 'vite'
import { newRun, saveJSON } from './run-output.mjs'
import assert from 'node:assert/strict'
import { defaults, JOURNEY, region } from '../src/config.ts'

import { foliageViews, measureEdges, rideBend } from './foliage-review.mjs'
const foliage = process.argv.includes('--foliage')
const verge = process.argv.includes('--verge')
const canyon = process.argv.includes('--canyon')
const coast = process.argv.includes('--coast')
const spiti = process.argv.includes('--spiti')
const ghats = process.argv.includes('--ghats')
const crossing = process.argv.includes('--bridge')
const study = ghats || spiti || coast || canyon || verge
const ghatViews = [
  ['turnout', 0, 9.3],
  ['forest', 224, 10.5],
  ['shelf', 475, 16.1],
  ['ravine', 657, 13.6],
  ['canopy', 740, 10.4, 2, 24, 51, -6, 62],
  ['cut', 995, 14.5, 4, 2.8, 8, -7, 23],
  ['valley', 1472, 16.2, 32, 52, 102, 12, 133],
  ['rain', 1660, 12.5],
]
const bridgeViews = [
  ['approach', 1112, 16.9, -1, 14, 23, -6, 123],
  ['entry', 1144, 16.5],
  ['profile', 1232, 16.7, 107, 9, 0, -10, 0],
  ['arch', 1232, 15.8, 43, -8, 0, -9, -12],
  ['deck', 1212, 16.1],
  ['exit', 1302, 14.7],
  ['reverse', 1350, 15.5, 16, 12, 4, -6, -120],
  ['bank', 1287, 16.4, 34, 7, 0, -6, 18],
]
const dir = newRun(
  ghats
    ? 'ghats'
    : spiti
      ? 'spiti'
      : coast
        ? 'coast'
        : canyon
          ? 'canyon'
          : verge
            ? 'verge'
            : foliage
              ? 'foliage'
              : 'landscapes',
)
const spitiViews = [
  ['start', 0, 15.5],
  ['bend', 475, 16.2],
  ['river', 740, 10.4, 3, 12, 105, -8, 45],
  ['bridge', 1100, 16.6, -1, 14, 22, -7, 130],
  ['scree', 1472, 9.1, 1, 3, -30, 10, 33],
  ['pass', 1660, 14.3],
  ['valley', 2132, 16.8, 0, 78, 96, -2, 185],
  ['ridge', 2880, 10.6],
]
const coastViews = [
  ['start', 0, 16.5],
  ['curve', 475, 16.1],
  ['point', 740, 15.5, -2, 6, 53, -5, 40],
  ['bridge', 1112, 17.2, -3, 14, 19, -6, 125],
  ['cut', 1472, 14.3, 2, 3, -20, 6, 26],
  ['cove', 1660, 15.4],
  ['ridge', 2132, 16.9, -2, 58, 62, -4, 142],
  ['bend', 2880, 13.5],
]
const canyonViews = [
  ['start', 0, 15.8],
  ['bend', 475, 16.1],
  ['east', 740, 8.3, 1, 5, 42, 16, 24],
  ['wash', 1041, 14.6],
  ['shelf', 1472, 16.3, -2, 3, -32, 11, 32],
  ['turnout', 1660, 15.4],
  ['valley', 2132, 16.9, 0, 55, 0, 16, 145],
  ['rim', 2880, 10.5],
]
// Eye height and lateral offsets are relative to the road surface.
const vergeViews = [
  ['roots', 586, 15.4, 4.4, 1.7, 8.4, 0.5, 1],
  ['log', 608, 13.5, -3.9, 1.49, -7.3, 0.36, 2.8],
  ['wood', 655, 12],
  ['plains', 1370, 16.5, 3.7, 1.18, 6.6, 0.65, 6],
  ['mesa', 2110, 15, -3.7, 1.35, -9, 0.49, 6],
  ['autumn', 3424, 14, 3.68, 1.72, 8.5, 0.6, 3.9],
  ['ghats', 7370, 14, 3.6, 1.36, 7.7, 0.53, 5],
  ['moor', 8120, 16.5, -3.85, 1.08, -7, 0.49, 5],
]
const browser = await launchChromium()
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
  await page.addInitScript(
    (biome) =>
      localStorage.setItem(
        'aether-1',
        JSON.stringify({
          biome,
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
    ghats ? 2 : spiti ? 1 : coast ? 4 : canyon ? 7 : JOURNEY,
  )
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 60000 })
  await startOnRoad(page, 'keyboard')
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
  if (study)
    await page.evaluate(() => {
      const { view, world, ride } = window.aether
      const update = view.update.bind(view)
      view.update = (...args) => {
        update(...args)
        if (!window.verge) return
        const [s, d, h, offset, y, ahead] = window.verge
        const camera = view.camera
        function point(s, d, h) {
          const p = ride.road.at(s)
          return camera.position
            .clone()
            .set(p.x + d * p.nx, p.y + d * p.bank + h, world.origin - s + d * p.nz)
        }
        camera.position.copy(point(s, d, h))
        camera.lookAt(point(s + ahead, offset, y))
        camera.fov = 53
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
      }
    })
  for (const [name, s, time, ...camera] of crossing
    ? bridgeViews
    : ghats
      ? ghatViews
      : spiti
        ? spitiViews
        : coast
          ? coastViews
          : canyon
            ? canyonViews
            : verge
              ? vergeViews
              : foliage
                ? foliageViews
                : [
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
    if (study) await page.evaluate((p) => (window.verge = p), camera.length ? [s, ...camera] : null)
    await stage(s, time, 0, ghats && name === 'rain' ? 5 : 0, 1.8, 1.32)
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
    const edges = foliage ? await page.evaluate(measureEdges) : undefined
    shots.push({ name, s, time, pose, edges })
    if (edges) console.log(name, edges.rms, edges.outliers)
    console.log(name, pose.draws, pose.near)
    assert.deepEqual(errors, [])
  }
  if (study) await page.evaluate(() => (window.verge = null))
  if (!process.argv.includes('--stills') && (foliage || study)) {
    await stage(crossing ? 1114 : 657, 16.4, 0, 0)
    await page.evaluate(() => {
      const { ride } = window.aether
      Object.assign(ride.c, { cruise: 102, style: 3 })
      Object.assign(ride.state, { v: 102 / 3.6, auto: true, gear: 3 })
    })
    await page.keyboard.press('Escape')
    const run = await page.evaluate(rideBend, crossing ? 1280 : 768)
    runs.push(run)
    console.log(
      spiti ? 'Spiti bend' : coast ? 'Coastal bend' : canyon ? 'Canyon bend' : 'Forest bend',
      run,
    )
    assert.ok(
      run.end >= (crossing ? 1349 : 837) && !run.missing && !run.collisions && run.rebases === 1,
    )
    assert.ok(
      run.maxTexelShift < 0.01 &&
        (crossing || canyon || spiti || run.peakTrees > 0) &&
        !run.overflow,
    )
    assert.deepEqual(errors, [])
  }
  if (!process.argv.includes('--stills') && !foliage && !study) {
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
    assert.equal(runs.length, 12)
    console.log('Checked', runs.length, 'moving rides')
    await hidden.evaluate((el) => el.remove())
    for (const biome of [12, 13, 14, 10]) {
      await page.locator('[data-do="world"]').click()
      const option = page.locator('.atlas-strip [data-world="' + biome + '"]')
      await option.click()
      assert.equal(await option.getAttribute('aria-pressed'), 'true')
      await page.locator('[data-do="world-apply"]').click()
      await page.waitForFunction(
        (b) => window.aether.ride.c.biome === b && !window.aether.world.rebuilding,
        biome,
      )
      assert.equal(
        await page.evaluate(() => JSON.parse(localStorage.getItem('aether-1')).biome),
        biome,
      )
      assert.deepEqual(errors, [])
    }
    console.log('Checked Worlds selection and persistence')
  }
} finally {
  saveJSON(dir + 'report.json', { shots, runs, errors })
  await browser.close()
  await server.close()
}
