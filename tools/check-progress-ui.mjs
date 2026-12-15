import { strict as assert } from 'node:assert'
import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { newRun, saveJSON } from './run-output.mjs'

const folder = newRun('tracker')
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
const results = []
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [820, 940],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(pathToFileURL('REALISM_PLAN.html').href)
    const state = await page.evaluate(() => ({
      broken: Array.from(document.querySelectorAll('a[href^="#"]'))
        .filter((a) => !document.getElementById(a.hash.slice(1)))
        .map((a) => a.hash),
      total: tasks.length,
      done: tasks.filter((t) => t.state === 'Done').length,
      active: tasks.filter((t) => t.state === 'In progress').length,
      blocked: tasks.filter((t) => t.state === 'Blocked').length,
      studies: document.querySelectorAll('.viewer').length,
      missing: Array.from(document.images).filter((i) => !i.naturalWidth).length,
      pageWidth: document.documentElement.scrollWidth,
    }))
    assert.deepEqual(state.broken, [])
    assert.equal(state.pageWidth, width)
    assert.equal(state.studies, 8)
    assert.equal(state.missing, 0)
    await page.locator('a.explore[href="#phase-tracker"]').click()
    for (const [name, count] of [
      ['In progress', state.active],
      ['Done', state.done],
      ['Blocked', state.blocked],
      ['All tasks', state.total],
      ['Remaining', state.total - state.done],
    ]) {
      const filter = page.locator('.tracking button').filter({ hasText: name })
      if (!count && name !== 'Remaining') {
        assert(await filter.isDisabled())
        continue
      }
      await filter.click({ timeout: 4000 })
      assert.equal(await page.locator('.task-row:not([hidden])').count(), count)
    }
    await page.screenshot({ path: folder + 'tracker-' + width + '.jpg', quality: 88 })
    const current = page.locator('.task-row:visible a[href^="#task-"]').first()
    const href = await current.getAttribute('href', { timeout: 3000 })
    await current.click()
    await page.waitForURL('**' + href, { timeout: 3000 })
    await page.goto(pathToFileURL('docs/benchmarks/m6-02/compare.html').href)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    for (const bike of ['atlas', 'vortex', 'nomad']) {
      await page.locator('[data-bike="' + bike + '"]').click()
      const angles = ['cockpit', 'bars', 'profile', 'front', 'tail', 'chase']
      assert.equal(await page.locator('#field').isVisible(), bike === 'atlas')
      if (bike === 'atlas') {
        angles.push('trail', 'rack')
        const scenes = page.locator('#field img')
        assert.equal(await scenes.count(), 2)
        await scenes.evaluateAll((images) => Promise.all(images.map((img) => img.decode())))
      }
      for (const angle of angles) {
        await page.locator('select').selectOption(angle)
        for (const id of ['before', 'after']) {
          const shot = page.locator('#' + id)
          assert((await shot.getAttribute('src')).endsWith(id + '/' + bike + '-' + angle + '.jpg'))
          await shot.evaluate((el) => el.decode())
        }
      }
    }
    const slider = page.getByRole('slider')
    for (const [key, split] of [
      ['Home', '0%'],
      ['End', '100%'],
    ]) {
      await slider.press(key)
      assert.equal(
        await page.locator('.stage').evaluate((el) => el.style.getPropertyValue('--split')),
        split,
      )
    }
    await page.locator('[data-bike="atlas"]').click()
    await page.locator('select').selectOption('front')
    await slider.fill('46')
    await page.screenshot({ path: folder + 'bikes-' + width + '.jpg', quality: 88 })
    await page.locator('#subject').click()
    await page.getByRole('heading', { name: 'Rider detail' }).waitFor({ timeout: 4000 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    await page
      .locator('#field img')
      .evaluateAll((images) => Promise.all(images.map((i) => i.decode())))
    for (const bike of ['vortex', 'nomad', 'atlas']) {
      await page.locator('[data-bike="' + bike + '"]').click()
      for (const shot of ['reach', 'turn', 'helmet', 'brake', 'cockpit', 'back']) {
        await page.locator('select').selectOption(shot)
        for (const id of ['before', 'after']) {
          const frame = page.locator('#' + id)
          assert.equal(
            await frame.getAttribute('src'),
            '../m6-rider/' + id + '/' + bike + '-' + shot + '.jpg',
          )
          await frame.evaluate((el) => el.decode())
        }
      }
    }
    await page.screenshot({ path: folder + 'rider-' + width + '.jpg', quality: 92 })
    await page.locator('#subject').click()
    await page.getByRole('heading', { name: 'Bike detail' }).waitFor({ timeout: 4000 })
    for (const folderName of [
      'm4-light',
      'm5-pavement',
      'm4-shadows',
      'm5-landscapes',
      'm5-foliage',
      'm4-motion',
      'm5-verge',
      'm5-canyon',
      'm5-coast',
      'm5-spiti',
      'm5-ghats',
      'm5-crags',
      'm5-bridge',
    ]) {
      const canyon = folderName === 'm5-canyon'
      const coast = folderName === 'm5-coast'
      const spiti = folderName === 'm5-spiti'
      const ghats = folderName === 'm5-ghats'
      const crags = folderName === 'm5-crags'
      const bridges = folderName === 'm5-bridge'
      const verge = folderName === 'm5-verge'
      const motion = folderName === 'm4-motion'
      const shadowStudy = folderName === 'm4-shadows'
      const landscapes = folderName === 'm5-landscapes'
      const foliage = folderName === 'm5-foliage'
      await page.goto(pathToFileURL('docs/benchmarks/' + folderName + '/compare.html').href)
      const views = await page
        .locator('option')
        .evaluateAll((options) => options.map((o) => o.value))
      assert.equal(views.length, shadowStudy ? 11 : landscapes ? 12 : 8)
      for (const shot of views) {
        await page.locator('#scene').selectOption(shot)
        for (const side of ['before', 'after']) {
          const frame = page.locator('#' + side)
          const ext = shadowStudy && ['noon', 'cloud', 'sunset'].includes(shot) ? '.png' : '.jpg'
          const path =
            crags && side === 'before'
              ? '../m5-' +
                (['scree', 'start', 'ridge', 'pass'].includes(shot) ? 'spiti' : 'coast') +
                '/after'
              : side
          assert.equal(await frame.getAttribute('src'), path + '/' + shot + ext)
          await frame.evaluate((el) => el.decode())
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
      }
      await page
        .locator('#scene')
        .selectOption(
          ghats
            ? 'forest'
            : bridges
              ? 'spitientry'
              : crags
                ? 'cut'
                : spiti
                  ? 'river'
                  : coast
                    ? 'bridge'
                    : canyon
                      ? 'valley'
                      : verge
                        ? 'log'
                        : motion
                          ? 'front'
                          : shadowStudy
                            ? 'rail'
                            : landscapes
                              ? 'plains'
                              : foliage
                                ? 'wood'
                                : 'alpine',
        )
      if (foliage || motion || verge || canyon || coast || spiti || ghats || crags || bridges) {
        await page.locator('#zoom').click()
        assert.equal(await page.locator('#zoom').getAttribute('aria-pressed'), 'true')
        assert.ok(
          await page
            .locator('figure')
            .evaluate((el) => el.querySelector('img').clientWidth > el.clientWidth * 2),
        )
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
      }
      await page.locator('input[type=range]').fill('38')
      assert.equal(
        await page.locator('figure').evaluate((el) => el.style.getPropertyValue('--x')),
        '38%',
      )
      await page.screenshot({ path: folder + folderName + '-' + width + '.jpg', quality: 92 })
    }
    assert.deepEqual(errors, [])
    results.push({ width, height, href, ...state })
    await page.close()
  }
  saveJSON(folder + 'tracker.json', results)
  console.log(
    'Verified filters, section links and images at',
    results.map((r) => r.width),
  )
} finally {
  await browser.close()
}
