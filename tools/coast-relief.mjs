import { terrarium } from './terrarium.mjs'
import fs from 'node:fs/promises'
import sharp from 'sharp'
import assert from 'node:assert/strict'

// Big Sur runs roughly NW to SE here. Constant x+y gives a transect
// from open water toward the Santa Lucia ridges, perpendicular to shore.
const { at, width, height } = await terrarium(661, 1604, 5, 4, -5000, 2400)
const rows = 512,
  cols = 192
const pixels = Buffer.alloc(rows * cols * 3)
const sections = []
const shore = []
for (let i = -40; i < rows + 40; i++) {
  const s = Math.round(480 + i * 2.5)
  // Ignore water, very low tidal flats and isolated rocks. The first
  // sustained rise is an estimate of the cliff toe, not a tidal datum.
  let x = Math.max(0, s - height + 1)
  while (
    x < width &&
    !(
      at(x, s - x) > 6 &&
      at(x + 4, s - x - 4) > 6 &&
      at(x + 9, s - x - 9) > 6 &&
      at(x + 16, s - x - 16) > 6
    )
  )
    x++
  assert.ok(x > 0 && x + cols < width && s - x >= cols && s - x < height - 1)
  shore.push(x - s / 2)
}
const median = shore.map((v, i) =>
  i < 2 || i >= shore.length - 2 ? v : shore.slice(i - 2, i + 3).sort((a, b) => a - b)[2],
)
for (let i = 0; i < rows; i++) {
  const s = Math.round(480 + i * 2.5)
  const j = i + 40
  const coast = median.slice(j - 3, j + 4).reduce((a, b) => a + b) / 7
  const trend = median.slice(j - 40, j + 41).reduce((a, b) => a + b) / 81
  const x = Math.round(s / 2 + coast),
    y = s - x
  assert.ok(x >= 2 && x + cols + 2 < width && y >= cols + 2 && y + 2 < height)
  const sample = (d) =>
    Math.max(0, (at(x + d, y - d) * 2 + at(x + d - 1, y - d - 1) + at(x + d + 1, y - d + 1)) / 4)
  // Retain local shoreline departures in source pixels and fifteen
  // inland samples at two-pixel diagonal intervals for the wheel mesh.
  const section = [Math.round((trend - coast) * 10) / 10]
  for (let k = 1; k <= 15; k++) section.push(Math.round(sample(k * 2)))
  sections.push(section)
  for (let k = 0; k < cols; k++) {
    const h = sample(k),
      index = (i * cols + k) * 3
    pixels.writeUInt16BE(Math.round(h * 4), index)
    let slope = 0
    for (let r = 2; r <= 32 && k + r < cols; r *= 2)
      slope = Math.max(slope, (sample(k + r) - h) / (44 * r))
    pixels[index + 2] = Math.round(255 * (1 - slope / Math.hypot(1, slope)))
  }
}
const file = 'public/assets/big-sur.webp'
await sharp(pixels, { raw: { width: cols, height: rows, channels: 3 } })
  .webp({ lossless: true, effort: 6 })
  .toFile(file)
assert.ok((await sharp(file).raw().toBuffer()).equals(pixels))
await fs.writeFile(
  'src/coast-sections.json',
  '[\n' + sections.map((s) => JSON.stringify(s)).join(',\n') + '\n]\n',
)
console.log(rows, 'Big Sur transects, terrain texture bytes', (await fs.stat(file)).size)
