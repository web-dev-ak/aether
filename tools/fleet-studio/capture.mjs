import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { launchChromium } from '../browser-launch.mjs'
import { hash, newRun, saveJSON } from '../run-output.mjs'
import { fleet, studioViews } from './catalog.mjs'

// Run from the repository root. The HTTP server exposes only the chosen
// model files, the local studio fixture and Three's browser modules.
const fixture = dirname(fileURLToPath(import.meta.url))
const threeRoot = resolve(fixture, '../../node_modules/three')
const assets = resolve(process.argv[2] ?? 'public/assets')
const chosen = (process.argv[3] ?? Object.keys(fleet).join(',')).split(',')
const views = (process.argv[4] ?? Object.keys(studioViews).join(',')).split(',')
const software = process.env.PW_SOFTWARE_WEBGL === '1'
const shadows = process.env.AETHER_STUDIO_SHADOWS !== '0'
const viewport = { width: 960, height: 640 }
assert.ok(
  chosen.every((id) => Object.hasOwn(fleet, id)),
  'Unknown motorcycle ID',
)
assert.ok(
  views.every((view) => Object.hasOwn(studioViews, view)),
  'Unknown studio view',
)
const dir = newRun('fleet-studio')

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
}
const server = createServer(async (request, response) => {
  try {
    const uri = new URL(request.url, 'http://127.0.0.1').pathname
    if (uri === '/favicon.ico') {
      response.writeHead(204).end()
      return
    }
    let path
    const model = /^\/models\/([a-z]+)\.glb$/.exec(uri)?.[1]
    const modules = '/node_modules/three/'
    if (model && chosen.includes(model)) path = join(assets, model + '.glb')
    else if (uri === '/studio.html' || uri === '/catalog.mjs') path = join(fixture, uri.slice(1))
    else if (uri.startsWith(modules)) {
      const candidate = resolve(threeRoot, uri.slice(modules.length))
      if (candidate.startsWith(threeRoot + sep)) path = candidate
    }
    const info = path && (await stat(path))
    if (!info || !info.isFile()) throw Error('Not a file')
    response.writeHead(200, {
      'Content-Type': types[extname(path)] ?? 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-store',
    })
    createReadStream(path).pipe(response)
  } catch {
    response.writeHead(404).end()
  }
})
await new Promise((ready) => server.listen(0, '127.0.0.1', ready))

const start = performance.now()
const data = {},
  errors = []
let browser, elapsed
try {
  browser = await launchChromium()
  const page = await browser.newPage({ viewport })
  page.setDefaultTimeout(60000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.goto(
    'http://127.0.0.1:' + server.address().port + '/studio.html' + (!shadows ? '?noshadow' : ''),
  )
  await page.waitForFunction(() => typeof window.studio?.capture === 'function')
  for (const bike of chosen) {
    const path = '/models/' + bike + '.glb'
    const sha256 = hash(await readFile(join(assets, bike + '.glb')))
    const model = await page.evaluate(
      ([path, bike]) => window.studio.load(path, bike),
      [path, bike],
    )
    const frames = {}
    for (const view of views) {
      const { jpeg, ...info } = await page.evaluate((view) => window.studio.capture(view), view)
      const shot = Buffer.from(jpeg.split(',')[1], 'base64')
      assert.ok(shot.length > 8_000, bike + '/' + view + ' appears blank')
      await writeFile(dir + bike + '-' + view + '.jpg', shot, { flag: 'wx' })
      frames[view] = info
    }
    data[bike] = { sha256, ...model, frames }
    elapsed = (performance.now() - start) / 1000
    console.log(bike, views.length, 'views after', elapsed.toFixed(1), 's')
  }
  assert.deepEqual(errors, [])
} finally {
  saveJSON(dir + 'studio.json', { viewport, software, shadows, elapsed, errors, data })
  await browser?.close()
  await new Promise((done) => server.close(done))
}
