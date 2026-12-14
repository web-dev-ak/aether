import { hasRail, surfaceGrid, waterLevel } from './ground'
import { FJORD, bridge, tunnel, random, region, type Settings } from './config'
import { Road, CHUNK, point } from './road'
export interface Data {
  pos: Float32Array
  uv: Float32Array
  col: Float32Array
  idx: Uint32Array
  normal?: Float32Array
}
class MeshData {
  pos: number[] = []
  uv: number[] = []
  col: number[] = []
  idx: number[] = []
  norm: number[] = []
  vertex(x: number, y: number, z: number, u: number, v: number, r = 1, g = 1, b = 1) {
    this.pos.push(x, y, z)
    this.uv.push(u, v)
    this.col.push(r, g, b)
  }
  quad(j: number, stride: number) {
    this.idx.push(j, j + 1, j + stride, j + stride, j + 1, j + stride + 1)
  }
  build(): Data {
    return {
      pos: new Float32Array(this.pos),
      uv: new Float32Array(this.uv),
      col: new Float32Array(this.col),
      idx: new Uint32Array(this.idx),
      normal: this.norm.length ? new Float32Array(this.norm) : undefined,
    }
  }
}
const hum = [0.95, 0.09, 1, 0.28, 0.33, 0.98, 0.61, 0, 0.67, 0.39, 0, 0.97]
const greens = [
  [0.45, 0.74, 0.45],
  [1.5, 1.13, 0.9],
  [0.57, 1, 0.47],
  [0.9, 1, 0.48],
  [0.95, 1, 0.67],
  [1.25, 0.68, 0.32],
  [0.87, 1, 0.56],
  [1.18, 0.64, 0.37],
  [0.88, 0.94, 1],
  [0.7, 0.95, 0.63],
  [1, 1, 1],
  [0.68, 0.79, 0.46],
]
export function prepareTerrain(c: Settings, index: number) {
  const start = performance.now(),
    road = new Road(c),
    base = index * CHUNK,
    rnd = random(c.seed + index * 9287)
  const { noise, cols, step, ground } = surfaceGrid(c),
    width = c.width * 0.5
  const islets = random(c.seed + index * 5099 + 2)
  const land = new MeshData(),
    pavement = new MeshData(),
    gravel = new MeshData()
  // Keep the original placement stream interleaved with the trees and rocks.
  // Only the decorative mesh expansion can wait until the ground is ready.
  const roots: number[] = []
  // Each range begins at a road station and ends before the next range.
  // Empty stretches (bridges, tunnels) still have a boundary.
  const grassStarts: number[] = []
  const props: Record<string, number[][]> = {
    trees: [],
    stones: [],
    guardrail: [],
    chevron: [],
    lamp: [],
    chalet: [],
    bridge: [],
    gallery: [],
    stud: [],
  }
  const ps = Array.from({ length: CHUNK / step + 3 }, (_, i) => road.at(base + (i - 1) * step))
  // Interpolate the exact triangles sent to the GPU, even on sparse outer rows.
  function surface(i: number, t: number, d: number) {
    let j = 1
    while (cols[j] < d) j++
    const a = cols[j - 1],
      b = cols[j],
      u = (d - a) / (b - a)
    const reverse = t + u > 1
    const p = ps[reverse ? i + 1 : i],
      q = ps[reverse ? i : i + 1]
    const v = ground(p, reverse ? b : a),
      w = ground(p, reverse ? a : b),
      z = ground(q, reverse ? b : a)
    const coord = (k: 'x' | 'y' | 'z') =>
      v[k] + (w[k] - v[k]) * (reverse ? 1 - u : u) + (z[k] - v[k]) * (reverse ? 1 - t : t)
    return { x: coord('x'), y: coord('y'), z: coord('z') }
  }
  // Fit an integral number of eight-metre repeats to each arc so the
  // aggregate, edge stripes and dashed centre line agree at shared vertices.
  let arc = 0
  for (let i = 2; i < ps.length - 1; i++) arc += Math.hypot(ps[i].x - ps[i - 1].x, step)
  const uvScale = (Math.round(arc / 8) * 8) / arc
  let length = 0
  for (let i = 1; i < ps.length - 1; i++) {
    const p = ps[i],
      s = p.s,
      b = region(s, c),
      mnt = greens[b]
    if (i > 1) length += Math.hypot(p.x - ps[i - 1].x, step) * uvScale
    for (let j = 0; j < cols.length; j++) {
      const d = cols[j],
        v = ground(p, d),
        shade = 0.84 + 0.1 * noise(v.x * 0.06, v.z * 0.06) + 0.34 * noise(v.x * 0.017, v.z * 0.017)
      const l = ground(p, d - 0.75),
        r = ground(p, d + 0.75),
        a = ground(ps[i - 1], d),
        z = ground(ps[i + 1], d)
      const xx = r.x - l.x,
        xy = r.y - l.y,
        xz = r.z - l.z,
        yx = z.x - a.x,
        yy = z.y - a.y,
        yz = z.z - a.z
      const nx = xy * yz - xz * yy,
        ny = xz * yx - xx * yz,
        nz = xx * yy - xy * yx,
        mag = Math.hypot(nx, ny, nz)
      land.norm.push(nx / mag, ny / mag, nz / mag)
      const island = d >= 335 && d <= 820 && b !== 7 && b !== 4 ? 0.185 : 1
      land.vertex(
        v.x,
        v.y,
        v.z + base,
        v.x / 8,
        (v.z + base) / 8,
        shade * mnt[0] * island,
        shade * mnt[1] * island,
        shade * mnt[2] * island,
      )
      if (i < ps.length - 2 && j < cols.length - 1)
        land.quad((i - 1) * cols.length + j, cols.length)
    }
    for (const d of [-width, width]) {
      const v = point(p, d)
      pavement.vertex(v.x, v.y, v.z + base, d / 4, length / 4)
      for (const h of d > 0 ? [width - 0.02, width + 0.91] : [-width - 0.91, -width + 0.02]) {
        const w = point(p, h)
        gravel.vertex(
          w.x,
          w.y - (Math.abs(h) > width ? 0.083 : 0.014),
          w.z + base,
          h / 2,
          length / 2,
        )
      }
    }
    if (i < ps.length - 2) {
      pavement.quad((i - 1) * 2, 2)
      gravel.quad((i - 1) * 4, 4)
      gravel.quad((i - 1) * 4 + 2, 4)
    }
    grassStarts.push(roots.length)
    if (s === base + CHUNK) continue
    if (b !== 7 && b !== 4) {
      const count = Math.round(c.density * step * (c.quality === 0 ? 1.3 : 3.6))
      for (let k = 0; k < count; k++) {
        const root = surface(i, islets(), 410 + islets() * 321)
        const relief = root.y - waterLevel(c)
        if (relief < 1.15 || islets() > 0.84) continue
        const size = (6 + 10 * islets()) * Math.min(1, 0.57 + relief * 0.044)
        props.trees.push([
          root.x,
          root.y - 0.53,
          root.z + base,
          islets() * 6,
          size,
          b,
          islets(),
          0.42 + 0.58 * islets(),
        ])
      }
    }
    const prop = (name: string, d: number, height = 0, angle = 0, scale = 1, sz = 1) => {
      const v = point(p, d)
      props[name].push([v.x, v.y + height, v.z + base, -p.yaw + angle, scale, sz, p.grade, p.bank])
    }
    if (s % 4 === 0 && tunnel(s + 2)) {
      const a = road.at(s + 2)
      props.gallery.push([a.x, a.y, -a.s + base, -a.yaw, (width + 1.4) / 5.4, a.k, a.grade, a.bank])
    }
    if (tunnel(s)) continue
    if (s % 4 === 0)
      for (const side of [-1, 1]) {
        const span = bridge(s)
        if (hasRail(c, s, side)) {
          const a = road.at(s + 2),
            v = point(a, (width + 0.65) * side)
          props.guardrail.push([
            v.x,
            v.y,
            v.z + base,
            -a.yaw + (side > 0 ? 0 : Math.PI),
            1,
            a.k * (1 - a.curv * (width + 0.65) * side) * 1.018,
            a.grade * side,
            0,
          ])
        }
        if (c.surface === 0 && s % 16 === 0) prop('stud', side * (width - 0.21), 0.012)
        if (Math.abs(p.curv) > 0.008 && s % 32 === 0 && side * p.curv < 0)
          prop('chevron', side * (width + 1.34), -0.13, 0, Math.sign(p.curv))
        if ((b === 9 || span) && side === 1 && s % 32 === 0) prop('lamp', width + 1.2, -0.15)
        if (span && s % 16 === 8) prop('bridge', side * width * 0.5, 0, 0, width / 5.5, p.k)
      }
    if (bridge(s) || tunnel(s + step)) continue
    if (s % 128 === 0 && Math.abs(s) > 80 && rnd() < 0.27 && b !== 7 && b !== FJORD) {
      const q = ground(p, -width - 9)
      props.chalet.push([q.x, q.y, q.z + base, -p.yaw + 1.57, 1, 1, 0, 0])
    }
    // Vary the roadside canopy in clusters, alternating open views and shade.
    if (b === FJORD && s % 4 === 0 && noise(s * 0.043, 13) > -0.19) {
      const d = -width - 1.42 - rnd() * 1.8
      const root = surface(i, 0.45, d)
      const h = 4.5 + 8.8 * rnd()
      props.trees.push([
        root.x,
        root.y - 0.32,
        root.z + base,
        rnd() * 6,
        h,
        b,
        rnd(),
        0.08 + rnd() * 0.37,
      ])
    }
    const cnt = Math.ceil(step * c.density * (b === FJORD ? 6 : 9))
    for (let t = 0; t < cnt; t++) {
      const d = (width + 1.9 + rnd() ** 1.28 * (b === FJORD ? 94 : 320)) * (rnd() < 0.5 ? -1 : 1)
      if (b === FJORD && (d > 0 || d < -95)) continue
      const v = surface(i, rnd(), d),
        mask = noise(v.x * 0.017, v.z * 0.017) * 0.38 + noise(v.x * 0.065, v.z * 0.065) * 0.17
      if (
        (b === 7 && Math.abs(d) > 26) ||
        v.y < -26 ||
        (Math.abs(s) < 36 && (d > 0 ? d < 98 : d > -41)) ||
        (Math.abs(s) < 86 && d > 0 && d < 68 && b !== 8)
      )
        continue
      if (Math.abs(d) < 33 && rnd() < 0.22 && (b !== FJORD || Math.abs(d) < width + 2.6)) {
        props.stones.push([
          v.x,
          v.y - 0.28,
          v.z + base,
          rnd() * 6,
          0.28 + rnd() ** 3 * 1.74,
          0.68 + rnd(),
          0,
          0,
        ])
      } else if (b !== 7 && mask + hum[b] * 0.66 > rnd() && Math.abs(d) > width + 3) {
        const h = (6 + rnd() * 15) * (Math.abs(d) < 18 ? 0.71 : 1)
        props.trees.push([v.x, v.y - 0.42 - h * 0.024, v.z + base, rnd() * 6, h, b, rnd(), rnd()])
      }
    }
    if (b === 8) continue
    for (let t = 0; t < step * (b === 3 ? 93 : b === 7 ? 22 : 55) * c.density; t++) {
      // Spread a portion of the existing blade budget out into the meadow.
      const range = b === 7 ? 26 : b !== FJORD && t % 3 === 0 ? 72 : 9
      const d = (width + 0.83 + rnd() ** 1.8 * range) * (rnd() < 0.5 ? -1 : 1)
      const v = surface(i, rnd(), d),
        x = v.x,
        y = v.y - 0.04,
        z = v.z + base
      const h = 0.16 + rnd() ** 1.8 * 0.43 + noise(x * 0.5, z * 0.5) * 0.11
      if (h < 0.13 || (b === FJORD && (d > width + 1.9 || d < -width - 2.7))) continue
      if (b === 7 && noise(x * 0.57, z * 0.38) < -0.12) continue
      const shade = 0.69 + rnd() * 0.42
      const flower = rnd() < (b === 3 ? 0.6 : 0.004)
      const theta = rnd() * 6.28
      roots.push(x, y, z, d, h, shade, +flower, theta, b)
    }
  }
  return {
    tile: {
      index,
      land: land.build(),
      pavement: pavement.build(),
      gravel: gravel.build(),
      props,
      ms: performance.now() - start,
    },
    plan: { index, c, roots: new Float64Array(roots), starts: grassStarts },
  }
}

