// Build a lossless, linearly filterable height field for the Alpine range.
// Run once when regenerating the assets. There is no tile service at runtime.
import fs from 'node:fs/promises'
import sharp from 'sharp'
import { createNoise2D } from 'simplex-noise'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
const run = promisify(execFile)
const cache = '.source/terrarium'
await fs.mkdir(cache, { recursive: true })
const count = 6
const n = 256 * count
const data = new Float32Array(n * n)
async function read(tile) {
  const x = 2123 + (tile % count)
  const y = 1457 + Math.floor(tile / count)
  const file = `${cache}/${x}-${y}.png`
  const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/${x}/${y}.png`
  try {
    await fs.access(file)
  } catch {
    await run('curl', ['-fsSL', '--max-time', '45', '--retry', '3', url, '-o', file + '.part'])
    await fs.rename(file + '.part', file)
  }
  const { data: rgb, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  if (info.width !== 256 || info.height !== 256 || info.channels !== 3) throw new Error(file)
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 256; i++) {
      const k = (j * 256 + i) * 3
      const h = rgb[k] * 256 + rgb[k + 1] + rgb[k + 2] / 256 - 32768
      data[((y - 1457) * 256 + j) * n + (x - 2123) * 256 + i] = h
    }
}
for (let start = 0; start < count * count; start += 6) {
  await Promise.all(Array.from({ length: 6 }, (_, i) => read(start + i)))
  console.log('Tiles', start + 6)
}
// Preserve the measured watershed, then sharpen the crests and cut fine
// channels on the steeper faces. These additions are artistic relief.
let seed = 812843
const noise = createNoise2D(() => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
const source = data.slice()
const get = (x, y) => source[Math.min(n - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))]
for (let z = 0; z < n; z++)
  for (let x = 0; x < n; x++) {
    const i = z * n + x,
      h = source[i]
    const slope = Math.hypot(get(x + 3, z) - get(x - 3, z), get(x, z + 3) - get(x, z - 3)) / 160
    const high = Math.min(1, (h - 600) / 1900)
    const sharpness = Math.min(1, 0.13 + high * 0.37 + slope * 0.79)
    const convex = (r) => h - 0.25 * (get(x - r, z) + get(x + r, z) + get(x, z - r) + get(x, z + r))
    const u = x + 0.76 * z,
      v = z - 0.76 * x
    const gully = (s) => 0.39 - Math.abs(noise((u + noise(x * 0.015, z * 0.021) * 7) * s, v * s * 0.74))
    const ribs = 105 * gully(0.052) + 55 * gully(0.118) + 26 * gully(0.25) + 10 * gully(0.49)
    const displaced = Math.min(210, Math.max(-175, convex(9) * 0.46 + convex(3) * 0.91))
    data[i] = Math.min(5300, Math.max(0, h + sharpness * (displaced + ribs)))
  }
// Encode height in 1/4 m increments and the amount of visible sky in B.
// Use horizon angles, so tight ravines stay cool even in bright sunlight.
const pixels = Buffer.alloc(n * n * 3)
const directions = Array.from({ length: 12 }, (_, i) => [
  Math.cos((i * Math.PI) / 6),
  Math.sin((i * Math.PI) / 6),
])
for (let z = 0; z < n; z++)
  for (let x = 0; x < n; x++) {
    const i = z * n + x,
      h = data[i]
    let cover = 0
    for (const [dx, dz] of directions) {
      let slope = 0
      for (const step of [2, 4, 8, 16, 32, 64]) {
        const a = x + Math.round(dx * step),
          b = z + Math.round(dz * step)
        if (a < 0 || a >= n || b < 0 || b >= n) break
        slope = Math.max(slope, (data[b * n + a] - h) / (26.6 * step))
      }
      cover += slope / Math.sqrt(1 + slope * slope)
    }
    const code = Math.round(h * 4)
    pixels[i * 3] = code >>> 8
    pixels[i * 3 + 1] = code & 255
    pixels[i * 3 + 2] = Math.max(0, Math.round(255 * (1 - cover / directions.length)))
  }
await sharp(pixels, { raw: { width: n, height: n, channels: 3 } })
  .webp({ lossless: true, effort: 6 })
  .toFile('public/assets/massif.webp')
const decoded = await sharp('public/assets/massif.webp').raw().toBuffer()
if (!pixels.equals(decoded)) throw new Error('Elevation encoding did not round trip')
const study = Buffer.from(data.map((h) => Math.min(255, Math.max(0, h * 0.065 - 49))))
await sharp(study, { raw: { width: n, height: n, channels: 1 } })
  .resize(512)
  .png()
  .toFile('.source/alpine-map.png')
