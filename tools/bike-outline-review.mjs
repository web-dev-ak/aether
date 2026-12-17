// Run with node tools/bike-outline-review.mjs. PW_SOFTWARE_WEBGL=1 works headlessly.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import { hash, newRun, saveJSON } from './run-output.mjs'

const release = '126e81a05e595d1310b55033e7b22e3d921cdf88'
const releaseSource = (name) =>
  execFileSync('git', ['show', `${release}:src/${name}.ts`], {
    encoding: 'utf8',
  })
const film = releaseSource('film')
const wheel = releaseSource('wheel-exposure')
const films = new Map([
  [
    resolve('src/outline-release-film.ts'),
    film.replace("'./wheel-exposure'", "'./outline-release-wheel'"),
  ],
  [resolve('src/outline-release-wheel.ts'), wheel],
])
const fixtureHtml =
  '<!doctype html><meta charset="utf-8"><title>AETHER bike outline regression</title><script type="module" src="/tools/bike-outline-fixture.ts"></script>'
const server = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'released-film-fixture',
      enforce: 'pre',
      resolveId(id) {
        if (id === '/src/outline-release-film.ts') return resolve('src/outline-release-film.ts')
        if (id === './outline-release-wheel') return resolve('src/outline-release-wheel.ts')
      },
      load(id) {
        return films.get(id)
      },
      configureServer({ middlewares }) {
        middlewares.use('/bike-outline-review', (_, res) => {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(fixtureHtml)
        })
      },
    },
  ],
})
await server.listen()
let browser
const errors = []
try {
  browser = await launchChromium()
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(new URL('bike-outline-review', server.resolvedUrls.local[0]).href)
  await page.waitForFunction(() => !!window.result, null, { timeout: 90000 })
  const { images, ...metrics } = await page.evaluate(() => window.result)
  const dir = newRun('bike-outline')
  for (const [name, url] of Object.entries(images)) {
    writeFileSync(dir + name + '.png', Buffer.from(url.split(',')[1], 'base64'))
  }
  saveJSON(dir + 'receipt.json', {
    kind: 'Synthetic geometry, actual AETHER Film shader on WebGL; not a gameplay or performance capture',
    release,
    releaseSource: { film: hash(film), wheelExposure: hash(wheel) },
    candidateSource: {
      film: hash(readFileSync('src/film.ts')),
      wheelExposure: hash(readFileSync('src/wheel-exposure.ts')),
    },
    ...metrics,
    errors,
  })
  assert.deepEqual(errors, [])
  assert(metrics.baseline.exteriorOutsideSpokeApertures > 1000, 'Known release halo must reproduce')
  assert(
    metrics.identicalBaselineDefaultBlur,
    'The parked artifact must reproduce independently of Blur',
  )
  assert.equal(metrics.filmOff.affected, 0, 'No post effect must be a clean surface control')
  assert.equal(
    metrics.newFilm.affected,
    0,
    'No bike silhouette can darken the background when parked',
  )
  assert(
    metrics.unclassifiedGeometry.exteriorOutsideSpokeApertures > 1000,
    'Ordinary scenery occlusion must still work',
  )
  assert(metrics.moving.shutter > 0 && metrics.moving.axleSweep > 0, 'Both motion paths must run')
  assert(metrics.moving.pixelsChangedByMovingBlur > 100, 'Wheel blur must still be visible')
  assert.equal(metrics.moving.noBlur.affected, 0)
  assert.equal(
    metrics.moving.candidate.exteriorOutsideSpokeApertures,
    0,
    'With motion, any pulse must stay inside the wheel openings',
  )
  assert(metrics.roadContactShadow.baselineChanged > 12, 'The old motion pass must move the road shadow')
  assert(metrics.roadContactShadow.candidateChanged < metrics.roadContactShadow.baselineChanged * 0.15,
    'Keep the road shadow pinned without turning off distant motion and spokes')
  console.log('PASS parked and moving silhouette and contact-shadow checks')
} finally {
  await browser?.close()
  await server.close()
}
