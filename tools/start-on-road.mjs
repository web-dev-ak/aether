import { strict as assert } from 'node:assert'

// Benchmarks set their biome through URL or local storage before boot. Open
// the On Road picker and confirm the currently selected route, never pick a
// different card or rewrite a preset to match the new title layout.
export async function startOnRoad(page, via = 'pointer') {
  const configured = await page.evaluate(() => window.aether?.ride?.c?.biome)
  const activate = async (target) => {
    if (via === 'touch') await target.tap()
    else if (via === 'keyboard') {
      await target.focus()
      await page.keyboard.press('Enter')
    } else await target.click()
  }
  await activate(page.locator('#ui.menu [data-do="world-onroad"]'))
  const current = page.locator(
    '#ui.world .atlas-strip [data-world][aria-pressed="true"]',
  )
  await current.waitFor({ state: 'visible' })
  if (Number.isInteger(configured))
    assert.equal(
      Number(await current.getAttribute('data-world')),
      configured,
      'On Road kept the configured benchmark world',
    )
  await activate(page.locator('#ui.world [data-do="world-ride"]'))
  await page.locator('#ui.ride').waitFor({ state: 'visible' })
}