export type TerrainTile = ReturnType<typeof prepareTerrain>['tile']
export type GrassPlan = ReturnType<typeof prepareTerrain>['plan']

function grassMesh({ index, c, roots, starts }: GrassPlan) {
  const grass = new MeshData()
  const grassStarts: number[] = []
  const vertices: number[] = []
  const { noise } = surfaceGrid(c)
  const width = c.width * 0.5
  const tufts = random(c.seed + index * 5503 + 1)
  for (let row = 0; row < starts.length; row++) {
    grassStarts.push(grass.idx.length)
    vertices.push(grass.pos.length / 3)
    if (row === starts.length - 1) break
    for (let i = starts[row]; i < starts[row + 1]; i += 9) {
      const x = roots[i],
        y = roots[i + 1],
        z = roots[i + 2],
        d = roots[i + 3],
        h = roots[i + 4],
        shade = roots[i + 5],
        flower = roots[i + 6],
        theta = roots[i + 7],
        b = roots[i + 8]
      const size = grass.pos.length / 3
      for (let k = 0; k < 2; k++) {
        const dx = Math.sin(theta + k * 1.57) * h * 0.82,
          dz = Math.cos(theta + k * 1.57) * h * 0.82
        grass.vertex(x - dx, y, z - dz, 0, 0, shade, shade, shade)
        grass.vertex(x + dx, y, z + dz, 1, 0, shade, shade, shade)
        grass.vertex(x - dx, y + h, z - dz, 0, 1, 2.1 * shade, 2.3 * shade, shade * 1.72)
        grass.vertex(x + dx, y + h, z + dz, 1, 1, 2.1 * shade, 2.3 * shade, shade * 1.72)
        if (b === 7)
          for (let j = grass.col.length - 12; j < grass.col.length; j += 3) {
            grass.col[j] *= 1.59
            grass.col[j + 1] *= 0.66
            grass.col[j + 2] *= 0.38
          }
        grass.quad(size + 4 * k, 2)
      }
      // Varied seed heads and leaf silhouettes catch the light at the
      // verge. A separate stream keeps the obstacle layout independent.
      if (c.quality > 0 && b !== 7 && Math.abs(d) - width < 10 && tufts() < 0.73) {
        const phase = tufts() * 6.28
        for (let j = 0; j < 4; j++) {
          const a = phase + j * 2.41
          const dx = Math.sin(a),
            dz = Math.cos(a)
          const length = h * (0.41 + 0.77 * tufts())
          const bx = x + 0.104 * dx,
            bz = z + 0.104 * dz
          const breadth = 0.009 + 0.017 * tufts()
          const tip = 0.23 * (0.65 + tufts())
          const id = grass.pos.length / 3
          grass.vertex(bx + dz * breadth, y, bz - dx * breadth, -2, 0, 0.031, 0.045, 0.012)
          grass.vertex(bx - dz * breadth, y, bz + dx * breadth, -2, 0, 0.031, 0.045, 0.012)
          grass.vertex(
            bx + dx * tip,
            y + length,
            bz + dz * tip,
            -2,
            1,
            0.42 * shade,
            0.442 * shade,
            0.118 * shade,
          )
          grass.idx.push(id, id + 1, id + 2)
        }
      }
      if (flower) {
        const j = grass.pos.length / 3,
          blue = noise(x * 0.15, z * 0.15) > 0
        for (let k = 0; k < 5; k++)
          grass.vertex(
            x + (b === 3 ? 0.085 : 0.031) * Math.cos(k * 1.26),
            y + h + Math.sin(k * 1.26) * (b === 3 ? 0.072 : 0.042),
            z + 0.047 * Math.sin(k * 1.26),
            -1,
            1,
            blue ? 1.18 : 1.8,
            blue ? 0.27 : 1.16,
            blue ? 2.35 : 0.046,
          )
        grass.idx.push(j, j + 1, j + 2, j, j + 2, j + 3, j, j + 3, j + 4)
      }
    }
  }
  return { grass, grassStarts, vertices }
}

