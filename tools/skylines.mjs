// Use verified Poly Haven 4K Radiance files. Pack log luminance to keep sky
// dynamic range in GPU-friendly 8-bit channels, keeping the upper hemisphere.
import { readFileSync } from 'node:fs'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { FloatType } from 'three'
import sharp from 'sharp'
for (const id of ['lago_disola', 'alps_field']) {
  const file = readFileSync('.source/' + id + '.hdr')
  const { data, width, height } = new HDRLoader()
    .setDataType(FloatType)
    .parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))
  const rgb = Buffer.alloc(width * height * 3)
  const bands = []
  for (let y = 0; y < height; y++) {
    const band = (bands[y >> 7] ||= [])
    for (let x = 0; x < width; x++) {
      const i = x + y * width
      if (x % 23 === 0 && y % 8 === 0) band.push(data[4 * i + 1])
      for (let c = 0; c < 3; c++)
        rgb[i * 3 + c] = Math.min(255, Math.round((Math.log2(1 + 8 * data[i * 4 + c]) * 255) / 7))
    }
  }
  console.log(
    id,
    bands.map((b) => b.sort((a, b) => a - b)[Math.floor(b.length * 0.5)].toFixed(2)),
  )
  await sharp(rgb, { raw: { width, height, channels: 3 } })
    .extract({ left: 0, top: 0, width, height: height / 2 })
    .webp({ quality: 91, effort: 5 })
    .toFile('public/assets/' + id + '.webp')
}
