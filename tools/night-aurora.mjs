// Render the production sky shader without streaming a world. This is a
// deterministic sky/occlusion check, not an in-engine map or performance run.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import { hash, newRun, saveJSON } from './run-output.mjs'

const base = process.env.AETHER_AURORA_BASE || '8ec2ebe'
const old = execFileSync('git', ['show', base + ':src/sky.ts'], { encoding: 'utf8' })
const oldBody = old.slice(old.indexOf('  cloudField +')).split('`')[1]
assert.ok(oldBody.includes('return sky+aurora;'), 'Reference must predate the common curtain')
const shade = readFileSync('src/sky.ts')
const target = '/_night-aurora-test-module.mjs'
const virtual = '\0night-aurora-fixture'
const module = [
  "import * as T from 'three'",
  "import { cloudField } from '/src/air.ts'",
  "import { skyShader, starMap, weatherNoise } from '/src/sky.ts'",
  "import { worlds } from '/src/config.ts'",
  "import { offroadCatalog } from '/src/offroad-catalog.ts'",
  'const before = cloudField + ' + JSON.stringify(oldBody),
  'const fixture = ' + install.toString(),
  'fixture(T, skyShader, before, starMap, weatherNoise, worlds, offroadCatalog)',
].join('\n')
const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: ['three'] },
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  plugins: [
    {
      name: 'aether-night-aurora-fixture',
      resolveId(id) {
        if (id === target) return virtual
      },
      load(id) {
        if (id === virtual) return module
      },
      configureServer(s) {
        s.middlewares.use('/night-aurora-fixture', (_req, res) => {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(
            '<!doctype html><meta charset=utf-8><script type=module src="' + target + '"></script>',
          )
        })
      },
    },
  ],
})
await server.listen()
const out = newRun('night-aurora')
let browser
try {
  browser = await launchChromium()
  const page = await browser.newPage({ viewport: { width: 650, height: 386 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(server.resolvedUrls.local[0] + 'night-aurora-fixture')
  await page
    .waitForFunction(() => typeof window.checkNight === 'function')
    .catch((error) => {
      throw new Error(errors.join('\n') || error.message)
    })
  const { images, evidence } = await page.evaluate(() => window.checkNight(), undefined, {
    timeout: 90000,
  })
  for (const [name, png] of Object.entries(images))
    writeFileSync(out + name + '.png', Buffer.from(png.split(',')[1], 'base64'))
  saveJSON(out + 'results.json', {
    scope:
      'Production sky shader with map inputs and a synthetic terrain occluder, not complete game scenes',
    reference: base,
    currentShaderSourceSHA256: hash(shade),
    errors,
    ...evidence,
  })
  assert.deepEqual(errors, [])
  assert.equal(evidence.catalog.length, 19)
  evidence.catalog.forEach(({ map, night, midday }) => {
    assert.ok(night.mean > 0.7, map + ': missing curtain')
    assert.equal(midday.changed, 0, map + ': leaked into daylight')
  })
  assert.ok(evidence.highway.max <= 1, 'Night Highway should not change')
  assert.ok(evidence.highwayWeather.max <= 1, 'Preserve Night Highway’s attenuation')
  assert.ok(evidence.clear.mean > 1.5, 'Clear sky needs a visible curtain')
  assert.ok(
    evidence.dusk.mean > 0 && evidence.dusk.mean < evidence.clear.mean,
    'Curtain should fade in twilight',
  )
  assert.ok(evidence.cloudy.mean < evidence.clear.mean * 0.35, 'Clouds should dim the curtain')
  assert.ok(evidence.hazy.mean < evidence.clear.mean * 0.8, 'Haze should dim the curtain')
  assert.equal(evidence.overcast.changed, 0, 'Fully overcast sky should hide the curtain')
  assert.equal(evidence.inFront.changed, 0, 'Curtain cannot shade opaque terrain')
  assert.ok(evidence.aroundTerrain.mean > 0.7, 'Terrain must not suppress the remaining sky')
  console.log(
    'Aurora verified for',
    evidence.catalog.length,
    'sky profiles; legacy highway max delta',
    evidence.highway.max,
  )
} finally {
  await browser?.close()
  await server.close()
}

function install(T, current, before, starMap, weatherNoise, worlds, offroadCatalog) {
  const width = 640,
    height = 360
  const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true, antialias: false })
  renderer.setSize(width, height)
  renderer.toneMapping = T.ACESFilmicToneMapping
  document.body.appendChild(renderer.domElement)
  const gl = renderer.getContext()
  const tex = weatherNoise()
  const uniforms = {
    weather: { value: tex },
    skyNoise: { value: tex },
    stars: { value: starMap() },
    lightDir: { value: new T.Vector3(0, -1, 0) },
    sun: { value: new T.Vector3(0, -1, 0) },
    fog: { value: new T.Color(0.024, 0.037, 0.062) },
    airOrigin: { value: 0 },
    airClock: { value: 74 },
    clock: { value: 74 },
    economy: { value: 0 },
    highSun: { value: 0 },
    highway: { value: 0 },
    veil: { value: 0 },
    daylight: { value: 0 },
    storm: { value: 0 },
  }
  const vertexShader =
    'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}'
  const without = current.replace('dark+=lightThrough*auroraSky(d);', 'dark+=vec3(0.);')
  if (current === without) throw new Error('Curtain isolation marker not found')
  const shaders = Object.fromEntries(
    Object.entries({ before, current, without }).map(([name, fragmentShader]) => [
      name,
      new T.ShaderMaterial({
        fragmentShader,
        vertexShader,
        uniforms,
        side: T.BackSide,
        depthWrite: false,
      }),
    ]),
  )
  const scene = new T.Scene()
  const dome = new T.Mesh(new T.SphereGeometry(5100, 48, 24), shaders.current)
  dome.renderOrder = 12
  scene.add(dome)
  const cam = new T.PerspectiveCamera(53, width / height, 0.1, 6000)
  cam.lookAt(0.86, 0.24, -0.51)
  cam.updateMatrixWorld()
  const barrier = new T.Mesh(
    new T.PlaneGeometry(1.18, 1.05),
    new T.MeshBasicMaterial({ color: 0x46433b }),
  )
  barrier.quaternion.copy(cam.quaternion)
  barrier.position.copy(cam.getWorldDirection(new T.Vector3()).multiplyScalar(3))
  scene.add(barrier)

  const images = {}
  function draw(version, state, photo) {
    Object.assign(uniforms.daylight, { value: state.daylight ?? 0 })
    Object.assign(uniforms.highway, { value: state.highway ?? 0 })
    Object.assign(uniforms.storm, { value: state.storm ?? 0 })
    Object.assign(uniforms.veil, { value: state.veil ?? 0 })
    Object.assign(uniforms.economy, { value: state.economy ?? 0 })
    const azimuth = state.azimuth ?? 0
    const target = new T.Vector3(0.86, 0.24, -0.51).applyAxisAngle(new T.Vector3(0, 1, 0), azimuth)
    cam.lookAt(target)
    cam.updateMatrixWorld()
    uniforms.sun.value.set(0.1, state.daylight ? 0.26 : -1, 0.2).normalize()
    uniforms.lightDir.value.copy(uniforms.sun.value)
    dome.material = shaders[version]
    barrier.visible = !!state.block
    renderer.render(scene, cam)
    const bytes = new Uint8Array(width * height * 4)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    if (photo) images[photo] = renderer.domElement.toDataURL('image/png')
    return bytes
  }
  function compare(a, b, isMask) {
    let sum = 0,
      max = 0,
      count = 0,
      changed = 0
    for (let i = 0; i < a.length; i += 4) {
      if (isMask) {
        const index = i / 4
        if (
          Math.abs((index % width) - width / 2) > 24 ||
          Math.abs(Math.floor(index / width) - height / 2) > 24
        )
          continue
      }
      let rgb = 0
      for (let k = 0; k < 3; k++) {
        const d = Math.abs(a[i + k] - b[i + k])
        rgb += d
        max = Math.max(max, d)
      }
      sum += rgb
      count++
      if (rgb) changed++
    }
    return { mean: sum / (3 * count), max, changed, pixels: count }
  }
  function change(pose, photo) {
    return compare(draw('current', pose, photo), draw('without', pose))
  }
  window.checkNight = () => {
    const clear = change({}, 'night-shared-after')
    draw('before', {}, 'night-shared-before')
    const catalog = [
      ...worlds.map((map, i) => ({ map, highway: +(i === 9), mode: 'On Road' })),
      ...offroadCatalog.map(({ name }) => ({ map: name, highway: 0, mode: 'Off Road' })),
    ].map(({ map, mode, highway }) => ({
      map,
      mode,
      night: change({ highway, economy: +(mode === 'Off Road') }),
      midday: compare(
        draw('current', { highway, daylight: 1 }),
        draw('before', { highway, daylight: 1 }),
      ),
    }))
    const highway = compare(
      draw('current', { highway: 1 }, 'night-highway-after'),
      draw('before', { highway: 1 }, 'night-highway-before'),
    )
    const veil = 0.27,
      storm = 0.53,
      k = (storm - 0.24) / 0.74
    const lowTransmission = { highway: (1 - k * k * (3 - 2 * k)) * (1 - veil * veil), storm, veil }
    const highwayWeather = compare(
      draw('current', lowTransmission),
      draw('before', lowTransmission),
    )
    const blockedNew = draw('current', { block: true }, 'night-occlusion')
    const blockedOld = draw('without', { block: true })
    return {
      images,
      evidence: {
        width,
        height,
        renderer: gl.getParameter(gl.RENDERER),
        catalog,
        highway,
        highwayWeather,
        clear,
        dusk: change({ daylight: 0.52 }, 'dusk'),
        cloudy: change({ storm: 0.87 }, 'cloudy'),
        hazy: change({ veil: 0.85 }, 'hazy'),
        overcast: change({ storm: 1 }),
        daytime: change({ daylight: 1 }, 'daytime'),
        opposingSky: change({ azimuth: Math.PI }, 'night-opposing'),
        inFront: compare(blockedNew, blockedOld, true),
        aroundTerrain: compare(blockedNew, blockedOld),
      },
    }
  }
}
