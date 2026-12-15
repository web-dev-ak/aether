import { terrarium } from './terrarium.mjs'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'

// Agumbe escarpment, north to south. Travelling south puts the plateau
// to the rider's left. Keep the lowland side of each transect as measured.
const { at } = await terrarium(2901, 1892, 3, 3, -80, 1900)
const size = 512
const pixels = Buffer.alloc(size * size * 3)
const sections = []
const sample = (x, y) => at(556 - x, y + 64)
for (let y = 0; y < size; y++) {
  // Smooth across three neighbouring rows for the close roadside mesh.
  const row = []
  for (let x = 224; x <= 288; x += 4)
    row.push(Math.round((sample(x, y - 1) + 2 * sample(x, y) + sample(x, y + 1)) / 4))
  sections.push(row)
  for (let x = 0; x < size; x++) {
    const h = sample(x, y)
    let shade = 0
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      let rise = 0
      for (let k = 2; k <= 64; k *= 2)
        rise = Math.max(
          rise,
          (sample(x + k * dx, y + k * dy) - h) / (k * 37.2 * Math.hypot(dx, dy)),
        )
      shade += rise / Math.hypot(1, rise)
    }
    const i = 3 * (y * size + x)
    pixels.writeUInt16BE(Math.round(4 * h), i)
    pixels[i + 2] = Math.round(255 * (1 - shade / 8))
  }
}
const file = 'public/assets/agumbe.webp'
await sharp(pixels, { raw: { width: size, height: size, channels: 3 } })
  .webp({ lossless: true, effort: 6 })
  .toFile(file)
assert.ok((await sharp(file).raw().toBuffer()).equals(pixels))
await writeFile(
  'src/agumbe-sections.json',
  '[\n' + sections.map((row) => JSON.stringify(row)).join(',\n') + '\n]\n',
)
console.log(
  'Agumbe profiles',
  sections.length,
  'range',
  Math.min(...sections.flat()),
  Math.max(...sections.flat()),
)
