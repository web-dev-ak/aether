import { terrarium } from './terrarium.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'

// The Spiti runs roughly NW to SE near Kaza. Scan from NE to SW on
// each diagonal and preserve the heights relative to the lowest channel.
const { at, width } = await terrarium(2934, 1658, 5, 5, 2100, 7300)
const size = 512,
  heights = new Float32Array(size * size)
const centre = [],
  sections = []
const diagonal = (i) => 600 + Math.round(i * 2.5)
for (let i = -8; i < size + 8; i++) {
  const s = diagonal(i)
  let x = Math.floor(s / 2) - 125
  for (let k = x + 1; k <= s / 2 + 125; k++) if (at(k, s - k) < at(x, s - x)) x = k
  assert.ok(Math.abs(x - s / 2) < 115)
  centre.push({ x, h: at(x, s - x), offset: x - s / 2 })
}
const sample = (x, y) => Math.max(0, Math.min(size - 1, y)) * size + Math.max(0, Math.min(size - 1, x))
for (let i = 0; i < size; i++) {
  const s = diagonal(i),
    channel = centre[i + 8]
  // Average the lateral wander over adjacent lines to avoid switching
  // between parallel channels at the resolution of one DEM pixel.
  const axis = Math.round(s / 2 + centre.slice(i, i + 17).reduce((sum, p) => sum + p.offset, 0) / 17)
  const y = s - axis
  assert.ok(Math.min(axis, y) >= 256 && Math.max(axis, y) + 256 < width)
  for (let k = 0; k < size; k++) {
    const d = 256 - k
    heights[sample(k, i)] = Math.max(0, at(axis + d, y - d) - channel.h)
  }
  // Store the measured span below the 35 m contour and a denser set
  // of near-bank samples. Keep the two sides of the channel separate.
  let low = 0
  for (let d = -36; d <= 36; d++) if (at(channel.x + d, s - channel.x - d) - channel.h < 35) low++
  const row = [low]
  for (const side of [-1, 1]) {
    for (let d = 2; d <= 32; d += 2) {
      let sum = 0
      for (let k = -1; k <= 1; k++) sum += heights[sample(256 + side * d + k, i)]
      row.push(Math.round(sum / 3))
    }
  }
  sections.push(row)
}
// Keep the conservative Spiti culling bounds in src/range.ts valid.
assert.ok(heights.every((h) => h <= 2348), 'Revisit the Spiti relief bounds')
const pixels = Buffer.alloc(size * size * 3)
for (let i = 0; i < size; i++)
  for (let j = 0; j < size; j++) {
    const idx = sample(j, i),
      h = heights[idx]
    let cover = 0
    for (const [x, y] of [
      [-1, 0],
      [1, 0],
      [0, 1],
      [0, -1],
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      let slope = 0
      for (let d = 2; d <= 64; d *= 2)
        slope = Math.max(
          slope,
          (heights[sample(j + d * x, i + d * y)] - h) / (d * Math.hypot(46 * x, 57 * y)),
        )
      cover += slope / Math.hypot(1, slope)
    }
    pixels.writeUInt16BE(Math.round(h * 4), idx * 3)
    pixels[idx * 3 + 2] = Math.round(255 * (1 - cover / 8))
  }
const file = 'public/assets/spiti.webp'
await sharp(pixels, { raw: { width: size, height: size, channels: 3 } })
  .webp({ lossless: true, effort: 6 })
  .toFile(file)
assert.ok((await sharp(file).raw().toBuffer()).equals(pixels))
await fs.writeFile(
  'src/spiti-sections.json',
  '[\n' + sections.map((s) => JSON.stringify(s)).join(',\n') + '\n]\n',
)
console.log(size, 'Spiti profiles, elevation texture bytes', (await fs.stat(file)).size)
