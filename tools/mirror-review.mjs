// Read back the two live rear views in a paused benchmark build. All GPU
// readbacks and draw counters stay outside the timed ride and shipping game.
import { startOnRoad } from './start-on-road.mjs'
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import { strict as assert } from 'node:assert'
import { writeFileSync } from 'node:fs'
import { newRun, saveJSON } from './run-output.mjs'

const dir = newRun('mirror-review')
const server = await preview({
  build: { outDir: '.source/bench-build' },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await launchChromium()
const errors = [],
  shots = []
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(() =>
    localStorage.setItem(
      'aether-1',
      JSON.stringify({
        bike: 2,
        camera: 2,
        quality: 2,
        shadow: 2,
        dynamic: false,
        scale: 1,
        rate: 0,
        time: 16.5,
        weather: 0,
      }),
    ),
  )
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#loading').waitFor({ state: 'detached', timeout: 60000 })
  await startOnRoad(page, 'keyboard')
  await page.keyboard.press('p')
  await page.addStyleTag({ content: 'body > :not(canvas){display:none!important}' })
  for (const [id, bar] of [
    [2, 0],
    [2, -0.47],
    [2, 0.47],
    [0, 0],
    [3, 0],
    [1, 0],
    [4, 0],
    [5, 0],
  ]) {
    const name = await page.evaluate(
      ({ id, bar }) => {
        const { ride, view, bike, mirrors, menu } = window.aether
        ride.c.bike = id
        menu.mode = 'pause'
        Object.assign(ride.state, {
          s: 38,
          d: 1.5,
          clock: 3,
          v: bar ? 1.5 : 26,
          bar,
          lean: 0,
          heading: 0,
          gas: 0,
          gear: bar ? 1 : 4,
        })
        bike.select()
        bike.mount = 0
        view.reset()
        mirrors.last = -Infinity
        return ride.bike.id + (bar < 0 ? '-left' : bar > 0 ? '-right' : '')
      },
      { id, bar },
    )
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
        ),
    )
    const stats = await page.evaluate(() => {
      const { bike, mirrors, renderer, world } = window.aether
      const scene = world.scene
      const counts = [{}, {}]
      const render = renderer.renderBufferDirect.bind(renderer)
      renderer.renderBufferDirect = (camera, sc, g, m, o, group) => {
        const side = mirrors.cameras.indexOf(camera),
          before = renderer.info.render.triangles
        render(camera, sc, g, m, o, group)
        if (side < 0) return
        const label = o.isSkinnedMesh ? m.name : o.name || m.name || m.type
        const row = counts[side]
        row[label] = (row[label] || 0) + renderer.info.render.triangles - before
      }
      mirrors.last = -Infinity
      try {
        mirrors.draw(performance.now(), true, bike, scene, renderer)
      } finally {
        renderer.renderBufferDirect = render
      }
      const target = mirrors.buffer
      const { width, height } = target
      const pixels = new Uint16Array(width * height * 4)
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d'),
        img = ctx.createImageData(width, height)
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const i = 4 * (y * width + x),
            j = 4 * ((height - 1 - y) * width + x)
          for (let c = 0; c < 3; c++) {
            const h = pixels[j + c],
              e = (h >> 10) & 31,
              m = h & 1023
            const v = h & 32768 ? 0 : e === 0 ? m * 2 ** -24 : (1 + m / 1024) * 2 ** (e - 15)
            img.data[i + c] = 255 * Math.pow(v / (1 + v), 1 / 2.2)
          }
          img.data[i + 3] = 255
        }
      ctx.putImageData(img, 0, 0)
      return {
        png: canvas.toDataURL().split(',')[1],
        counts,
        triangles: counts.map((row) => Object.values(row).reduce((a, b) => a + b, 0)),
        glass: bike.reflector.material.name,
      }
    })
    const { png, ...row } = stats
    writeFileSync(dir + name + '.png', Buffer.from(png, 'base64'))
    await page.screenshot({ path: dir + name + '.jpg', quality: 94 })
    assert.equal(row.glass, 'liveMirror')
    assert(row.triangles.every((n) => n > 0))
    for (const counts of row.counts) {
      assert(counts.Bicep && counts.Jacket && counts.trees, 'missing shoulder or landscape')
      assert(!counts.blades && !counts.liveMirror, 'unneeded detail or feedback in rear pass')
    }
    shots.push({ name, ...row })
    console.log(name, row.triangles)
  }
  // Move the Atlas past fixed survey posts. In the raw render target the
  // left and right halves have opposite screen order to the flipped glass UVs.
  // Use a controlled clock here because readPixels itself stalls the GPU.
  const timing = await page.evaluate(() => {
    const { bike, ride, mirrors, renderer, world } = window.aether
    ride.c.bike = 2
    bike.select()
    const rows = [[], []]
    const target = mirrors.buffer
    const data = new Uint16Array(256 * 144 * 4)
    const material = mirrors.glass.clone()
    material.map = null
    material.fog = false
    material.color.setRGB(8, 0, 8)
    const posts = [-1, 1].map((side) => {
      const post = bike.reflector.clone(false)
      post.geometry = world.stud
      post.material = material
      post.scale.set(2, 58, 1)
      post.quaternion.identity()
      post.layers.mask = mirrors.cameras[0].layers.mask
      post.position.set(4.9 * side, 0.75, 0).applyMatrix4(bike.root.matrixWorld)
      world.scene.add(post)
      return post
    })
    mirrors.last = -Infinity
    try {
      for (let frame = 0; frame < 48; frame++) {
        ride.state.s = 38 + (24 * frame) / 60
        bike.update(ride, 0, 1 / 60, false, false, true, 0)
        const t = 1000 + (frame * 1000) / 60
        mirrors.draw(t, true, bike, world.scene, renderer)
        if (mirrors.last !== t) continue
        for (const [i, cam] of mirrors.cameras.entries()) {
          if (frame && target.viewport.x !== 256 * i) continue
          const p = posts[i].position.clone().project(cam)
          if (p.z > 1 || p.z < -1 || Math.abs(p.x) > 0.95) continue
          renderer.readRenderTargetPixels(target, 256 * i, 0, 256, 144, data)
          let sum = 0,
            n = 0
          for (let j = 0; j < data.length; j += 4) {
            if (data[j] > 0x4400 && data[j + 1] === 0 && data[j + 2] > 0x4400) {
              sum += ((j / 4) % 256) + 0.5
              n++
            }
          }
          const expected = 128 * (1 + p.x)
          rows[i].push({ frame, expected, observed: n ? sum / n : null, pixels: n })
        }
      }
    } finally {
      for (const post of posts) post.removeFromParent()
      material.dispose()
    }
    return rows
  })
  saveJSON(dir + 'posts.json', timing)
  for (const side of timing) {
    assert(side.length >= 6)
    assert(side.every((r) => r.pixels && Math.abs(r.expected - r.observed) < 3))
  }
  assert.deepEqual(errors, [])
  saveJSON(dir + 'review.json', shots)
} finally {
  await browser.close()
  await server.close()
}
