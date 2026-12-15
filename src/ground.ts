import { createNoise2D } from 'simplex-noise'
import { canyonFloor } from './canyon'
import { isViaduct, viaductBank } from './viaduct'
import { coastHeight, coastProfile } from './coast'
import { spitiHeight, spitiSection } from './spiti'
import { agumbeHeight, agumbeSection } from './agumbe'
import {
  FJORD,
  JOURNEY,
  PLAINS,
  MOOR,
  WOODS,
  coverage,
  scenery,
  bridge,
  deckOffset,
  clamp,
  mix,
  random,
  region,
  smooth,
  tunnel,
  tunnelDistance,
  type Settings,
} from './config'
import { point, type Road, type Sample } from './road'

// Each rail mesh spans the four stations starting at s. Leave a clear
// turnout at the start, except on the exposed side of the fjord.
export function hasRail(c: Settings, s: number, side: number) {
  const start = Math.floor(s / 4) * 4
  if (tunnel(start)) return false
  if (
    bridge(start) ||
    bridge(start + 16) ||
    bridge(start - 16) ||
    (side > 0 && region(start, c) === FJORD)
  )
    return true
  if (Math.abs(start) < 80) return false
  const area = region(start, c)
  if ([PLAINS, MOOR, 3, 7].includes(area)) return false
  if (area === 4 && side > 0) return true
  return side > 0 ? Math.sin(start / 75 + 0.45) > 0.25 : Math.cos(start / 98) < -0.84
}

// Beyond 15 m terrain columns run east/west so the inside of a
// hairpin cannot fold over itself. Invert the same basis for motion.
const normalReach = 15
export function groundPoint(p: Sample, d: number) {
  const sat = clamp(d, -normalReach, normalReach)
  const v = point(p, sat)
  v.x += d - sat
  return v
}
export function offset(p: Sample, d: number, forward: number, across: number) {
  const sat = clamp(d, -normalReach, normalReach)
  const metric = p.k * (1 - p.curv * sat)
  // Project the full step into the road normal first. Only the portion
  // beyond the seam needs a longitudinal correction.
  const lateral = sat + (d - sat) * p.nx + across
  const inward = clamp(lateral, -normalReach, normalReach)
  const outward = (lateral - inward) / p.nx
  return {
    s: p.s + (forward - p.nz * (outward - (d - sat))) / metric,
    d: inward + outward,
  }
}

