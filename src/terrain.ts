import { createNoise2D } from 'simplex-noise'
import { FJORD, bridge, tunnel, clamp, mix, random, region, smooth, type Settings } from './config'
import { Road, CHUNK, point, type Sample } from './road'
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
  [0.71, 0.89, 0.55],
  [1.5, 1.13, 0.9],
  [0.57, 1, 0.47],
  [0.9, 1, 0.48],
  [0.95, 1, 0.67],
  [1.25, 0.68, 0.32],
  [0.87, 1, 0.56],
  [1.18, 0.64, 0.37],
  [2, 2, 2],
  [0.7, 0.95, 0.63],
  [1, 1, 1],
  [0.68, 0.79, 0.46],
]
export function generate(c: Settings, index: number) {
  const start = performance.now(),
    road = new Road(c),
    base = index * CHUNK,
    rnd = random(c.seed + index * 9287)
  const noise = createNoise2D(random(c.seed)),
    width = c.width * 0.5
  const land = new MeshData(),
    pavement = new MeshData(),
    gravel = new MeshData(),
    grass = new MeshData()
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
  function ground(p: Sample, d: number) {
    const t = Math.abs(d) - width,
      sign = Math.sign(d)
    const sat = Math.min(15, Math.abs(d)) * sign
    const x = p.x + (d - sat) + sat * p.nx,
      z = -p.s + sat * p.nz
    const n = noise(x * 0.0016, z * 0.0016),
      h = noise(x * 0.006 + n * 0.5, z * 0.006),
      civil = region(p.s, c)
    const gallery = Math.abs(((((p.s - 1936) % 2240) + 3360) % 2240) - 1120)
    const transition = c.biome === 10 ? smooth((((((p.s + 500) % 3800) + 3800) % 3800) - 3250) / 550) : 0
    const next = region(p.s + 550, c)
    const shore = d > 0 ? mix(+(civil === 4), +(next === 4), transition) : 0
    const span = Math.abs(((((p.s - 1232) % 2240) + 3360) % 2240) - 1120)
    const valley = 1 - smooth((span - 57) / 23)
    const rock = Math.max(0, Math.abs(d) - 10)
    let delta =
      (sign < 0 ? 0.136 : -0.18) * rock +
      noise(x * 0.041, z * 0.042) * 1.4 +
      noise(x * 0.18, z * 0.18) * 0.24 +
      (n * 0.21 + h * 0.205 + noise(x * 0.014, z * 0.014) * 0.069) * Math.min(360, rock)
    if (civil === FJORD) {
      // A near-vertical road cut on one side and a broken rock shelf on the other.
      const cliff = 1 - smooth((t - 6) / 23)
      const ledge = 2.1 + 1.62 * noise(z * 0.026, 7)
      const face = Math.max(0, t - ledge)
      const ledges = noise(z * 0.17, t * 0.29) + noise(z * 0.41, t * 0.7) * 0.39
      const ramp = smooth((t - 0.94) / 2.3)
      const up =
        (face * (0.49 + cliff * (1.26 + noise(z * 0.017, 5) * 0.92)) + ramp * ledges * 1.42) *
        (1 - smooth((t - 35) / 90))
      const down =
        (1 - smooth((gallery - 80) / 28)) * smooth((t - 1.25) / 14) * (1 - smooth((t - 18) / 28))
      const shoreDrop = Math.min(73, Math.max(0, t - 1.24) * (2.5 + noise(z * 0.027, t * 0.034)))
      const height = sign < 0 ? up + 0.16 * delta : -shoreDrop * (1 - down) + down * 12
      return {
        x,
        y:
          p.y +
          p.bank * sat -
          0.085 +
          height * Math.min(1.6, 0.55 + c.peaks * 0.45) * ramp -
          valley * 45,
        z,
      }
    }
    if (civil === 7) {
      // Isolated, flat-topped outcrops with a steep cap above eroded slopes.
      const mass = noise(x * 0.0055, z * 0.0047) + noise(x * 0.019, z * 0.014) * 0.079
      const mesa =
        (smooth((mass - 0.18) / 0.45) * 14 + smooth((mass - 0.48) / 0.103) * 43) * smooth((t - 52) / 112)
      delta = 0.19 * delta + mesa + n * rock * 0.021
    }
    delta *= c.peaks * mix(civil === 3 ? 0.5 : 1, next === 3 ? 0.5 : 1, transition)
    if (shore) delta = mix(delta, Math.min(delta, -0.42 * rock), shore)
    const cover = (1 - smooth((gallery - 64) / 8)) * smooth((t - 1.5) / 4) * (1 - smooth((t - 10) / 60))
    const y =
      p.y +
      p.bank * sat -
      0.092 +
      smooth((t - 0.6) / 8) * (delta + 0.34) +
      noise(x * 0.28, z * 0.35) * 0.19 * smooth((t - 0.45) / 2) -
      valley * 45
    return { x, y: mix(y, Math.max(y, p.y + 12 + 2 * h), cover), z }
  }
  const offsets = [
    0,
    width - 0.16,
    width + 0.15,
    width + 0.6,
    width + 1,
    width + 1.6,
    ...(c.biome === FJORD ? [width + 2, width + 2.3] : []),
    width + 2.6,
    ...(c.biome === FJORD ? [width + 3.2, width + 3.6] : []),
    width + 4,
    10,
    13,
    17,
    22,
    ...(c.biome === 7 ? [25] : []),
    29,
    38,
    49,
    63,
    82,
    ...(c.biome === 7 ? [89, 96] : []),
    104,
    ...(c.biome === 7 ? [112, 119, 125] : []),
    132,
    ...(c.biome === 7 ? [141, 150, 158] : []),
    166,
    ...(c.biome === 7 ? [177, 187, 197] : []),
    206,
    ...(c.biome === 7 ? [221, 237, 246] : []),
    260,
    335,
    430,
    550,
    750,
    1000,
    1350,
  ]
  const cols = offsets
    .slice(1)
    .reverse()
    .map((x) => -x)
    .concat(offsets)
  const step = c.quality === 0 ? 4 : 2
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
      land.vertex(
        v.x,
        v.y,
        v.z + base,
        v.x / 8,
        (v.z + base) / 8,
        shade * mnt[0],
        shade * mnt[1],
        shade * mnt[2],
      )
      if (i < ps.length - 2 && j < cols.length - 1) land.quad((i - 1) * cols.length + j, cols.length)
    }
    for (const d of [-width, width]) {
      const v = point(p, d)
      pavement.vertex(v.x, v.y, v.z + base, d / 4, length / 4)
      for (const h of d > 0 ? [width - 0.02, width + 0.91] : [-width - 0.91, -width + 0.02]) {
        const w = point(p, h)
        gravel.vertex(w.x, w.y - (Math.abs(h) > width ? 0.083 : 0.014), w.z + base, h / 2, length / 2)
      }
    }
    if (i < ps.length - 2) {
      pavement.quad((i - 1) * 2, 2)
      gravel.quad((i - 1) * 4, 4)
      gravel.quad((i - 1) * 4 + 2, 4)
    }
    grassStarts.push(grass.idx.length)
    if (s === base + CHUNK) continue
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
        if (
          (span ||
            (b === FJORD && side > 0) ||
            (side > 0 && Math.sin(s / 75 + 0.45) > 0.25) ||
            (side < 0 && Math.cos(s / 98) < -0.84)) &&
          Math.abs(s) > 8
        ) {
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
      if ((b === 7 && Math.abs(d) > 26) || v.y < -26 || (Math.abs(s) < 66 && d > 0 && d < 128)) continue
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
      const d = (width + 0.83 + rnd() ** 1.8 * (b === 7 ? 26 : 9)) * (rnd() < 0.5 ? -1 : 1)
      const v = surface(i, rnd(), d),
        x = v.x,
        y = v.y - 0.04,
        z = v.z + base
      const h = 0.16 + rnd() ** 1.8 * 0.43 + noise(x * 0.5, z * 0.5) * 0.11
      if (h < 0.13 || (b === FJORD && (d > width + 1.9 || d < -width - 2.7))) continue
      if (b === 7 && noise(x * 0.57, z * 0.38) < -0.12) continue
      const size = grass.pos.length / 3,
        shade = 0.69 + rnd() * 0.42
      const flower = rnd() < (b === 3 ? 0.6 : 0.004)
      const theta = rnd() * 6.28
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
      if (flower) {
        const j = size + 8,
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
  return {
    index,
    land: land.build(),
    pavement: pavement.build(),
    gravel: gravel.build(),
    grass: grass.build(),
    grassStarts,
    props,
    ms: performance.now() - start,
  }
}
export type Tile = ReturnType<typeof generate>
