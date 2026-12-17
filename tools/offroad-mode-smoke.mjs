// Build first with npm run build. This navigates the real production app;
// contact, free-travel and mesh seams are checked separately in the CPU tests.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { launchChromium } from './browser-launch.mjs'
import { newRun, saveJSON } from './run-output.mjs'

const dir = newRun('offroad-mode')
const software = process.env.PW_SOFTWARE_WEBGL === '1'
const touch = process.env.AETHER_OFFROAD_TOUCH === '1'
const extended = process.env.AETHER_OFFROAD_EXTENDED === '1'
const outDir = process.env.AETHER_UI_BUILD_DIR || 'dist'
const viewport = touch
  ? { width: 390, height: 844 }
  : { width: 900, height: 580 }
const timeLimit = software ? 150_000 : 55_000
const regions = [
  'Caucasus Steppe',
  'Icelandic Highlands',
  'Patagonian Steppe',
  'Chachuna Valley',
]
const report = {
  production: true,
  software,
  touch,
  viewport,
  previews: [],
  actions: [],
  errors: [],
}
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 0 },
})
let browser
try {
  browser = await launchChromium()
  const page = await browser.newPage({
    viewport,
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: 'reduce',
    deviceScaleFactor: 1,
  })
  page.setDefaultTimeout(timeLimit)
  page.on('pageerror', (error) => report.errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') report.errors.push(message.text())
  })
  page.on('response', (response) => {
    if (response.status() >= 400)
      report.errors.push(response.status() + ' ' + response.url())
  })
  if (software)
    await page.addInitScript(() => {
      if (!localStorage.getItem('aether-1'))
        localStorage.setItem(
          'aether-1',
          JSON.stringify({
            quality: 0,
            scale: 0.4,
            density: 0.12,
            film: false,
            blur: 0,
            dynamic: false,
            shadow: 0,
            mute: true,
            limit: 24,
          }),
        )
    })
  const start = performance.now()
  function pass(label) {
    const ms = Math.round(performance.now() - start)
    report.actions.push({ label, ms })
    console.log(ms + ' ms', label)
  }
  const ui = page.locator('#ui')
  const mode = (name) =>
    page.locator('#ui.' + name).waitFor({ state: 'visible' })
  const button = (action) => ui.locator('[data-do="' + action + '"]').last()
  const prefs = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('aether-1') || '{}'))
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('ride') || 'null'))
  const draftBase = async () => {
    const { biome, offroad, trail, seed } = await prefs()
    return { biome, offroad, trail, seed, save: await saved() }
  }
  async function hit(target) {
    await target.waitFor({ state: 'visible' })
    if (!software) return touch ? target.tap() : target.click()
    // Native coordinates, not JS clicks. Software WebGL can starve actionability frames.
    const { x, y, reachable } = await target.evaluate((node) => {
      node.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
        behavior: 'instant',
      })
      const b = node.getBoundingClientRect()
      const x = (Math.max(0, b.left) + Math.min(innerWidth, b.right)) / 2
      const y = (Math.max(0, b.top) + Math.min(innerHeight, b.bottom)) / 2
      return {
        x,
        y,
        reachable:
          node.contains(document.elementFromPoint(x, y)) &&
          !node.matches(':disabled'),
      }
    })
    assert.ok(
      reachable,
      'No real hit target: ' + (await target.getAttribute('data-do')),
    )
    if (touch) await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
  }
  const click = (action) => hit(button(action))
  const back = () => (touch ? click('back') : page.keyboard.press('Escape'))
  const place = ui.locator('#place')
  const title = ui.locator('[data-world-title]')
  const hero = ui.locator('[data-world-hero]')
  const trail = ui.locator('input[data-key="trail"]')
  const roamSurface = ui.locator('#roam-surface')
  async function capture(name) {
    if (process.env.AETHER_OFFROAD_CAPTURE !== '1') return
    try {
      await page.screenshot({
        path: dir + name + '.jpg',
        quality: 89,
        timeout: 12_000,
      })
      ;(report.captures ??= []).push(name + '.jpg')
    } catch (error) {
      ;(report.captureLimitations ??= []).push(
        name + ': ' + error.message.split('\n')[0],
      )
    }
  }
  async function location(name) {
    await mode('ride')
    await page.waitForFunction(
      (name) =>
        document.querySelector('#ui.ride #place')?.textContent?.trim() ===
          name &&
        Number(document.querySelector('#ui.ride #speed')?.textContent) > 0,
      name,
    )
    return {
      place: (await place.textContent()).trim(),
      speed: Number(await ui.locator('#speed').textContent()),
    }
  }

  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#loading').waitFor({ state: 'detached' })
  assert.equal(
    await page.evaluate(() => typeof window.aether),
    'undefined',
    'Expected production, not a debug bundle',
  )
  await mode('menu')
  assert.equal(await saved(), null, 'Expected an unsaved first run')
  assert.match(await button('world-onroad').textContent(), /On\s+Road/i)
  assert.match(await button('world-offroad').textContent(), /Off\s+Road/i)
  pass('Fresh title offers the separate On Road and Off Road entries')

  const pristine = await draftBase()
  if (!touch && extended) {
    await page.evaluate(() => document.activeElement?.blur())
    await page.keyboard.press('Enter')
    await mode('world')
    assert.equal(
      await button('world-onroad').getAttribute('aria-pressed'),
      'true',
    )
    assert.equal((await title.textContent()).trim(), 'Endless Journey')
    await back()
    await mode('menu')
    assert.deepEqual(await draftBase(), pristine)
    pass('Fresh Enter from the document body opens the default On Road Atlas')
  }
  await click('world-onroad')
  await mode('world')
  assert.equal(await ui.locator('button[data-do^="world-pick-"]').count(), 15)
  assert.equal(await ui.locator('button[data-do^="offroad-pick-"]').count(), 0)
  await back()
  await mode('menu')
  assert.deepEqual(await draftBase(), pristine)
  pass(
    'The existing 15 On Road choices remain selectable without writing a ride',
  )

  await click('world-offroad')
  await mode('world')
  assert.equal(
    await ui.locator('button[data-do^="offroad-pick-"]').count(),
    regions.length,
  )
  assert.equal(await ui.locator('button[data-do^="world-pick-"]').count(), 0)
  for (const [i, region] of regions.entries()) {
    const key = 'offroad-pick-' + (i + 1)
    await click(key)
    assert.equal((await title.textContent()).trim(), region)
    assert.equal(await button(key).getAttribute('aria-pressed'), 'true')
    const art = await hero.evaluate(async (image) => {
      await image.decode()
      return {
        path: new URL(image.currentSrc || image.src).pathname,
        width: image.naturalWidth,
        height: image.naturalHeight,
        alt: image.alt,
      }
    })
    assert.ok(
      art.width >= 320 && art.height >= 160,
      region + ' decoded preview',
    )
    assert.ok(art.alt.length > 0, region + ' meaningful preview alt text')
    report.previews.push({ region, ...art })
    assert.deepEqual(
      await draftBase(),
      pristine,
      'A preview must not overwrite the active mode or save',
    )
  }
  assert.equal(
    new Set(report.previews.map(({ path }) => path)).size,
    regions.length,
  )
  const trace = ui.locator('[data-world-trace]')
  assert.equal(await trail.isChecked(), true)
  assert.ok(await trace.getAttribute('d'))
  await hit(trail.locator('xpath=ancestor::label[1]'))
  assert.equal(await trail.isChecked(), false)
  assert.equal(await trace.getAttribute('d'), '')
  assert.deepEqual(await draftBase(), pristine)
  await hit(trail.locator('xpath=ancestor::label[1]'))
  assert.equal(await trail.isChecked(), true)
  assert.ok(await trace.getAttribute('d'))
  assert.match(await button('world-ride').textContent(), /Start off-road ride/i)
  await capture('offroad-region-selector')
  await back()
  await mode('menu')
  assert.deepEqual(await draftBase(), pristine)
  pass(
    'All four Off Road regions show distinct decoded previews, with Escape/Back leaving the save untouched',
  )

  await click('world-offroad')
  await mode('world')
  await click('offroad-pick-4')
  await click('world-ride')
  report.offroad = await location(regions[3])
  const first = await saved()
  assert.equal(first.c.offroad, 4)
  assert.equal(first.c.trail, true)
  assert.ok([first.m.s, first.m.d].every(Number.isFinite))
  assert.equal((await roamSurface.textContent()).trim(), 'ON TRAIL')
  assert.match(
    (await ui.locator('#roam-heading').textContent()).trim(),
    /^[NSEW]{1,2} \d{1,3}°$/,
  )
  assert.equal(await ui.locator('#auto').count(), 0)
  pass(
    'Chachuna Valley starts a real ride with an Off Road save and the default visible trail',
  )

  if (extended && !touch) {
    await page.keyboard.down('w')
    await page.keyboard.down('d')
    try {
      await page.waitForFunction(
        () =>
          document.querySelector('#roam-surface')?.textContent === 'FREE ROAM',
        null,
        { timeout: software ? 50_000 : 12_000 },
      )
    } finally {
      await page.keyboard.up('d')
      await page.keyboard.up('w')
    }
    pass(
      'Live keyboard steering leaves the trail without changing the selected region',
    )
  }

  await click('pause')
  await mode('pause')
  const running = await draftBase()
  await click('world')
  await mode('world')
  await click('world-onroad')
  assert.equal(await ui.locator('button[data-do^="world-pick-"]').count(), 15)
  await click('world-pick-12')
  assert.equal((await title.textContent()).trim(), 'Golden Plains')
  assert.match(await button('world-apply').textContent(), /Use this world/i)
  await back()
  await mode('pause')
  assert.deepEqual(await draftBase(), running)
  if (extended) {
    await click('world')
    await mode('world')
    assert.equal(await trail.isChecked(), true)
    await hit(trail.locator('xpath=ancestor::label[1]'))
    assert.equal(await trail.isChecked(), false)
    assert.deepEqual(await draftBase(), running)
    await click('world-apply')
    await mode('pause')
    assert.equal((await prefs()).trail, false)
    pass(
      'Explicit Apply turns the optional trail off for the active Off Road ride',
    )
  }
  await click('menu')
  await mode('menu')
  const session = await saved()
  assert.equal(session.c.offroad, 4)
  assert.match(await button('resume').textContent(), /Chachuna Valley/i)
  pass(
    'Switching the draft back to On Road from Pause does not replace the active Off Road trip',
  )

  await click('world-onroad')
  await mode('world')
  await click('world-pick-12')
  await back()
  await mode('menu')
  assert.deepEqual(await saved(), session)
  if (extended) {
    await page.reload()
    await page.locator('#loading').waitFor({ state: 'detached' })
    await mode('menu')
    assert.deepEqual(await saved(), session)
    assert.match(await button('resume').textContent(), /Chachuna Valley/i)
    pass('A full reload retains the existing save with the trail disabled')
  }
  await click('resume')
  await mode('ride')
  const restored = await saved()
  report.continued = await location(regions[3])
  if (extended)
    assert.equal((await roamSurface.textContent()).trim(), 'FREE ROAM')
  assert.equal(restored.c.offroad, 4)
  assert.equal(restored.c.seed, session.c.seed)
  assert.equal(restored.c.bike, session.c.bike)
  assert.equal(restored.c.trail, session.c.trail)
  assert.ok(
    Math.hypot(restored.m.s - session.m.s, restored.m.d - session.m.d) < 5,
  )
  pass(
    'Continue restores the Off Road region, trail, bike, seed and both axes of the saved position',
  )

  await click('pause')
  await mode('pause')
  await click('menu')
  await mode('menu')
  const previousOffroad = await saved()
  await click('world-onroad')
  await mode('world')
  await click('world-pick-12')
  assert.deepEqual(await saved(), previousOffroad)
  await click('world-ride')
  report.onroad = await location('Golden Plains')
  const roadTrip = await saved()
  assert.equal(roadTrip.c.offroad, 0)
  assert.equal(roadTrip.c.biome, 12)
  assert.equal(await ui.locator('#roam-surface').count(), 0)
  assert.equal(await ui.locator('#auto').count(), 1)
  pass(
    'Explicitly starting an On Road world returns to the original road ride mode',
  )
  if (extended) {
    // Check the converse preservation rule with a genuine road session.
    if (!touch) {
      await page.keyboard.down('w')
      try {
        await page.waitForFunction(
          () => Number(document.querySelector('#speed')?.textContent) > 16,
        )
      } finally {
        await page.keyboard.up('w')
      }
    }
    await click('pause')
    await mode('pause')
    await click('menu')
    await mode('menu')
    const roadSave = await saved()
    assert.equal(roadSave.c.offroad, 0)
    assert.equal(roadSave.c.biome, 12)
    await click('world-offroad')
    await mode('world')
    await click('offroad-pick-2')
    assert.equal((await title.textContent()).trim(), 'Icelandic Highlands')
    await back()
    await mode('menu')
    assert.deepEqual(await saved(), roadSave)
    await page.reload()
    await page.locator('#loading').waitFor({ state: 'detached' })
    await mode('menu')
    assert.deepEqual(await saved(), roadSave)
    await click('resume')
    await mode('ride')
    const returned = await saved()
    assert.equal(returned.c.offroad, 0)
    assert.equal(returned.c.biome, 12)
    assert.equal(returned.c.seed, roadSave.c.seed)
    assert.equal(returned.c.bike, roadSave.c.bike)
    assert.ok(
      Math.hypot(returned.m.s - roadSave.m.s, returned.m.d - roadSave.m.d) < 5,
    )
    report.roadContinued = await location('Golden Plains')
    pass(
      'A real On Road save survives browsing/cancelling Off Road and a full reload and Continue',
    )
  }
  assert.deepEqual(report.errors, [])
  report.status = 'passed'
} catch (error) {
  report.status = 'failed'
  report.failure = error.message
  throw error
} finally {
  saveJSON(dir + 'results.json', report)
  await browser?.close()
  await server.close()
}