export function surfaceGrid(c: Settings) {
  const noise = createNoise2D(random(c.seed)),
    width = c.width * 0.5
  // Reuse the profile for placement, normals and tire samples across a row.
  const profiles = new WeakMap<Sample, ReturnType<typeof scenery>>()
  const relief = canyonFloor(c.seed, noise)
  const coastRows = new WeakMap<Sample, ReturnType<typeof coastProfile>>()
  const spitiRows = new WeakMap<Sample, ReturnType<typeof spitiSection>>()
  const ghatRows = new WeakMap<Sample, ReturnType<typeof agumbeSection>>()
  function ground(p: Sample, d: number) {
    let view = profiles.get(p)
    if (!view) {
      view = scenery(p.s, c)
      profiles.set(p, view)
    }
    const t = Math.abs(d) - width,
      sign = Math.sign(d)
    const sat = clamp(d, -normalReach, normalReach)
    const { x, z } = groundPoint(p, d)
    const n = noise(x * 0.0016, z * 0.0016),
      h = noise(x * 0.006 + n * 0.5, z * 0.006),
      civil = c.biome
    const gallery = tunnelDistance(p.s)
    const coast = coverage(view, 4)
    const ghats = coverage(view, 2)
    const shore = sign > 0 ? coast : 0
    const canyon = coverage(view, 7),
      plain = coverage(view, PLAINS),
      moor = coverage(view, MOOR)
    const valleyFloor = coverage(view, 3),
      ridge = coverage(view, 1),
      forest = coverage(view, WOODS)
    const offset = deckOffset(p.s)
    const span = Math.abs(offset)
    const arch = span < 112 && isViaduct(p.s, c)
    const valley = arch ? 0 : 1 - smooth((span - 57) / 23)
    const rock = Math.max(0, Math.abs(d) - 10)
    // Use broad folds on the valley floor and shorter wavelengths near
    // the road. A narrow noise octave must never grow with distance from
    // the centreline or individual terrain rows turn into steep fins.
    const folds = noise(x * 0.00114, z * 0.00105 + n * 0.19)
    const detail = 1 - smooth((rock - 9) / 80)
    // Keep rolling terrain in the actual wheel mesh. Sub-wheelbase noise on
    // a 2–4 m grid aliases into sharp crests at each triangle boundary.
    const ripple = noise(x * 0.031, z * 0.032) * 0.72 + noise(x * 0.12, z * 0.13) * 0.055
    const bank = sign < 0 ? 0.188 : -0.137
    let delta =
      bank * rock +
      ripple * detail +
      (0.083 * n + 0.075 * folds) * Math.min(rock, 440) +
      0.108 * h * Math.min(rock, 68) +
      0.048 * noise(x * 0.014, z * 0.014) * Math.min(23, rock)
    // Low wooded islands break the waterline well in front of the
    // mountain range. Use the same triangles for the trees and the shore.
    const inland = Math.min(1, canyon + shore + plain + moor + ridge + valleyFloor + forest + ghats)
    let island = 0
    const islet = d >= 335 && d <= 820 && inland < 1
    if (islet) {
      const reach = Math.abs(d - 573 - 52 * n) / 214
      const core = 1 - smooth(reach)
      const spine = noise(0.0027 * x + 0.31 * n, 0.0028 * z + 0.12)
      const shore = core * (30 + 31 * spine + 11 * h + 9 * folds) + 1.4 * ripple - 19
      island = waterLevel(c) + shore
      if (!inland) return { x, y: island, z }
    }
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
      const height =
        sign < 0
          ? up + (0.16 + 0.74 * smooth((t - 32) / 141)) * delta
          : -shoreDrop * (1 - down) + down * 12
      return {
        x,
        y:
          p.y +
          p.bank * sat -
          0.085 +
          height * Math.min(1.6, 0.55 + c.peaks * 0.45) * ramp -
          valley * 45 * (1 - smooth((t - 32) / 66)),
        z,
      }
    }
    if (canyon) {
      const walls = relief(x, z, t, sign > 0)
      delta = mix(delta, 0.085 * delta + walls + n * rock * 0.021, canyon)
    }
    // Vary the valley cross-section outside the rideable shoulder.
    const apron = smooth((t - 2) / 23)
    if (plain) delta = mix(delta, ripple * 0.48 + apron * (2.9 * h + 5 * n + 0.009 * rock), plain)
    if (moor) {
      const stream = smooth((t - 40) / 60) * smooth((46 - Math.abs(t - 151 - 59 * n)) / 33)
      delta = mix(
        delta,
        ripple + apron * (8 * h + 18 * n + Math.max(0, rock - 200) * 0.09 - 48 * stream),
        moor,
      )
    }
    if (forest) delta += apron * (4 + 6 * h + rock * 0.055) * forest
    delta *= c.peaks * (1 - 0.61 * valleyFloor)
    // The turnout opens onto a gently graded meadow. Ease it back into
    // the original hills before reaching the first wooded section.
    const meadow = (1 - smooth((Math.abs(p.s) - 55) / 75)) * (1 - smooth((rock - 30) / 120))
    delta *= 1 - 0.56 * meadow

    const cover =
      (1 - smooth((gallery - 64) / 8)) * smooth((t - 1.5) / 4) * (1 - smooth((t - 10) / 60))
    // A sheltered inlet on the lake side, and forested spurs on the
    // other bank. Blend out road camber and engineered bridge cuts.
    const lake = sign > 0 && inland < 1
    const flank = smooth((rock - 55) / 220)
    if (lake)
      delta = mix(
        delta,
        -56 + Math.min(0, delta) * 0.25,
        (1 - inland) * smooth((rock - 88 - 46 * n) / 189),
      )
    // Hand off to the surveyed mountain grid below the waterline. Far
    // columns are hundreds of metres apart and cannot carry sharp relief.
    delta = mix(delta, -52, smooth((rock - 290) / 630))
    let y =
      p.y * (1 - flank) +
      p.bank * sat * detail -
      0.092 +
      smooth((t - 0.6) / 8) * (delta + 0.34) +
      noise(x * 0.28, z * 0.35) * 0.025 * detail * smooth((t - 0.45) / 2) -
      valley * 45 * (1 - smooth((t - 32) / 66))
    if (ghats && t > 3) {
      let section = ghatRows.get(p)
      if (!section) {
        section = agumbeSection(c.seed, p.s)
        ghatRows.set(p, section)
      }
      const relief = agumbeHeight(section, t, sign > 0, h, ripple, noise(z * 0.019 + x * 0.004, 38))
      const ravine = valley * 46 * (1 - smooth((t - 37) / 94))
      const slope = p.y + c.peaks * relief
      const floor = Math.max(slope, waterLevel(c) + 4 + 3 * folds)
      const low = mix(floor - ravine, waterLevel(c) - 20, smooth((t - 390) / 420))
      y = mix(y, low, ghats * smooth((t - 3) / 5))
    }
    if (ridge && t > 5) {
      let section = spitiRows.get(p)
      if (!section) {
        section = spitiSection(c.seed, p.s)
        spitiRows.set(p, section)
      }
      const slope = spitiHeight(
        section,
        t,
        sign > 0,
        p.y,
        waterLevel(c),
        c.peaks,
        h,
        ripple,
        noise(x * 0.061 + z * 0.028, z * 0.045),
        noise(p.s * 0.0022, 28),
        noise(p.s * 0.005, 19),
      )
      const gulch = valley * 45 * (1 - smooth((t - 32) / 66))
      // Carry the side stream under the bridge and into the main channel.
      const join = sign > 0 ? 1 - smooth((t - 214) / 55) : 1 - smooth((t - 24) / 65)
      const strip = join * (1 - smooth((span - 12 - 16 * h) / 38))
      const channel = mix(slope - gulch, Math.min(slope - gulch, waterLevel(c) - 4 + ripple), strip)
      y = mix(y, channel, ridge * smooth((t - 5) / 9))
    }
    if (coast && t > 4) {
      let profile = coastRows.get(p)
      if (!profile) {
        profile = coastProfile(c.seed, p.s)
        coastRows.set(p, profile)
      }
      const cut = coastHeight(
        profile,
        t,
        sign > 0,
        p.y,
        waterLevel(c),
        c.peaks,
        h,
        ripple,
        noise(x * 0.061 + z * 0.028, z * 0.045),
      )
      // Broaden the drainage below the bridge inland. Fade into the
      // abutments above the water while keeping the lane height unchanged.
      const inlet = (1 - smooth((span - 30 - 9 * h) / 63)) * (1 - smooth((t - 35) / 132))
      const cleft = valley * 45 * (1 - smooth((t - 32) / 66))
      const bank = mix(cut - cleft, Math.min(cut - cleft, waterLevel(c) - 6 + 5 * h), inlet)
      y = mix(y, bank, coast * smooth((t - 4) / 6))
    }
    if (arch && t < 139) y = viaductBank(y, p.y + p.bank * sat, t, offset, ripple, h, sign)
    if (islet) return { x, y: mix(island, y, inland), z }
    return { x, y: mix(y, Math.max(y, p.y + 12 + 2 * h), cover), z }
  }
  const mesas =
    c.biome === 7 || c.biome === 4 || c.biome === 1 || c.biome === 2 || c.biome === JOURNEY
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
    normalReach,
    17,
    22,
    ...(mesas ? [25] : []),
    29,
    38,
    ...(mesas ? [44] : []),
    49,
    ...(mesas ? [56] : []),
    63,
    ...(mesas ? [69, 76] : []),
    82,
    ...(mesas ? [89, 96] : []),
    104,
    116,
    ...(mesas ? [119, 125] : []),
    132,
    ...(mesas ? [141, 150, 158] : []),
    166,
    ...(mesas ? [177, 187, 197] : []),
    206,
    ...(mesas ? [221, 237, 246] : [224, 242]),
    260,
    ...(c.biome === 1 || c.biome === JOURNEY ? [270, 292, 320, 355] : []),
    280,
    305,
    335,
    373,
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
    .concat(
      offsets,
      [
        353, 391, 410, 450, 470, 490, 510, 530, 570, 590, 610, 630, 650, 670, 690, 710, 730, 772,
        796, 820,
      ],
    )
  // Insert the extra columns only on the lake side.
  cols.sort((a, b) => a - b)
  const step = c.quality === 0 ? 4 : 2

  return { ground, noise, cols, step }
}

