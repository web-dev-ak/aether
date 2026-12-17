// Browser integration test for the real shipping UI, world loading, and save slot.
// Build first with npm run build (or use AETHER_UI_BUILD_DIR for another production outDir).
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { hash, newRun, saveJSON } from './run-output.mjs'

const names = [
  'Alpine Pass',
  'Himalayan Ridge',
  'Western Ghats',
  'Flower Valley',
  'Pacific Coast',
  'Autumn Forest',
  'Sakura Hills',
  'Red Canyon',
  'Nordic Winter',
  'Night Highway',
  'Endless Journey',
  'Fjord Road',
  'Golden Plains',
  'Old Growth Forest',
  'Highland Moor',
]
const dir = newRun('world-menu')
const software = process.env.PW_SOFTWARE_WEBGL === '1'
const outDir = process.env.AETHER_UI_BUILD_DIR || 'dist'
const kind = process.env.AETHER_MENU_VARIANT || 'both'
assert.ok(['desktop', 'touch', 'both'].includes(kind), 'Invalid AETHER_MENU_VARIANT')
const timeout = software ? 150000 : 50000
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
const url = server.resolvedUrls.local[0]
const started = performance.now()
const errors = []
const report = { build: 'production', softwareWebGL: software, settings: {}, runs: {}, errors }
async function packedPreviewAudit() {
  const path = join(outDir, 'assets/world-previews')
  const provenance = JSON.parse(await readFile(join(path, 'provenance.json'), 'utf8'))
  assert.equal(provenance.previews.length, names.length)
  let bytes = 0
  const hashes = []
  for (const id of names.keys()) {
    const entries = provenance.previews.filter((e) => e.id === id)
    assert.equal(entries.length, 1, 'One provenance record per route')
    const entry = entries[0]
    assert.equal(entry.file, id + '.webp')
    const file = await readFile(join(path, entry.file))
    assert.equal(file.length, entry.bytes)
    assert.equal(hash(file), entry.sha256)
    assert.equal(file.subarray(8, 12).toString(), 'WEBP')
    hashes.push(entry.sha256)
    bytes += file.length
  }
  assert.equal(new Set(hashes).size, names.length, 'Each world has its own preview image')
  assert.equal(bytes, provenance.totalBytes)
  assert.ok(bytes < 1024 * 1024, 'Combined preview transfer budget: 1 MiB')
  return { count: hashes.length, bytes, sourceRevision: provenance.sourceRevision }
}
const prefs = {
  biome: 12,
  seed: 8347291,
  bike: 0,
  mute: true,
  rate: 0,
  reducedMotion: true,
  hud: 0,
  ...(software
    ? {
        quality: 0,
        density: 0.15,
        scale: 0.48,
        shadow: 0,
        dynamic: false,
        film: false,
        limit: 24,
        blur: 0,
      }
    : {}),
}
report.settings = prefs
let browser
try {
  report.packedPreviews = await packedPreviewAudit()
  browser = await launchChromium()
  for (const touch of [false, true]) {
    const label = touch ? 'touch' : 'desktop'
    if (kind !== 'both' && kind !== label) continue
    const viewport = touch
      ? { width: 390, height: 844 }
      : software
        ? { width: 900, height: 580 }
        : { width: 1280, height: 800 }
    const result = { viewport, previews: [], actions: [], captures: [], checkpointsMs: {} }
    report.runs[label] = result
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor: 1,
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(timeout)
    const record = (name) => {
      result.actions.push(name)
      result.checkpointsMs[name] = Math.round(performance.now() - started)
      console.log(label, name)
    }
    page.on('pageerror', (e) => errors.push(label + ': ' + e.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(label + ': ' + message.text())
    })
    page.on('response', (response) => {
      if (response.status() >= 400)
        errors.push(label + ': ' + response.status() + ' ' + response.url())
    })
    await page.addInitScript((preferences) => {
      if (localStorage.getItem('aether-1')) return
      localStorage.setItem('aether-1', JSON.stringify(preferences))
      localStorage.setItem(
        'ride',
        JSON.stringify({
          version: 1,
          c: { ...preferences, biome: 6, bike: 4, seed: 583177 },
          m: { s: 4200, d: 1.7, v: 0, km: 4.2, rpm: 1120 },
          at: 1680100000000,
        }),
      )
    }, prefs)
    const area = page.locator('#ui')
    const atlas = area.locator('.route-atlas')
    const button = (id) => area.locator(`[data-do="${id}"]`).last()
    const tile = (id) => atlas.locator(`.atlas-strip [data-world="${id}"]`)
    const title = atlas.locator('[data-world-title]')
    const hero = atlas.locator('[data-world-hero]')
    async function hit(target) {
      if (!software) return touch ? target.tap() : target.click()
      // A software GPU can hold the renderer's animation frames while
      // Playwright waits for stability. Keep real pointer/touch interaction:
      // scroll the button into view and first check its actual hit target.
      const point = await target.evaluate((el) => {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
        const box = el.getBoundingClientRect()
        const x = (Math.max(0, box.left) + Math.min(innerWidth, box.right)) / 2
        const y = (Math.max(0, box.top) + Math.min(innerHeight, box.bottom)) / 2
        const visible =
          box.width > 0 &&
          box.height > 0 &&
          !el.matches(':disabled') &&
          (el === document.elementFromPoint(x, y) || el.contains(document.elementFromPoint(x, y)))
        return { x, y, visible, label: el.getAttribute('data-do') }
      })
      assert.ok(point.visible, 'Unreachable ' + JSON.stringify(point))
      if (touch) await page.touchscreen.tap(point.x, point.y)
      else await page.mouse.click(point.x, point.y)
    }
    const click = (id) => hit(button(id))
    const press = (key) => page.keyboard.press(key)
    const mode = async (name) => await page.locator('#ui.' + name).waitFor({ state: 'visible' })
    const currentPrefs = () => page.evaluate(() => JSON.parse(localStorage.getItem('aether-1')))
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('ride')))
    const place = (name) =>
      page.waitForFunction(
        (name) => document.querySelector('#ui.ride #place')?.textContent === name,
        name,
      )
    async function draftIs(id, image = true) {
      assert.equal((await title.textContent()).trim(), names[id])
      assert.equal(await tile(id).getAttribute('aria-pressed'), 'true')
      assert.equal(await atlas.locator('.atlas-strip [aria-pressed="true"]').count(), 1)
      if (!image) return
      const loaded = await hero.evaluate(async (element) => {
        const img = element instanceof HTMLImageElement ? element : element.querySelector('img')
        if (!img) throw Error('Selected route is missing its image')
        await img.decode()
        return {
          path: new URL(img.currentSrc || img.src, location.href).pathname,
          width: img.naturalWidth,
          height: img.naturalHeight,
          alt: img.alt,
          rendered: img.getBoundingClientRect().width > 0 && img.getBoundingClientRect().height > 0,
        }
      })
      assert.ok(loaded.path.endsWith('/world-previews/' + id + '.webp'), JSON.stringify(loaded))
      assert.ok(
        loaded.width >= 320 && loaded.height >= 200 && loaded.alt.trim() && loaded.rendered,
        JSON.stringify(loaded),
      )
      result.previews.push({ id, name: names[id], ...loaded })
    }
    async function frameFits() {
      const geometry = await atlas.evaluate((el) => {
        const box = el.getBoundingClientRect()
        const documentRect = document.documentElement.getBoundingClientRect()
        return {
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
          viewportWidth: innerWidth,
          viewportHeight: innerHeight,
          horizontalOverflow:
            Math.max(document.documentElement.scrollWidth, documentRect.width) - innerWidth,
        }
      })
      assert.ok(
        geometry.x >= -1 &&
          geometry.x < 2 &&
          geometry.y >= -1 &&
          geometry.y < 2 &&
          geometry.width >= geometry.viewportWidth - 2 &&
          geometry.height >= geometry.viewportHeight - 2 &&
          geometry.horizontalOverflow <= 2,
        JSON.stringify(geometry),
      )
    }
    async function screenshot() {
      if (process.env.AETHER_SKIP_MENU_CAPTURE === '1') return
      const file = 'world-menu-' + label + '.jpg'
      try {
        if (software && !touch) await page.setViewportSize({ width: 1280, height: 800 })
        await page.evaluate(() => document.fonts.ready.then(() => {}))
        await page.screenshot({ path: dir + file, quality: 94, timeout: software ? 25000 : 12000 })
        result.captures.push(file)
      } catch (error) {
        // Functional coverage is still valid if the software compositor cannot
        // produce a screenshot. Report its failure separately.
        result.captureError = error.message
      } finally {
        if (software && !touch) await page.setViewportSize(viewport)
      }
    }
    try {
      await page.goto(url)
      await page.locator('#loading').waitFor({ state: 'detached' })
      assert.equal(
        await page.evaluate(() => typeof window.aether),
        'undefined',
        'Expected a production bundle',
      )
      record('Production bundle ready')
      assert.ok(await button('resume').isVisible())
      assert.match((await button('resume').getAttribute('title')) || '', /Sakura Hills/)
      const initialSave = await saved()
      await click('world-onroad')
      await atlas.waitFor({ state: 'visible' })
      await frameFits()
      record('Route Atlas opened through real pointer input')
      assert.equal(await atlas.locator('select[data-key="biome"]').count(), 0)
      assert.equal(await atlas.locator('.atlas-strip [data-world]').count(), names.length)
      await draftIs(12, false)
      const initialPrefs = await currentPrefs()
      for (let id = 0; id < names.length; id++) {
        await hit(tile(id))
        await draftIs(id)
      }
      assert.equal(new Set(result.previews.map((row) => row.alt)).size, names.length)
      assert.deepEqual(await currentPrefs(), initialPrefs)
      assert.deepEqual(await saved(), initialSave)
      record('All 15 selected previews decoded with distinct alt text; browsing persisted nothing')
      if (touch) {
        await page.setViewportSize({ width: 844, height: 390 })
        await frameFits()
        await hit(tile(12))
        await draftIs(12, false)
        await page.setViewportSize(viewport)
        await frameFits()
        await hit(tile(11))
        await draftIs(11, false)
        record('Touch selection and portrait/landscape coverage')
      } else {
        const cardOrder = await atlas
          .locator('.atlas-strip [data-world]')
          .evaluateAll((cards) => cards.map((card) => Number(card.dataset.world)))
        await tile(cardOrder.at(-1)).focus()
        await press('Home')
        await draftIs(cardOrder[0], false)
        await press('ArrowRight')
        await draftIs(cardOrder[1], false)
        await press('Enter')
        await draftIs(cardOrder[1], false)
        await press('End')
        await draftIs(cardOrder.at(-1), false)
        const focused = await page.evaluate(() => document.activeElement?.dataset.world)
        assert.equal(focused, String(cardOrder.at(-1)))
        assert.deepEqual(await currentPrefs(), initialPrefs)
        await press('Escape')
        await mode('menu')
        await click('world-onroad')
        await draftIs(12, false)
        record('Keyboard roving focus, Home/End, Enter as preview, Escape resets draft')
        const setup = atlas.locator('details.atlas-setup')
        await setup.locator('summary').click()
        const draftSeed = setup.locator('[data-key="seed"]')
        const trace = atlas.locator('[data-world-trace]')
        const originalTrace = await trace.getAttribute('d')
        await draftSeed.fill('527312')
        await draftSeed.blur()
        await setup.locator('select[data-key="weather"]').selectOption('5')
        assert.equal(await atlas.locator('[data-world-seed]').textContent(), '527312')
        assert.notEqual(await trace.getAttribute('d'), originalTrace)
        assert.deepEqual(await currentPrefs(), initialPrefs)
        assert.deepEqual(await saved(), initialSave)
        await press('Escape')
        await mode('menu')
        await click('world-onroad')
        await draftIs(12, false)
        assert.equal(
          await setup.locator('[data-key="seed"]').inputValue(),
          String(initialPrefs.seed),
        )
        record('Seed trace and weather stage in Route setup and are discarded on cancellation')
        await setup.locator('summary').click()
        const geometryKeys = ['seed', 'bends', 'hills', 'peaks', 'width', 'surface', 'rate']
        await draftSeed.fill('527312')
        await draftSeed.blur()
        const beforeSignature = Object.fromEntries(
          await Promise.all(
            geometryKeys.map(async (key) => [
              key,
              await setup.locator('[data-key="' + key + '"]').inputValue(),
            ]),
          ),
        )
        await click('fjord')
        await draftIs(11, false)
        const fjordWidth = await setup.locator('[data-key="width"]').inputValue()
        assert.notEqual(
          fjordWidth,
          beforeSignature.width,
          'Signature setup should stage actual route geometry',
        )
        await setup.locator('summary').click()
        await hit(tile(13))
        await draftIs(13, false)
        await setup.locator('summary').click()
        for (const key of geometryKeys) {
          assert.equal(
            await setup.locator('[data-key="' + key + '"]').inputValue(),
            beforeSignature[key],
            key,
          )
        }
        assert.deepEqual(await currentPrefs(), initialPrefs)
        await press('Escape')
        await mode('menu')
        await click('world-onroad')
        await draftIs(12, false)
        record('Leaving staged Fjord signature restores the original route settings')
        if (process.env.AETHER_SKIP_FAKE_PAD !== '1') {
          // Drive the gamepad API with a test double, not by calling game logic.
          // This verifies polling and button-edge behavior, not physical hardware.
          await page.evaluate(() => {
            let state = -1
            Object.defineProperty(navigator, 'getGamepads', {
              configurable: true,
              value: () => [
                {
                  axes: [0, 0, 0, 0],
                  buttons: Array.from({ length: 16 }, (_, i) => ({
                    pressed: i === state,
                    value: +(i === state),
                  })),
                },
              ],
            })
            window.setMapTestPad = (button) => {
              state = button
            }
          })
          await page.evaluate(() => window.setMapTestPad(15))
          await page.waitForFunction(
            (expected) => document.querySelector('[data-world-title]')?.textContent === expected,
            names[13],
          )
          await draftIs(13, false)
          assert.deepEqual(await currentPrefs(), initialPrefs)
          await page.evaluate(() => window.setMapTestPad(1))
          await mode('menu')
          await page.evaluate(() => {
            delete navigator.getGamepads
            delete window.setMapTestPad
          })
          assert.deepEqual(await currentPrefs(), initialPrefs)
          await click('world-onroad')
          await draftIs(12, false)
          record('Simulated gamepad D-pad previews without applying; B backs out')
        }
      }
      if (!touch) await hit(tile(11))
      await draftIs(11, false)
      await screenshot()
      await click('back')
      await mode('menu')
      assert.deepEqual(await currentPrefs(), initialPrefs)
      await click('world-onroad')
      await draftIs(12, false)
      await hit(tile(13))
      await click('world-apply')
      await mode('menu')
      assert.equal((await currentPrefs()).biome, 13)
      assert.deepEqual(await saved(), initialSave)
      assert.match((await button('resume').getAttribute('title')) || '', /Sakura Hills/)
      record('Title map confirm applies selection but preserves saved ride and returns to menu')
      if (!touch) {
        await click('garage')
        await mode('garage')
        assert.match(await area.locator('.garage-spec h2').textContent(), /Vortex/)
        await click('next')
        assert.match(await area.locator('.garage-spec h2').textContent(), /Spectre/)
        await click('back')
        await click('settings')
        await mode('settings')
        await click('tab1')
        assert.ok(await area.locator('[data-key="quality"]').isVisible())
        await click('back')
        assert.deepEqual(await saved(), initialSave)
        record('Garage bike cycle and settings remain usable; saved slot preserved')
        await click('resume')
        await place('Sakura Hills')
        await click('pause')
        await mode('pause')
        await click('world')
        await draftIs(6, false)
        const pausedRoute = await currentPrefs()
        const pausedSave = (await saved()).c.biome
        await hit(tile(7))
        await press('Escape')
        await mode('pause')
        assert.equal((await currentPrefs()).biome, pausedRoute.biome)
        assert.equal((await saved()).c.biome, pausedSave)
        await click('world')
        await draftIs(6, false)
        await hit(tile(11))
        assert.equal(
          await button('world-ride').count(),
          0,
          'Starting a new ride is a title-only choice',
        )
        await click('world-apply')
        await mode('pause')
        assert.equal((await currentPrefs()).biome, 11)
        // There are two back controls in Pause. Escape resumes the active road.
        await press('Escape')
        await place('Fjord Road')
        record(
          'Continue restores old destination; Escape abandons paused preview; confirm resumes on Fjord Road',
        )
        await click('quick')
        await mode('quick')
        assert.equal(await area.locator('select[data-key="biome"]').count(), 0)
        await click('world')
        await draftIs(11, false)
        await hit(tile(0))
        await click('back')
        await mode('quick')
        assert.equal((await currentPrefs()).biome, 11)
        await click('back')
        await place('Fjord Road')
        await click('pause')
        await click('menu')
        await mode('menu')
        record('Quick settings opens visual selector and returns without applying preview')
      }
      await click('world-onroad')
      await hit(tile(5))
      await click('world-ride')
      await place('Autumn Forest')
      assert.equal((await currentPrefs()).biome, 5)
      const speed = await page.locator('#speed').textContent()
      assert.ok(Number(speed) > 0, 'Expected a nonzero speed on new Autumn Forest ride')
      record('Ride this world starts real Autumn Forest ride with active HUD and positive speed')
    } catch (error) {
      result.failure = error.message
      throw error
    } finally {
      await page.close()
    }
  }
  assert.deepEqual(errors, [])
} finally {
  saveJSON(dir + 'results.json', report)
  await browser?.close()
  await server.close()
}