export function growGrass(plan: GrassPlan) {
  const { grass, grassStarts } = grassMesh(plan)
  return { grass: grass.build(), grassStarts }
}

// One transferable allocation. Roots and blade tips retain full precision.
// UVs are integer atlas flags (-2..1). Linear leaf and flower colors reach
// 3.71 in the desert, so store 0..4 with the matching scale in wind().
export function packGrass(plan: GrassPlan) {
  const { grass, grassStarts, vertices } = grassMesh(plan)
  const n = grass.pos.length / 3
  // Each 16 m strip can be submitted independently. Even the densest meadow
  // fits 16-bit local indices. Keep a fallback for custom vegetation settings.
  const rows = grassStarts.length - 1
  const stride = (16 * rows) / CHUNK
  let Index: Uint16ArrayConstructor | Uint32ArrayConstructor = Uint16Array
  for (let i = 0; i < rows; i += stride)
    if (vertices[i + stride] - vertices[i] > 65535) Index = Uint32Array
  const data = new ArrayBuffer(20 * n + Index.BYTES_PER_ELEMENT * grass.idx.length)
  const pos = new Float32Array(data, 0, n * 3)
  const col = new Uint16Array(data, n * 12, n * 3)
  const uv = new Int8Array(data, n * 18, n * 2)
  const idx = new Index(data, n * 20, grass.idx.length)
  pos.set(grass.pos)
  uv.set(grass.uv)
  for (let i = 0; i < col.length; i++)
    col[i] = Math.round(Math.min(4, Math.max(0, grass.col[i])) * (65535 / 4))
  const strips = []
  for (let first = 0; first < rows; first += stride) {
    const end = first + stride
    const base = vertices[first],
      limit = vertices[end]
    const start = grassStarts[first],
      stop = grassStarts[end]
    for (let i = start; i < stop; i++) idx[i] = grass.idx[i] - base
    strips.push({
      first,
      end,
      pos: pos.subarray(base * 3, limit * 3),
      col: col.subarray(base * 3, limit * 3),
      uv: uv.subarray(base * 2, limit * 2),
      idx: idx.subarray(start, stop),
    })
  }
  return { strips, grassStarts }
}
export type PackedGrass = ReturnType<typeof packGrass>['strips'][number]

// Offline generation and tests can still request a complete tile in one call.
export function generate(c: Settings, index: number) {
  const start = performance.now()
  const { tile, plan } = prepareTerrain(c, index)
  return { ...tile, ...growGrass(plan), ms: performance.now() - start }
}
export type Tile = ReturnType<typeof generate>