export function waterLevel(c: Pick<Settings, 'biome' | 'hills'>) {
  return c.biome === FJORD ? -3.2 - c.hills * 8.65 : -32
}

// Retain just the nearby rows used by wheels and the camera. Physics can
// query a new section before the rendering worker has delivered its meshes.
function makeSampler(road: Road) {
  const { cols, step, ground } = surfaceGrid(road.c)
  const width = road.c.width * 0.5
  const rows = new Map<number, { p: Sample; heights: number[] }>()
  function vertex(s: number, j: number) {
    let row = rows.get(s)
    if (!row) {
      if (rows.size >= 32) rows.delete(rows.keys().next().value!)
      row = { p: road.at(s), heights: [] }
      rows.set(s, row)
    }
    return (row.heights[j] ??= ground(row.p, cols[j]).y)
  }
  return (s: number, d: number) => {
    const edge = Math.abs(d) - width
    if (edge <= 0.91) {
      const p = road.at(s)
      const drop = edge > 0 ? 0.014 * smooth(edge / 0.09) + 0.069 * clamp((edge + 0.02) / 0.93) : 0
      return p.y + p.bank * d - drop
    }
    // Use the same diagonal as MeshData.quad, including at negative stations.
    const a = Math.floor(s / step) * step
    const t = (s - a) / step
    let j = 1
    while (j < cols.length - 1 && d > cols[j]) j++
    const u = clamp((d - cols[j - 1]) / (cols[j] - cols[j - 1]))
    const reverse = t + u > 1
    const i = reverse ? a + step : a
    const k = reverse ? j : j - 1
    const h = vertex(i, k)
    const y =
      h +
      (vertex(i, reverse ? j - 1 : j) - h) * (reverse ? 1 - u : u) +
      (vertex(reverse ? a : a + step, k) - h) * (reverse ? 1 - t : t)
    if (edge >= 1.18) return y
    const p = road.at(s)
    return mix(p.y + p.bank * d - 0.083, y, smooth((edge - 0.91) / 0.27))
  }
}
const cache = new WeakMap<Road, ReturnType<typeof makeSampler>>()
export function elevation(road: Road, s: number, d: number) {
  let fn = cache.get(road)
  if (!fn) {
    fn = makeSampler(road)
    cache.set(road, fn)
  }
  return fn(s, d)
}

export function loose(c: Settings, d: number) {
  return smooth((Math.abs(d) - c.width * 0.5) / 0.85)
}

export function footprint(
  road: Road,
  p: Sample,
  d: number,
  heading: number,
  front: number,
  rear: number,
) {
  const q = groundPoint(p, d)
  const sin = Math.sin(heading),
    cos = Math.cos(heading)
  const height = (f: number, r: number) => {
    const at = offset(p, d, cos * f - sin * r, sin * f + cos * r)
    return elevation(road, at.s, at.d)
  }
  const hf = height(front, 0),
    hr = height(-rear, 0)
  const y = (hf * rear + hr * front) / (front + rear)
  const grade = (hf - hr) / (front + rear)
  const bank = (height(0, 0.45) - height(0, -0.45)) / 0.9
  return { x: q.x, y, z: q.z, grade, bank, curve: (2 * (y - height(0, 0))) / (front * rear) }
}
