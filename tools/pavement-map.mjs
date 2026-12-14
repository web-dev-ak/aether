// Build the road's material masks in metres. R = fractures, G = bitumen,
// B = replacement asphalt. Periodic rasterization lets repairs cross edges.
// No runtime canvas, downloads or additional decal geometry.
import sharp from 'sharp'
const ppm = 64,
  width = 12 * ppm,
  height = 48 * ppm
const data = Buffer.alloc(width * height * 3)
let seed = 57143
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const jitter = () => random() * 2 - 1
function dot(x, y, r, channel, value) {
  x *= ppm
  y *= ppm
  r *= ppm
  for (let iy = Math.floor(y - r); iy <= y + r + 1; iy++) {
    for (let ix = Math.floor(x - r); ix <= x + r + 1; ix++) {
      const coverage = Math.max(0, Math.min(1, r + 0.52 - Math.hypot(ix - x, iy - y)))
      const i = (((iy + height) % height) * width + ((ix + width) % width)) * 3 + channel
      data[i] = Math.max(data[i], Math.round(coverage * value))
    }
  }
}
function stroke(x, y, u, v, r, channel, roughness, opacity = 255) {
  const length = Math.hypot(u - x, v - y)
  if (length > 0.055) {
    const amplitude = roughness * (0.21 + 0.79 / Math.sqrt(1 + length * 4))
    const mx = (x + u) / 2 + (v - y) * jitter() * amplitude
    const my = (y + v) / 2 + (x - u) * jitter() * amplitude
    stroke(x, y, mx, my, r, channel, roughness, opacity)
    stroke(mx, my, u, v, r, channel, roughness, opacity)
  } else {
    const count = Math.ceil(length * ppm * 1.8)
    const size = r * (1 + 0.22 * jitter())
    for (let i = 0; i <= count; i++)
      dot(x + ((u - x) * i) / count, y + ((v - y) * i) / count, size, channel, opacity)
  }
}
function crack(x, y, angle, length, r, sealed, depth = 0) {
  const count = Math.ceil(length / 0.22)
  let direction = angle
  for (let i = 0; i < count; i++) {
    direction += (angle - direction) * 0.26 + jitter() * 0.31
    const a = direction + jitter() * 0.32
    const u = x + (Math.cos(a) * length) / count,
      v = y + (Math.sin(a) * length) / count
    const radius = r * (0.86 + 0.22 * jitter()) * Math.min(1, 0.3 + (count - i) * 0.22, 0.3 + i * 0.34)
    stroke(x, y, u, v, radius, sealed ? 1 : 0, sealed ? 0.065 : 0.145, 205 + random() * 50)
    if (depth < 2 && random() < 0.13)
      crack(
        u,
        v,
        direction + (random() < 0.5 ? -1 : 1) * (0.52 + random()),
        0.25 + random() * 0.82,
        r * 0.6,
        false,
        depth + 1,
      )
    x = u
    y = v
  }
}
// Transverse thermal cracks, longitudinal splits and short edge fractures.
for (let i = 0; i < 12; i++) {
  const sealed = i % 4 === 0
  crack(
    1 + random() * 6,
    4 * i + random() * 2,
    jitter() * 0.23,
    1.8 + random() * 4.7,
    sealed ? 0.025 : 0.0105,
    sealed,
  )
}
for (let i = 0; i < 32; i++) {
  const sealed = i % 7 === 4
  crack(
    1.6 + random() * 8.8,
    48 * random(),
    Math.PI * 0.5 + jitter() * 0.37,
    0.54 + random() * 3.4,
    sealed ? 0.023 : 0.009,
    sealed,
  )
}
for (let x of [2, 10])
  for (let i = 0; i < 34; i++)
    crack(x + jitter() * 0.65, 48 * random(), random() * Math.PI, random() * 0.94, 0.007, false)
// Saw-cut patches with softened corners, ragged seams and darker perimeter seal.
for (const [cx, cy, w, h] of [
  [4.7, 4.2, 1.05, 2.1],
  [8.85, 13.1, 1.25, 2.3],
  [2.7, 19.1, 0.93, 1.47],
  [6.85, 27, 0.76, 1.77],
  [4.15, 39, 2.52, 3.35],
  [9.61, 45, 0.67, 1.1],
]) {
  const tone = 155 + random() * 100
  for (let y = -h / 2 - 0.06; y < h / 2 + 0.06; y += 1 / ppm)
    for (let x = -w / 2 - 0.06; x < w / 2 + 0.06; x += 1 / ppm) {
      const d = Math.max(Math.abs(x) - w / 2, Math.abs(y) - h / 2) + 0.009 * jitter()
      if (d < 0) dot(cx + x, cy + y, 0.012, 2, tone)
      if (Math.abs(d) < 0.018) dot(cx + x, cy + y, 0.012, 1, 160 + random() * 60)
    }
}
const out = await sharp(data, { raw: { width, height, channels: 3 } })
  .webp({ lossless: true, effort: 6 })
  .toFile('public/assets/pavement.webp')
console.log('Pavement masks', out.width, out.height, out.size, 'bytes')
