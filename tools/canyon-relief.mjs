// Source and redistribution details in public/notices/terrain.txt.
// Rebuild locally, with no user location or map service needed at runtime.
import fs from 'node:fs/promises'
import { terrarium } from './terrarium.mjs'
import sharp from 'sharp'
import assert from 'node:assert/strict'

const { at, width: n } = await terrarium(771, 1605, 4, 4, 300, 3200)

// The far mesh reads quarter-metre heights in RG and sky access in B.
// Estimate the horizon in eight directions with 31 m source spacing.
const size = n / 2
const pixels = Buffer.alloc(size * size * 3)
const dirs = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
]
for (let y = 0; y < n; y += 2)
  for (let x = 0; x < n; x += 2) {
    // Average metres before packing. Averaging encoded bytes corrupts
    // elevations where the low byte rolls over.
    const i = (y * size + x) / 2,
      h = (at(x, y) + at(x + 1, y) + at(x, y + 1) + at(x + 1, y + 1)) / 4
    let cover = 0
    for (const [u, v] of dirs) {
      let slope = 0
      for (let r = 2; r <= 64; r *= 2) slope = Math.max(slope, (at(x + r * u, y + r * v) - h) / (31 * r))
      slope *= u && v ? Math.SQRT1_2 : 1
      cover += slope / Math.hypot(1, slope)
    }
    pixels.writeUInt16BE(Math.round(h * 4), i * 3)
    pixels[3 * i + 2] = Math.round(255 * (1 - cover / dirs.length))
  }
const path = 'public/assets/colorado.webp'
await sharp(pixels, { raw: { width: size, height: size, channels: 3 } })
  .webp({ lossless: true, effort: 6 })
  .toFile(path)
assert.ok((await sharp(path).raw().toBuffer()).equals(pixels))

// Follow the lowest channel along the east-west axis. Preserve both
// asymmetric banks, including tributary mouths, instead of averaging them.
const sections = []
for (let x = 0; x < n; x += 4) {
  let river = 0
  for (let y = 1; y < n; y++) if (at(x, y) < at(x, river)) river = y
  assert.ok(river >= 240 && river < n - 240)
  const banks = []
  for (const side of [-1, 1]) {
    for (let i = 1; i <= 16; i++) {
      let sum = 0
      const y = river + side * i * 15
      for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) sum += at(x + dx, y + dy)
      banks.push(Math.round(sum / 25 - at(x, river)))
    }
  }
  sections.push(banks)
}
await fs.writeFile(
  'src/colorado-sections.json',
  '[\n' + sections.map((s) => JSON.stringify(s)).join(',\n') + '\n]\n',
)
console.log(
  sections.length,
  'cross sections, height and horizon texture bytes',
  (await fs.stat(path)).size,
)
