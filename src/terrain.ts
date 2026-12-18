import { hasRail, surfaceGrid, waterLevel } from './ground'
import { isViaduct } from './viaduct'
import { agumbeSection } from './agumbe'
import {
  FJORD,
  MOOR,
  PLAINS,
  WOODS,
  bridge,
  deckOffset,
  clamp,
  tunnel,
  random,
  scenery,
  coverage,
  mix,
  type Settings,
} from './config'
import { Road, CHUNK, point } from './road'
import { basinAt, roadPeriod } from './road-water'
import { forestFloor } from './forest-floor'
import { regionalPlant } from './verge'
export interface Data {
  pos: Float32Array
  uv: Float32Array
  col: Float32Array
  idx: Uint32Array
  normal?: Float32Array
  verge?: Float32Array
}
export class MeshData {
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
const hum = [0.78, 0.09, 1, 0.23, 0.26, 0.96, 0.54, 0, 0.62, 0.39, 0, 0.97, 0.04, 1, 0]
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
  [1.47, 0.89, 0.32],
  [0.39, 0.49, 0.26],
  [0.87, 0.8, 0.51],
]
export function prepareTerrain(c: Settings, index: number) {
  const start = performance.now(),
    road = new Road(c),
    base = index * CHUNK,
    rnd = random(c.seed + index * 9287)
  const { noise, cols, step, ground } = surfaceGrid(c),
    width = c.width * 0.5
  const islets = random(c.seed + index * 5099 + 2)
  const saplings = random(c.seed + index * 7351 + 3)
  const brush = random(c.seed + index * 9281 + 11)
  const land = new MeshData(),
    pavement = new MeshData(),
    gravel = new MeshData()
  // Keep the original placement stream interleaved with the trees and rocks.
  // Only the decorative mesh expansion can wait until the ground is ready.
  const roots: number[] = []
  // Each range begins at a road station and ends before the next range.
  // Empty stretches (bridges, tunnels) still have a boundary.
  const grassStarts: number[] = []
  let hasCoast = false
  let viaduct: number | undefined
  const props: Record<string, number[][]> = {
    trees: [],
    shrubs: [],
    stones: [],
    riprap: [],
    chips: [],
    ledges: [],
    crags: [],
    guardrail: [],
    chevron: [],
    lamp: [],
    chalet: [],
    windmill: [],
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
  const timber = new MeshData()
  const verge = new Float32Array((ps.length - 2) * cols.length * 2)
  const sample = (s: number, d: number) => {
    const i = Math.floor(s / step)
    const p = surface(i + 1, s / step - i, d)
    p.z += base
    return p
  }
  const floor = forestFloor(c, base, sample, timber)
  const debris = random(c.seed + index * 8791 + 22)
  // Fit an integral number of eight-metre repeats to each arc so the
  // aggregate, edge stripes and dashed centre line agree at shared vertices.
  let arc = 0
  for (let i = 2; i < ps.length - 1; i++) arc += Math.hypot(ps[i].x - ps[i - 1].x, step)
  const uvScale = (Math.round(arc / 8) * 8) / arc
  // Separate the 8 m marking phase from a longer coordinate for repairs.
  // Wrapping only at a tile boundary preserves interpolation and precision.
  const phase = ((base % roadPeriod) + roadPeriod) % roadPeriod
  let length = 0
  for (let i = 1; i < ps.length - 1; i++) {
    const p = ps[i],
      s = p.s,
      view = scenery(s, c),
      coast = coverage(view, 4),
      ridge = coverage(view, 1),
      ghats = coverage(view, 2),
      ghat = ghats ? agumbeSection(c.seed, s) : undefined,
      b = view.t < 0.5 ? view.from : view.to,
      mnt = greens[view.from].map((x, k) => mix(x, greens[view.to][k], view.t)),
      plain = coverage(view, PLAINS),
      wood = coverage(view, WOODS),
      prairie = coverage(view, MOOR),
      grove = noise(s * 0.006, 1.95),
      density = mix(hum[view.from], hum[view.to], view.t),
      islands =
        1 - plain - wood - prairie - ridge - coverage(view, 3) - coast - coverage(view, 7) - ghats
    if (coast > 0) hasCoast = true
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
      const k = 2 * ((i - 1) * cols.length + j)
      verge[k] = Math.abs(d) - width
      verge[k + 1] =
        wood +
        ghats * (0.62 + 0.36 * (ghat?.runoff ?? 0)) +
        0.54 * coverage(view, 5) +
        0.24 * coverage(view, 0)
      const island = d >= 335 && d <= 820 ? 1 - 0.815 * islands : 1
      const crop = plain
        ? plain *
          clamp((Math.abs(d) - 8) / 15) *
          noise(
            Math.floor((v.x + 0.31 * v.z) / 54) * 0.73,
            Math.floor((v.z - 0.31 * v.x) / 122) * 0.86,
          )
        : 0
      land.vertex(
        v.x,
        v.y,
        v.z + base,
        v.x / 8,
        (v.z + base) / 8,
        shade * mnt[0] * island * (1 + 0.76 * crop),
        shade * mnt[1] * island * (1 + 0.18 * crop),
        shade * mnt[2] * island * (1 - 0.48 * crop),
      )
      if (i < ps.length - 2 && j < cols.length - 1)
        land.quad((i - 1) * cols.length + j, cols.length)
    }
    const off = deckOffset(s)
    const arch = Math.abs(off) <= 80 && isViaduct(s, c)
    if (arch && off === 0 && s < base + CHUNK) viaduct = s
    // The asphalt's RGB attribute carries station, bend-dependent tire path
    // and drainage. Both sides share a tangent plane across chunk joins.
    const path = clamp(31 * p.curv, -0.38, 0.38) + noise(s * 0.025, 38) * 0.14
    const nx = -p.grade * p.nz - p.bank * p.nx
    const nz = p.grade * p.nx - p.bank * p.nz
    const norm = Math.hypot(nx, 1, nz)
    for (const d of [-width, width]) {
      const v = point(p, d)
      const drainage = basinAt(p, d)
      pavement.vertex(v.x, v.y, v.z + base, d / 4, length / 4, phase + (s - base), path, drainage)
      pavement.norm.push(nx / norm, 1 / norm, nz / norm)
      const apron = arch ? 0.52 : 0.83 + 0.27 * noise(s * 0.15, d) + 0.14 * noise(s * 0.039, d)
      const outer = d + Math.sign(d) * apron
      for (const h of d > 0 ? [d, outer] : [outer, d]) {
        const w = point(p, h)
        gravel.vertex(w.x, w.y - (h === d ? 0 : 0.083), w.z + base, h / 2, length / 2)
      }
    }
    if (i < ps.length - 2) {
      pavement.quad((i - 1) * 2, 2)
      gravel.quad((i - 1) * 4, 4)
      gravel.quad((i - 1) * 4 + 2, 4)
    }
    grassStarts.push(roots.length)
    floor.row()
    if (s === base + CHUNK) continue
    if (islands > 0.5) {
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
        if (!(span && arch) && hasRail(c, s, side)) {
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
        if (!(span && arch) && Math.abs(p.curv) > 0.008 && s % 32 === 0 && side * p.curv < 0)
          prop('chevron', side * (width + 1.34), -0.13, 0, Math.sign(p.curv))
        if (!(span && arch) && (b === 9 || span) && side === 1 && s % 32 === 0)
          prop('lamp', width + 1.2, -0.15)
        if (span && !arch && s % 16 === 8)
          prop('bridge', side * width * 0.5, 0, 0, width / 5.5, p.k)
      }
    // Protect the springings with broken rock. Work in the same ground
    // triangles that seat the foundations and leave the central flow open.
    // The approach greenery stops on steep, exposed faces.
    if (arch && s % 4 === 0 && Math.abs(off) >= 24) {
      const rng = random(c.seed ^ Math.imul(s / 4, 0x35c9ad))
      const bank = Math.abs(off)
      const water = waterLevel(c)
      for (const side of [-1, 1]) {
        const run = noise(s * 0.031, 11 * side)
        for (let k = 0; k < 4; k++) {
          const t = rng(),
            dist = 5 + rng() ** 1.5 * 45
          const d = side * (width + dist)
          const v = surface(i, t, d)
          if (v.y < water - 2.5) continue
          const apron = bank > 39 && bank < 68 && dist < 16
          const spray = Math.abs(v.y - water) < 4
          if (apron || spray || (run > 0.12 && bank < 74)) {
            // Reserve the verge even when the longest crag face points at the road.
            const radius = Math.min((dist - 4) / 1.6, (apron ? 2.1 : 1.25) + rng() * 2.6)
            props.crags.push([
              v.x,
              v.y - 0.28 * radius,
              v.z + base,
              side * 0.4 + run * 0.61 + rng() * 0.63,
              radius,
              radius * (0.54 + rng() * 0.41),
              0.66 + 0.56 * rng(),
              rng(),
            ])
            for (let j = 0; j < 3; j++) {
              const along = rng()
              const scatter = dist + (rng() - 0.5) * radius * 2
              const size = 0.24 + rng() ** 2 * 1.5
              const q = surface(i, along, side * (width + Math.max(4 + size * 1.6, scatter)))
              if (q.y > water - size)
                (size < 0.62 ? props.chips : props.riprap).push([
                  q.x,
                  q.y - 0.21 * size,
                  q.z + base,
                  rng() * 6.28,
                  size,
                  0.77 + 0.4 * rng(),
                  b,
                  0,
                  0.21 * size,
                ])
            }
          } else if (
            coast > 0.65 &&
            bank >= 64 &&
            v.y > water + 3 &&
            Math.abs(v.y - surface(i, t, d + side * 2).y) < 1.3 &&
            rng() < c.density
          ) {
            const h = 0.67 + 1.48 * rng()
            props.shrubs.push([v.x, v.y - 0.21 * h, v.z + base, rng() * 6, h, 4, rng(), rng(), 1])
          }
        }
      }
    }
    if (bridge(s) || tunnel(s + step)) continue
    floor.windfall(s - base, b, grove)
    // Trace each inland cut from the shoulder up. Place the largest
    // buttress where the slope starts, with broken blocks at its foot.
    // Never anchor the underside high on an exposed vertical wall.
    if (s % 8 === 0 && c.peaks > 0 && (ridge > 0.25 || coast > 0.55 || ghats > 0.5)) {
      const high = ridge > 0.25
      const rock = random(c.seed ^ Math.imul(s / 8, high ? 0x78bd93 : 0x74fa65))
      const strength =
        clamp(Math.max((ghats - 0.5) * 1.6, high ? (ridge - 0.25) * 2 : (coast - 0.55) * 3)) *
        Math.min(1, c.peaks)
      const uphill = ghats > 0.5 && ghat && ghat.grade < 0 ? 1 : -1
      const seam = noise(s * 0.009, high ? 47 : 85)
      const t = rock()
      let toe = 7
      for (; toe < 35; toe += 3) {
        const near = surface(i, t, uphill * (width + toe))
        const upper = surface(i, t, uphill * (width + toe + 6))
        if (upper.y - near.y > 3.2 && near.y > waterLevel(c) + 1) break
      }
      if (toe < 35 && seam > -0.72) {
        const dip = seam * 0.75 - p.yaw
        const mass = (4 + rock() * 5.5) * (0.87 + seam * 0.23)
        // Smaller fragments collect in sheltered pockets along the toe.
        const count = 1 + Number(rock() < 0.72) + Number(seam > 0.36)
        for (let j = 0; j < count; j++) {
          const along = j === 0 ? t : rock()
          const r = (j === 0 ? mass : mass * (0.22 + rock() * 0.47)) * (1 - 0.44 * ghats)
          const d = Math.max(4 + 1.52 * r, toe + (j === 0 ? mass * 0.32 : -rock() * 6))
          const v = surface(i, along, uphill * (width + d))
          const foot = surface(i, along, uphill * (width + d - r * 0.9))
          const upper = surface(i, along, uphill * (width + d + r))
          if (foot.y < waterLevel(c) + 0.5 || upper.y < foot.y - 1.5) continue
          const h =
            Math.min(r * (1.02 + 0.59 * rock()), r * 0.54 + Math.max(0, upper.y - foot.y) * 0.72) *
            strength
          if (h < 0.52) continue
          if (foot.y > p.y + Math.max(2, h * 0.62)) continue
          const root = Math.min(v.y - h * 0.29, foot.y + h * 0.08)
          props.crags.push([
            v.x,
            root,
            v.z + base,
            dip + rock() * 1.28 - 0.64,
            r,
            h * (1 + ghats * 0.68),
            0.74 + rock() * 0.42,
            rock(),
          ])
        }
      }
      // Loose talus follows the local fall line into the flatter apron.
      if (seam > -0.32 && (high || toe < 35)) {
        for (let j = 0; j < (high ? 16 : 11); j++) {
          const offset =
            uphill * (width + (ghats > 0.5 ? 4 : 2.1) + rock() ** 0.62 * Math.min(14, toe + 1))
          const along = rock()
          const v = surface(i, along, offset)
          const radius = (0.12 + rock() ** 2.4 * 1.18) * strength
          if (
            radius < 0.08 ||
            v.y > p.y + 3 ||
            v.y < waterLevel(c) + 0.4 ||
            Math.abs(v.y - surface(i, along, offset - uphill * 1.6).y) > 1
          )
            continue
          const target = radius < 0.62 ? props.chips : props.stones
          target.push([
            v.x,
            v.y - 0.3 * radius,
            v.z + base,
            rock() * 6,
            radius,
            0.7 + rock() * 0.62,
            high ? 1 : 4,
            0,
            0.3 * radius,
          ])
        }
      }
    }
    // Sample the actual cut and high-water line, including the approach to
    // bridges. Keep the rock clusters independent of the planting stream.
    if (coast > 0.55 && s % 8 === 0 && c.peaks > 0) {
      const rock = random(c.seed ^ Math.imul(s / 8, 0x19acd3))
      const scale = Math.min(1, c.peaks) * Math.min(1, (coast - 0.55) * 3)
      const water = waterLevel(c)
      const t = rock()
      const joint = noise(s * 0.006, 85)
      const cluster = (d: number, radius: number, rise: number, yaw: number, count: number) => {
        for (let k = 0; k < count; k++) {
          const r = radius * (k === 0 ? 1 : 0.28 + 0.5 * rock())
          const offset = d + (k === 0 ? 0 : (rock() - 0.5) * radius * 2)
          if (Math.abs(offset) < width + 4 + r * 1.6) continue
          const v = surface(i, k === 0 ? t : rock(), offset)
          const h = Math.min(r * 1.57, ((rise * r) / radius) * (0.78 + rock() * 0.45)) * scale
          if (h < 0.45 || v.y + h < water - 0.5) continue
          props.crags.push([
            v.x,
            v.y - 0.26 * r,
            v.z + base,
            yaw + rock() * 0.61,
            r,
            h,
            0.54 + 0.56 * rock(),
            rock(),
          ])
        }
      }
      // The marine formation stream is independent of inland rock density.
      // Follow the edge down until the slope meets the sea.
      let bank = width + 8
      while (bank < 170 && surface(i, t, bank).y > water) bank += 4
      if (bank < 170 && joint < 0.55) {
        cluster(bank - 3 - rock() * 6, 3 + rock() * 8, 4 + rock() * 7, joint + 0.8, 3)
        if (s % 48 === 0 && noise(s * 0.004, 47) > 0.17) {
          // The seabed sits 12 m below the surface offshore. The main
          // stack and satellites rise from it and share its contact plane.
          const d = bank + 28 + rock() * 75
          cluster(d, 16 + rock() * 12, 21 + rock() * 16, joint, 5)
          cluster(d + 24, 11 + rock() * 7, 18 + rock() * 7, joint + 0.4, 3)
        }
      }
    }
    // Raised beds break into buttresses along the exposed banks. A
    // separate seed preserves the original obstacle and planting sequence.
    if (s % 8 === 0 && coverage(view, 7) > 0.18 && c.peaks > 0) {
      const rock = random(c.seed ^ Math.imul(s / 8, 0x519a37))
      for (const side of [-1, 1]) {
        const strength = coverage(view, 7) * c.peaks
        const weathering = noise(s * 0.017, side * 9.1)
        if (weathering < -0.52) continue
        const t = rock()
        for (let j = 0; j < 3; j++) {
          const d = side * (width + 18 + j * 28 + rock() * 24)
          const v = surface(i, t, d)
          const foot = surface(i, t, d - side * 6)
          const back = surface(i, t, d + side * 5)
          if (v.y - foot.y < 0.54 || v.y - foot.y > 6.7 || v.y < p.y + 1 || back.y < v.y + 0.44)
            continue
          const radius = 2.5 + rock() * 3.8
          const rise =
            Math.min(radius * 0.93, (back.y - v.y) * 0.55 + 0.91 + rock() * 2.25) *
            Math.min(1, strength)
          if (rise < 0.5 || v.y - foot.y > rise * 2.25) continue
          const yaw = noise(s * 0.008, side * 0.53) * 0.62 + rock() * 0.63
          props.ledges.push([
            v.x,
            v.y - 0.33,
            v.z + base,
            yaw,
            radius,
            rise,
            0.83 + rock() * 0.36,
            rock(),
          ])
          // Smaller fragments fall toward the base of the same bed.
          for (let k = 0; k < 4; k++) {
            const q = surface(i, rock(), d - side * (radius * 0.84 + rock() * 5))
            const size = 0.21 + rock() ** 2 * 1.14
            const fragments = size < 0.62 ? props.chips : props.stones
            fragments.push([
              q.x,
              q.y - 0.27 * size,
              q.z + base,
              yaw + rock(),
              size,
              1 + rock() * 0.48,
              7,
              0,
              0.27 * size,
            ])
          }
          if (rock() < 0.48) break
        }
      }
    }
    // Plant wind farms in exposed stretches. Keep the approaches clear.
    if ((plain > 0.46 || prairie > 0.62) && s % 96 === 0 && Math.abs(s) > 60 && grove > -0.58) {
      const d = (noise(s * 0.021, 8) > 0 ? 1 : -1) * (83 + 52 * (1 + noise(8, s * 0.009)))
      const q = surface(i, 0, d)
      if (q.y > waterLevel(c) + 3) {
        const size = 1 + 0.18 * noise(s * 0.035, 7)
        props.windmill.push([q.x, q.y - 0.9, q.z + base, 0.43 + 0.21 * grove, size, size, 0, 0])
      }
    }
    if (
      [0, 3, 5, 6, PLAINS].includes(b) &&
      s % 32 === 0 &&
      Math.abs(s) > 90 &&
      noise(s * 0.0041, 12.5) > 0.33
    ) {
      const side = noise(s * 0.003, 51) > 0 ? 1 : -1
      const q = surface(i, 0, side * (width + 11 + noise(3, s * 0.017) * 5))
      props.chalet.push([
        q.x,
        q.y - 0.34,
        q.z + base,
        -p.yaw - side * 1.57 + noise(s * 0.04, 5) * 0.13,
        1,
        1,
        0,
        0,
      ])
    }
    // Vary the roadside canopy in clusters, alternating open views and shade.
    if (ghat && s % 8 === 0 && ghats > 0.3) {
      // Secondary crowns fill the middle distance where the terrain turns
      // down into the lowland. Keep them away from detailed near-tree slots.
      const crown = random(c.seed ^ Math.imul(s / 8, 0x6a41f7))
      for (let k = 0; k < 17; k++) {
        const along = crown()
        const d = (k % 3 === 0 ? -1 : 1) * (145 + crown() * 292)
        if (crown() > ghats * c.density * (0.76 + 0.22 * grove)) continue
        const root = surface(i, along, d)
        if (root.y < waterLevel(c) + 2 || Math.abs(surface(i, along, d + 3).y - root.y) > 3.5)
          continue
        const h = 15 + crown() * 15 + ghat.runoff * 4
        props.trees.push([
          root.x,
          root.y - h * 0.05,
          root.z + base,
          crown() * 6.28,
          h,
          2,
          crown(),
          crown(),
        ])
      }
    }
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
    // Younger growth occupies pockets at the forest edge. Sample each
    // side independently to leave sightlines into occasional clearings.
    if (s % 4 === 0 && (b === WOODS || b === 2 || b === 5 || (b === 0 && Math.abs(s) > 110))) {
      for (const side of [-1, 1]) {
        const pocket = noise(s * 0.022, side * 29)
        if (pocket < (b === WOODS || b === 2 ? -0.46 : 0.03) || saplings() > c.density) continue
        const adult = saplings() < (b === WOODS || b === 2 ? 0.41 : 0.16)
        const d = side * (width + (adult ? 4.7 : 2.6) + 3.6 * saplings())
        const t = saplings()
        const root = surface(i, t, d)
        if (root.y < waterLevel(c) + 0.7) continue
        if (
          b === 2 &&
          (Math.abs(root.y - surface(i, t, d - side * 1.7).y) > 1.1 ||
            (side > 0 && Math.abs(s) < 42))
        )
          continue
        const h = adult ? 10 + 14 * saplings() : 1.7 + 4.6 * saplings()
        const species = b === WOODS && !adult && saplings() < 0.63 ? 2 : b
        floor.roots(s - base + t * step, d, h, species)
        props.trees.push([
          root.x,
          root.y - 0.14 - h * 0.018,
          root.z + base,
          saplings() * 6,
          h,
          species,
          saplings(),
          saplings(),
        ])
      }
    }
    // Clonal pockets of low growth follow damp hollows along the verge.
    // Keep their random stream and their footprints separate from solid
    // obstacles. A rider can still cross the shoulder through a thicket.
    if (
      s % 4 === 0 &&
      (b === WOODS || b === 2 || b === 5 || b === 0 || b === 6 || b === 4 || b === MOOR || b === 7)
    ) {
      const lush = b === WOODS || b === 2
      const dry = b === MOOR || b === 7
      for (const side of [-1, 1]) {
        if ((b === 4 && side > 0) || Math.abs(s) < 45) continue
        const shelter =
          noise(s * 0.024, side * 11.3) +
          0.42 * noise(s * 0.084, side * 3.8) +
          ghats * (ghat?.runoff ?? 0) * 0.54
        if (shelter < (lush ? -0.29 : 0.13) || brush() > 0.85 * c.density) continue
        const edge = 3.2 + brush() ** 2 * (dry ? 18 : b === 2 ? 5 : 9)
        const height = (0.68 + 0.85 * brush()) * (dry ? 0.72 : b === 2 ? 1.42 : 1)
        const hue = brush()
        const count = lush ? 3 : 2
        for (let k = 0; k < count; k++) {
          const d = side * (width + edge + 2.9 * brush() - 1.38)
          const t = brush()
          const root = surface(i, t, d)
          if (b === 2 && Math.abs(root.y - surface(i, t, d - side).y) > 0.92) continue
          if (root.y < waterLevel(c) + 0.25) continue
          const h = height * (k === 0 ? 1 : 0.46 + 0.45 * brush())
          props.shrubs.push([
            root.x,
            root.y - h * 0.23,
            root.z + base,
            brush() * 6.28,
            h,
            b,
            hue,
            brush(),
            1,
          ])
        }
      }
    }
    // Mature woodland crowns are much larger and overlap at meadow
    // spacing. Leave space between trunks and spend that budget on saplings.
    const cnt = Math.ceil(step * c.density * (b === FJORD ? 6 : 9 - 3.5 * wood))
    for (let t = 0; t < cnt; t++) {
      const d =
        (width + 1.9 + rnd() ** (1.28 + wood * 0.29) * (b === FJORD ? 94 : 320)) *
        (rnd() < 0.5 ? -1 : 1)
      if (b === FJORD && (d > 0 || d < -95)) continue
      const tInRow = rnd()
      const v = surface(i, tInRow, d),
        mask = noise(v.x * 0.017, v.z * 0.017) * 0.38 + noise(v.x * 0.065, v.z * 0.065) * 0.17
      // Keep the sheer cut exposed. Break the canopy into sheltered
      // stands, closing over the gullies but leaving the odd long view.
      const sheltered = ghat ? ghats * (ghat.runoff * 0.22 + (d * ghat.grade > 0 ? 0.09 : 0)) : 0
      if (b === 2 && Math.abs(v.y - surface(i, tInRow, d - Math.sign(d) * 2).y) > 1.57) continue
      if (
        (b === 7 && Math.abs(d) > 43) ||
        (b === 4 && d > 0) ||
        (b === 4 && Math.abs(v.y - surface(i, tInRow, d + 2).y) > 1.45) ||
        v.y < waterLevel(c) + 0.5 ||
        (Math.abs(s) < 36 && (d > 0 ? d < 98 : d > -41)) ||
        (Math.abs(s) < 86 && d > 0 && d < 68 && b !== 8)
      )
        continue
      if (
        Math.abs(d) < 42 &&
        rnd() <
          (b === 7 ? 0.41 : b === 1 ? 0.35 : b === MOOR ? 0.28 : b === PLAINS ? 0.018 : 0.14) &&
        (b !== FJORD || Math.abs(d) < width + 2.6)
      ) {
        const stone = [
          v.x,
          v.y - 0.28,
          v.z + base,
          rnd() * 6,
          0.24 +
            rnd() ** 3 *
              (b === 7 || b === 1 ? Math.min(3, Math.abs(d) * 0.17) : b === MOOR ? 1.1 : 1.52),
          0.68 + rnd(),
          b,
          0,
        ]
        if (b === 7 || b === 1) {
          const down = surface(i, tInRow, d - Math.sign(d) * 1.7)
          if (Math.abs(v.y - down.y) > 0.97) continue
          if (b === 1 && Math.abs(v.y - surface(i, tInRow, d + Math.sign(d) * 1.7).y) > 1.07)
            continue
          stone[1] = v.y - stone[4] * 0.24
        }
        // Last field records burial relative to the sampled terrain triangle.
        stone.push(v.y - stone[1])
        props.stones.push(stone)
        // Fallen chips cluster around the parent outcrop. Stay below
        // the collision threshold and out of the riding lane.
        const local = s - base + step * tInRow
        if (
          c.quality &&
          stone[4] > 0.72 &&
          Math.abs(d) < width + (b === 7 ? 36 : 14) &&
          local > 2 &&
          local < CHUNK - 2
        ) {
          const n = b === 7 || b === 1 || b === 4 ? 9 : 5
          for (let k = 0; k < n; k++) {
            const offset = Math.sign(d) * Math.max(width + 1.23, Math.abs(d) + debris() * 2.6 - 1.7)
            const q = sample(local + (debris() - 0.5) * 3.8, offset)
            const size = 0.061 + debris() ** 2 * 0.32
            props.chips.push([
              q.x,
              q.y - size * 0.19,
              q.z,
              stone[3] + debris() - 0.5,
              size,
              0.59 + debris(),
              b,
              0,
            ])
          }
        }
      } else if (
        density > 0 &&
        mask * (1 - plain) + density * (0.57 + grove * 0.56) + wood * 0.21 + sheltered > rnd() &&
        Math.abs(d) > width + 2.9
      ) {
        const species = rnd() < view.t ? view.to : view.from
        if (species === MOOR || species === 7 || species === 1) continue
        const h =
          (5 + rnd() ** 1.3 * 17) *
          (Math.abs(d) < 18 ? 0.74 : 1) *
          (1 + 0.17 * grove + wood * 0.68 + ghats * 0.32 + sheltered) *
          (b === 6 ? 0.54 : 1)
        floor.roots(s - base + step * tInRow, d, h, species)
        props.trees.push([
          v.x,
          v.y - 0.24 - h * 0.022,
          v.z + base,
          rnd() * 6,
          h,
          species,
          rnd(),
          rnd(),
        ])
      }
    }
    if (b === 8) continue
    for (let t = 0; t < step * (b === 3 ? 93 : b === 7 ? 22 : b === 1 ? 14 : 55) * c.density; t++) {
      // Spread a portion of the existing blade budget out into the meadow.
      const range = b === 7 ? 26 : b !== FJORD && t % 3 === 0 ? 72 : 9
      const d = (width + 0.83 + rnd() ** 1.8 * range) * (rnd() < 0.5 ? -1 : 1)
      const along = rnd()
      const v = surface(i, along, d),
        x = v.x,
        y = v.y - 0.04,
        z = v.z + base
      const patch = noise(x * 0.24, v.z * 0.24)
      const h = (0.18 + rnd() ** 1.8 * 0.43 + patch * 0.18) * (1 + 0.38 * plain - 0.24 * prairie)
      if (h < 0.13 || (b === FJORD && (d > width + 1.9 || d < -width - 2.7))) continue
      if (
        b === 2 &&
        (v.y < waterLevel(c) + 0.6 || Math.abs(v.y - surface(i, along, d + 1).y) > 0.76)
      )
        continue
      if (
        b === 4 &&
        (v.y < waterLevel(c) + 1 ||
          (Math.abs(d) > width + 5 && Math.abs(v.y - surface(i, along, d + 1).y) > 0.62))
      )
        continue
      if (b === 7 && noise(x * 0.57, z * 0.38) < -0.12) continue
      if (
        b === 1 &&
        (y < waterLevel(c) + 1 || patch < 0.26 || Math.abs(y - surface(i, along, d + 1).y) > 0.45)
      )
        continue
      const shade = (0.74 + rnd() * 0.34 + 0.13 * patch) * (1 - 0.22 * wood - 0.24 * ghats)
      const flower =
        rnd() <
        (b === 3
          ? 0.22 + 0.48 * patch
          : b === MOOR
            ? 0.07
            : b === 7 || b === PLAINS
              ? 0
              : patch > 0.28
                ? 0.12
                : 0.004)
      const theta = rnd() * 6.28
      roots.push(x, y, z, d, h, shade, +flower, theta, b)
    }
  }
  const timberStarts = floor.finish(props.trees)
  return {
    tile: {
      index,
      hasCoast,
      viaduct,
      land: { ...land.build(), verge },
      pavement: pavement.build(),
      gravel: gravel.build(),
      timber: timber.build(),
      timberStarts,
      falls: floor.falls,
      props,
      ms: performance.now() - start,
    },
    plan: { index, c, roots: new Float64Array(roots), starts: grassStarts },
  }
}

export type TerrainTile = ReturnType<typeof prepareTerrain>['tile']
export type GrassPlan = ReturnType<typeof prepareTerrain>['plan']

// Curved fronds share a central rachis. Adjacent leaflets use the same
// stem vertices so the silhouette is serrated even when viewed edge on.
function fern(
  g: MeshData,
  x: number,
  y: number,
  z: number,
  h: number,
  theta: number,
  shade: number,
) {
  for (let j = 0; j < 6; j++) {
    const a = theta + j * 2.4,
      dx = Math.sin(a),
      dz = Math.cos(a)
    const r = h * (0.64 + 0.06 * j)
    let last = 0
    for (let n = 0; n <= 7; n++) {
      const t = n / 7,
        bx = x + dx * r * t * t,
        by = y + h * t * (1.97 - 1.32 * t - 0.046 * j),
        bz = z + dz * r * t * t
      const s = shade * (0.28 + 0.86 * t),
        id = g.pos.length / 3
      g.vertex(bx, by, bz, -3, 1, s * 0.14, s * 0.32, s * 0.042)
      if (n > 0) {
        const w = r * (0.033 + 0.16 * Math.sin(2.85 * t))
        for (const side of [-1, 1]) {
          const tip = g.pos.length / 3
          g.vertex(
            bx + dz * side * w + dx * w * 0.31,
            by + 0.28 * w,
            bz - dx * side * w + dz * w * 0.31,
            -3,
            1,
            s * 0.39,
            s * 0.61,
            s * 0.11,
          )
          g.idx.push(last, id, tip)
        }
      }
      last = id
    }
  }
}

function grassMesh({ index, c, roots, starts }: GrassPlan) {
  const grass = new MeshData()
  const grassStarts: number[] = []
  const vertices: number[] = []
  const { noise } = surfaceGrid(c)
  const width = c.width * 0.5
  const tufts = random(c.seed + index * 5503 + 1)
  const pockets = random(c.seed + index * 3299 + 31)
  for (let row = 0; row < starts.length; row++) {
    grassStarts.push(grass.idx.length)
    vertices.push(grass.pos.length / 3)
    if (row === starts.length - 1) break
    let ghat: ReturnType<typeof agumbeSection> | undefined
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
      if (c.quality > 0 && Math.abs(d) - width > 1.18 && Math.abs(d) - width < 14) {
        // Sample the survey once per eligible row, in absolute route station.
        if (b === 2) ghat ??= agumbeSection(c.seed, (index + row / (starts.length - 1)) * CHUNK)
        if (
          regionalPlant(
            grass,
            x,
            y,
            z,
            h,
            theta,
            shade,
            b,
            noise(x * 0.29, (z - index * CHUNK) * 0.23),
            pockets(),
            b === 2 && ghat ? 0.9 * ghat.runoff + (d * ghat.grade > 0 ? 0.1 : 0) : 0,
          )
        )
          continue
      }
      const gold = b === PLAINS || b === 7 || b === 1
      const spread = b === PLAINS ? 1.48 : b === WOODS || b === 2 ? 1.68 : 1
      for (let k = 0; k < 2; k++) {
        const dx = Math.sin(theta + k * 1.57) * h * spread,
          dz = Math.cos(theta + k * 1.57) * h * spread
        grass.vertex(x - dx, y, z - dz, 0, 0, shade, shade, shade)
        grass.vertex(x + dx, y, z + dz, 1, 0, shade, shade, shade)
        grass.vertex(x - dx, y + h, z - dz, 0, 1, 2.1 * shade, 2.3 * shade, shade * 1.72)
        grass.vertex(x + dx, y + h, z + dz, 1, 1, 2.1 * shade, 2.3 * shade, shade * 1.72)
        if (gold || b === MOOR || b === 5)
          for (let j = grass.col.length - 12; j < grass.col.length; j += 3) {
            grass.col[j] *= gold ? 1.55 : 1.04
            grass.col[j + 1] *= gold ? 0.65 : 0.81
            grass.col[j + 2] *= gold ? 0.48 : 0.77
          }
        grass.quad(size + 4 * k, 2)
      }
      // Varied seed heads and leaf silhouettes catch the light at the
      // verge. A separate stream keeps the obstacle layout independent.
      if (
        c.quality > 0 &&
        [0, WOODS, 2, 5, FJORD].includes(b) &&
        Math.abs(d) - width < 8 &&
        h > 0.28 &&
        tufts() < (b === WOODS || b === 2 ? 0.089 : 0.026)
      ) {
        fern(grass, x, y, z, h * 1.4, theta, shade)
      } else if (c.quality > 0 && b !== 7 && Math.abs(d) - width < 10 && tufts() < 0.62) {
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
            (gold ? 0.94 : 0.38) * shade,
            (gold ? 0.56 : 0.442) * shade,
            0.118 * shade,
          )
          grass.idx.push(id, id + 1, id + 2)
        }
      }
      if (flower) {
        const j = grass.pos.length / 3,
          blue = b === MOOR || noise(x * 0.15, (z - index * CHUNK) * 0.15) > 0
        for (let k = 0; k < 5; k++)
          grass.vertex(
            x + (b === 3 ? 0.046 : 0.024) * Math.cos(k * 1.26),
            y + h * 0.87 + Math.sin(k * 1.26) * 0.024,
            z + 0.032 * Math.sin(k * 1.26),
            -1,
            1,
            blue ? 0.76 : 1.48,
            blue ? 0.29 : 0.94,
            blue ? 1.37 : 0.16,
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
// UVs are integer atlas flags (-6..1). Linear leaf and flower colors reach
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
