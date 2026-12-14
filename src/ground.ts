import { createNoise2D } from 'simplex-noise'
import { FJORD, bridge, clamp, mix, random, region, smooth, tunnel, type Settings } from './config'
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
  function ground(p: Sample, d: number) {
    const t = Math.abs(d) - width,
      sign = Math.sign(d)
    const sat = clamp(d, -normalReach, normalReach)
    const { x, z } = groundPoint(p, d)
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
    // Use broad folds on the valley floor and shorter wavelengths near
    // the road. A narrow noise octave must never grow with distance from
    // the centreline or individual terrain rows turn into steep fins.
    const folds = noise(x * 0.00114, z * 0.00105 + n * 0.19)
    const detail = 1 - smooth((rock - 9) / 80)
    const ripple = noise(x * 0.036, z * 0.038) * 0.91 + noise(x * 0.14, z * 0.154) * 0.15
    const bank = sign < 0 ? 0.188 : -0.137
    let delta =
      bank * rock +
      ripple * detail +
      (0.083 * n + 0.075 * folds) * Math.min(rock, 440) +
      0.108 * h * Math.min(rock, 68) +
      0.048 * noise(x * 0.014, z * 0.014) * Math.min(23, rock)
    // Low wooded islands break the waterline well in front of the
    // mountain range. Use the same triangles for the trees and the shore.
    if (d >= 335 && d <= 820 && civil !== 7 && civil !== 4) {
      const reach = Math.abs(d - 573 - 52 * n) / 214
      const core = 1 - smooth(reach)
      const spine = noise(0.0027 * x + 0.31 * n, 0.0028 * z + 0.12)
      const shore = core * (30 + 31 * spine + 11 * h + 9 * folds) + 1.4 * ripple - 19
      return { x, y: waterLevel(c) + shore, z }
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
    if (civil === 7) {
      // Isolated, flat-topped outcrops with a steep cap above eroded slopes.
      const mass = noise(x * 0.0055, z * 0.0047) + noise(x * 0.019, z * 0.014) * 0.079
      const mesa =
        (smooth((mass - 0.18) / 0.45) * 14 + smooth((mass - 0.48) / 0.103) * 43) * smooth((t - 52) / 112)
      delta = 0.19 * delta + mesa + n * rock * 0.021
    }
    delta *= c.peaks * mix(civil === 3 ? 0.5 : 1, next === 3 ? 0.5 : 1, transition)
    // The turnout opens onto a gently graded meadow. Ease it back into
    // the original hills before reaching the first wooded section.
    const meadow = (1 - smooth((Math.abs(p.s) - 55) / 75)) * (1 - smooth((rock - 30) / 120))
    delta *= 1 - 0.56 * meadow
    if (shore) delta = mix(delta, Math.min(delta, -0.42 * rock), shore)
    const cover = (1 - smooth((gallery - 64) / 8)) * smooth((t - 1.5) / 4) * (1 - smooth((t - 10) / 60))
    // A sheltered inlet on the lake side, and forested spurs on the
    // other bank. Blend out road camber and engineered bridge cuts.
    const lake = sign > 0 && civil !== 7
    const flank = smooth((rock - 55) / 220)
    if (lake) delta = mix(delta, -56 + Math.min(0, delta) * 0.25, smooth((rock - 88 - 46 * n) / 189))
    const y =
      p.y * (1 - flank) +
      p.bank * sat * detail -
      0.092 +
      smooth((t - 0.6) / 8) * (delta + 0.34) +
      noise(x * 0.28, z * 0.35) * 0.11 * detail * smooth((t - 0.45) / 2) -
      valley * 45 * (1 - smooth((t - 32) / 66))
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
    normalReach,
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
    116,
    ...(c.biome === 7 ? [119, 125] : []),
    132,
    ...(c.biome === 7 ? [141, 150, 158] : []),
    166,
    ...(c.biome === 7 ? [177, 187, 197] : []),
    206,
    ...(c.biome === 7 ? [221, 237, 246] : []),
    ...(c.biome === 7 ? [] : [224, 242]),
    260,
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
        353, 391, 410, 450, 470, 490, 510, 530, 570, 590, 610, 630, 650, 670, 690, 710, 730, 772, 796,
        820,
      ],
    )
  // Insert the extra columns only on the lake side.
  cols.sort((a, b) => a - b)
  const step = c.quality === 0 ? 4 : 2

  return { ground, noise, cols, step }
}

export function waterLevel(c: Settings) {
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
