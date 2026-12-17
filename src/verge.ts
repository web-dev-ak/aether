import { MOOR, PLAINS, WOODS } from './config'
import type { MeshData } from './terrain'

// Negative U values select solid leaves in the grass pass. A folded
// midrib gives each blade a sunlit and a shaded half without extra draws.
function rosette(
  g: MeshData,
  x: number,
  y: number,
  z: number,
  h: number,
  yaw: number,
  shade: number,
  desert: boolean,
) {
  const count = desert ? 19 : 9
  for (let i = 0; i < count; i++) {
    const a = yaw + 2.4 * i,
      dx = Math.sin(a),
      dz = Math.cos(a)
    const t = i / count,
      r = h * (0.35 + 0.87 * t) * (0.93 + 0.19 * Math.sin(a * 3))
    const height = h * (1.17 - 0.78 * t) * (0.93 + 0.19 * Math.sin(3 * a + yaw))
    const width = h * (desert ? 0.042 : 0.117) * (0.88 + 0.26 * Math.cos(a * 7))
    const k = g.pos.length / 3
    const dry = desert && t > 0.78
    const red = dry ? 0.29 : desert ? 0.104 : 0.048,
      green = dry ? 0.143 : desert ? 0.123 : 0.111,
      blue = dry ? 0.053 : desert ? 0.065 : 0.022
    function leaf(length: number, rise: number, side: number, light: number) {
      const l = shade * light * (0.88 + 0.31 * Math.sin(6 * a))
      g.vertex(
        x + length * r * dx + dz * side * width,
        y + height * rise,
        z + length * r * dz - dx * side * width,
        -4,
        rise > 0 ? 1 : 0,
        l * red,
        l * green,
        l * blue,
      )
    }
    leaf(0, 0, 0, 0.24)
    leaf(0.38, desert ? 0.59 : 0.81, -1, 0.86)
    leaf(0.37, desert ? 0.54 : 0.76, 0, 1.37)
    leaf(0.39, desert ? 0.59 : 0.82, 1, 1.14)
    leaf(0.73, desert ? 0.86 : 1, -0.74, 1.13)
    leaf(0.77, desert ? 0.82 : 0.96, 0.07, 1.77)
    leaf(0.75, desert ? 0.86 : 0.95, 0.87, 1.29)
    leaf(1, desert ? 1 : 0.72 + 0.13 * Math.cos(a), 0.41 * Math.sin(a), 1.07 + 0.3 * Math.sin(a))
    g.idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
    g.quad(k + 1, 3)
    g.quad(k + 2, 3)
    g.idx.push(k + 4, k + 7, k + 5, k + 5, k + 7, k + 6)
  }
}

// Fine panicles on the plains, shorter flower spikes in the heather.
function stems(
  g: MeshData,
  x: number,
  y: number,
  z: number,
  h: number,
  a: number,
  shade: number,
  heath: boolean,
) {
  for (let j = 0; j < (heath ? 8 : 5); j++) {
    const dir = a + j * 2.4,
      dx = Math.sin(dir),
      dz = Math.cos(dir)
    const height = h * (0.87 + 0.21 * Math.cos(dir * 4))
    const k = g.pos.length / 3
    const w = heath ? 0.022 : 0.012
    const bloom = heath && j % 3 !== 1
    const r = bloom ? 0.32 : 0.55,
      green = bloom ? 0.109 : 0.33,
      b = bloom ? 0.22 : 0.098
    for (const t of [0, 0.72, 0.86]) {
      const u = t === 0 ? 0.006 : t === 0.72 ? 0.005 : w
      const s = shade * (t === 0 ? 0.091 : t === 0.72 ? 0.44 : 1)
      for (const side of [-1, 1]) {
        g.vertex(
          x + dx * (0.042 + t * t * 0.26) + t * t * 0.11 + side * dz * u,
          y + height * t,
          z + dz * (0.042 + t * t * 0.26) - side * dx * u,
          -5,
          t ? 1 : 0,
          r * s,
          green * s,
          b * s,
        )
      }
    }
    g.vertex(
      x + dx * 0.35 + 0.174,
      y + height,
      z + dz * 0.35,
      -5,
      1,
      r * shade * 1.28,
      green * shade * 1.28,
      b * shade * 1.28,
    )
    g.quad(k, 2)
    g.quad(k + 2, 2)
    g.idx.push(k + 4, k + 5, k + 6)
  }
}

// The sheltered gully shapes cost no more than the nine-leaf verge rosette.
// Keep everything in the existing opaque grass strips, including the roots'
// zero wind weight. These are regional forms rather than species replicas.
function ghatFern(
  g: MeshData,
  x: number,
  y: number,
  z: number,
  h: number,
  yaw: number,
  shade: number,
) {
  for (let j = 0; j < 4; j++) {
    const a = yaw + j * 2.39,
      dx = Math.sin(a),
      dz = Math.cos(a)
    const length = h * (0.73 + 0.12 * j),
      rise = h * (0.97 - 0.09 * j)
    let spine = g.pos.length / 3
    g.vertex(x, y - 0.012, z, -4, 0, 0.019, 0.042, 0.01)
    for (let i = 1; i <= 5; i++) {
      const t = i / 5,
        bx = x + dx * length * t * t,
        by = y + rise * t * (2.09 - 1.37 * t),
        bz = z + dz * length * t * t
      const light = shade * (0.46 + 0.83 * t)
      const k = g.pos.length / 3
      g.vertex(bx, by, bz, -4, 1, 0.089 * light, 0.19 * light, 0.029 * light)
      const span = length * (0.037 + 0.19 * Math.sin(Math.PI * t))
      for (const side of [-1, 1]) {
        g.vertex(
          bx + span * (side * dz + dx * 0.42),
          by + span * (0.11 + 0.15 * side),
          bz + span * (-side * dx + dz * 0.42),
          -4,
          1,
          (0.056 + 0.024 * side) * light,
          (0.155 + 0.044 * side) * light,
          0.025 * light,
        )
      }
      g.idx.push(spine, k, k + 1, spine, k + 2, k)
      spine = k
    }
  }
}

function ghatSeedling(
  g: MeshData,
  x: number,
  y: number,
  z: number,
  h: number,
  yaw: number,
  shade: number,
) {
  for (let j = 0; j < 3; j++) {
    const a = yaw + j * 2.39,
      dx = Math.sin(a),
      dz = Math.cos(a)
    const rise = h * (0.92 + 0.17 * Math.cos(a * 3)),
      reach = h * (0.21 + 0.04 * j)
    const stem = g.pos.length / 3
    for (const t of [0, 0.43, 0.91]) {
      const r = (1.2 - t) * h * 0.017
      for (const side of [-1, 1]) {
        g.vertex(
          x + reach * t * dx + side * r * dz,
          y + rise * t - 0.012,
          z + reach * t * dz - side * r * dx,
          -4,
          t ? 1 : 0,
          0.037 * shade,
          0.071 * shade,
          0.019 * shade,
        )
      }
    }
    g.quad(stem, 2)
    g.quad(stem + 2, 2)
    for (const t of [0.43, 0.89]) {
      const bx = x + reach * t * dx,
        by = y + rise * t - 0.012,
        bz = z + reach * t * dz
      const length = h * (0.43 - 0.13 * t),
        width = length * 0.27
      const light = shade * (0.63 + 0.53 * t)
      for (const side of [-1, 1]) {
        const lx = dx * 0.44 + side * dz * 0.9,
          lz = dz * 0.44 - side * dx * 0.9
        const k = g.pos.length / 3
        g.vertex(bx, by, bz, -4, 1, 0.048 * light, 0.11 * light, 0.019 * light)
        g.vertex(
          bx + lx * 0.53 * length + lz * width,
          by + length * 0.26,
          bz + lz * 0.53 * length - lx * width,
          -4,
          1,
          0.106 * light,
          0.209 * light,
          0.032 * light,
        )
        g.vertex(
          bx + lx * 0.46 * length - lz * width,
          by + length * 0.17,
          bz + lz * 0.46 * length + lx * width,
          -4,
          1,
          0.072 * light,
          0.156 * light,
          0.023 * light,
        )
        g.vertex(
          bx + lx * length,
          by + length * (0.14 + 0.06 * side),
          bz + lz * length,
          -4,
          1,
          0.12 * light,
          0.22 * light,
          0.036 * light,
        )
        g.quad(k, 2)
      }
    }
  }
}

export function regionalPlant(
  g: MeshData,
  x: number,
  y: number,
  z: number,
  h: number,
  yaw: number,
  shade: number,
  b: number,
  pocket: number,
  chance: number,
  runoff = 0,
) {
  if ((b === 5 || b === WOODS) && chance < 0.42 + pocket * 0.29) {
    // Small curls of fallen leaves sit at the grass root's sampled height.
    // Their wind weight stays zero even in gusts.
    for (let i = 0; i < 3; i++) {
      const a = yaw + 2.39 * i,
        dx = Math.cos(a),
        dz = Math.sin(a)
      const u = x + dx * 0.103,
        v = z + dz * 0.103
      const k = g.pos.length / 3,
        w = b === 5 ? 0.044 : 0.019
      const r = shade * (b === 5 ? 0.53 : 0.17) * (0.78 + 0.48 * Math.cos(yaw + i))
      const tone = 0.27 + 0.18 * Math.sin(a * 4)
      g.vertex(u - dx * 0.081, y + 0.047, v - dz * 0.081, -6, 0, r, tone * r, 0.037 * r)
      g.vertex(u + dz * w, y + 0.056, v - dx * w, -6, 0, r * 0.7, tone * r * 0.7, 0.029 * r)
      g.vertex(u - dz * w, y + 0.046, v + dx * w, -6, 0, r * 1.24, tone * r, 0.08 * r)
      g.vertex(u + dx * 0.05, y + 0.071, v + dz * 0.05, -6, 0, r * 0.56, tone * r * 0.54, 0.03 * r)
      g.quad(k, 2)
    }
  }
  if (b === 7 && chance < 0.31 + 0.2 * pocket) {
    rosette(g, x, y, z, 0.22 + 1.07 * h, yaw, shade, true)
  } else if (b === 2 && chance < 0.14 + 0.099 * pocket) {
    // Keep the same roots and vary their silhouette with shelter and drainage.
    const habitat = 0.69 * runoff + 0.155 * (1 + pocket)
    if (habitat > 0.54) ghatFern(g, x, y, z, 1.67 * h, yaw, shade)
    else if (habitat > 0.25) ghatSeedling(g, x, y, z, 1.23 * h, yaw, shade)
    else rosette(g, x, y, z, 1.64 * h, yaw, shade, false)
  } else if (b === WOODS && chance < 0.052 + 0.099 * pocket) {
    rosette(g, x, y, z, 1.21 * h, yaw, shade, false)
  } else if (b === PLAINS && chance < 0.27 + 0.29 * pocket) {
    stems(g, x, y, z, 0.61 + h * 0.79, yaw, shade, false)
  } else if (b === MOOR && pocket > 0.12 && chance < 0.175 + 0.32 * pocket) {
    stems(g, x, y, z, 0.24 + 0.76 * h, yaw, shade, true)
  } else return false
  return true
}
