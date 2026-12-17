import { createNoise2D } from 'simplex-noise'
import { random } from './config'

/** Stable ride selector IDs; positive X is east, negative Three Z is north. */
export type OffroadRegion = 0 | 1 | 2 | 3
export type OffroadSurface = 'grass' | 'lava' | 'gravel' | 'clay' | 'hardpack'
export interface OffroadOptions {
  seed: number
  region: OffroadRegion
  /** An optional physical surface cue, never a movement constraint. */
  trail?: boolean
}
export interface OffroadSample {
  height: number
  slopeX: number
  slopeZ: number
  /** Soft edge coverage of the optional two-track. */
  trail: number
  grip: number
  surface: OffroadSurface
}
export const OFFROAD_TILE = 96
export const OFFROAD_STEP = 3
export const OFFROAD_RADIUS = 3
export const OFFROAD_MAX_TILES = (2 * OFFROAD_RADIUS + 1) ** 2

export const offroadRegions = [
  { id: 0, key: 'caucasus-steppe', name: 'Caucasus Steppe', subtitle: 'Grass ridges • stony folds', surface: 'grass' },
  { id: 1, key: 'icelandic-highlands', name: 'Icelandic Highlands', subtitle: 'Lava gravel • mossy slopes', surface: 'lava' },
  { id: 2, key: 'patagonian-steppe', name: 'Patagonian Steppe', subtitle: 'Dry pampas • tableland', surface: 'gravel' },
  { id: 3, key: 'chachuna-valley', name: 'Chachuna Valley', subtitle: 'Clay wash • eroded ridges', surface: 'clay' },
] as const

export const trailFrequency = [0.0032, 0.0081, 0.016] as const
const regionShape = [
  { width: 2.03, amplitude: [79, 19, 4.8], grip: 0.75, compact: 0.87, rough: 1, foliage: 104, stones: 17 },
  { width: 1.92, amplitude: [86, 21, 5], grip: 0.64, compact: 0.81, rough: 1.42, foliage: 31, stones: 34 },
  { width: 1.82, amplitude: [106, 14, 3.3], grip: 0.7, compact: 0.86, rough: 0.88, foliage: 83, stones: 11 },
  { width: 1.87, amplitude: [74, 17, 5.9], grip: 0.69, compact: 0.83, rough: 1.2, foliage: 54, stones: 20 },
] as const
export const cap = (t: number) => Math.min(1, Math.max(0, t))
export function ramp(a: number, b: number, value: number) {
  const u = cap((value - a) / (b - a))
  return u * u * (3 - 2 * u)
}
export const blend = (a: number, b: number, t: number) => a + (b - a) * t

export class OffroadTerrain {
  readonly seed: number
  readonly region: OffroadRegion
  readonly trail: boolean
  readonly form: (typeof regionShape)[number]
  readonly phase: readonly [number, number, number]
  readonly trailAnchor: number
  readonly noise: (x: number, z: number) => number
  readonly levelAtSpawn: number
  private readonly valleyRows = new Map<number, { x: number; slope: number; y: number }>()
  constructor({ seed, region, trail = true }: OffroadOptions) {
    this.seed = seed >>> 0
    this.region = region === 1 || region === 2 || region === 3 ? region : 0
    this.trail = trail
    this.form = regionShape[this.region]
    const rnd = random(this.seed ^ Math.imul(this.region + 1, 0x5c49a1e5))
    this.noise = createNoise2D(rnd)
    this.phase = [rnd() * 2 * Math.PI, rnd() * 2 * Math.PI, rnd() * 2 * Math.PI]
    this.trailAnchor = this.trailSum(0)
    this.levelAtSpawn = this.land(0, 0)
  }
  private trailSum(z: number) {
    const p = this.phase, a = this.form.amplitude, f = trailFrequency
    return a[0] * Math.sin(z * f[0] + p[0]) + a[1] * Math.sin(z * f[1] + p[1]) + a[2] * Math.sin(z * f[2] + p[2])
  }
  trailX(z: number) {
    return this.trailSum(z) - this.trailAnchor
  }
  trailSlope(z: number) {
    const p = this.phase, a = this.form.amplitude, f = trailFrequency
    return a[0] * f[0] * Math.cos(z * f[0] + p[0]) + a[1] * f[1] * Math.cos(z * f[1] + p[1]) + a[2] * f[2] * Math.cos(z * f[2] + p[2])
  }
  trailDistance(x: number, z: number) {
    const slope = this.trailSlope(z)
    return Math.abs(x - this.trailX(z)) / Math.sqrt(1 + slope * slope)
  }
  trailCover(x: number, z: number) {
    return this.trail ? 1 - ramp(this.form.width * 0.66, this.form.width * 1.23, this.trailDistance(x, z)) : 0
  }

  /** Region-scale shapes without micro detail. All four remain continuous and rideable in any direction. */
  private land(x: number, z: number) {
    const n = this.noise
    const shift = n(x * 0.00081 + 12, z * 0.00072 - 8)
    const swell = n(x * 0.00164 + shift * 0.21, z * 0.00142 + 4)
    const hills = n(x * 0.0044, z * 0.0038 + swell * 0.28)
    if (this.region === 0) {
      // Flowing turf and taller, round-backed foothill chains.
      const upland = ramp(0.21, 0.8, n(x * 0.00078 - 4, z * 0.0012 + 5))
      return 30 * swell + 13 * hills + upland * (51 + 55 * (0.65 + 0.35 * hills)) + 4.5 * n(x * 0.012, z * 0.011)
    }
    if (this.region === 1) {
      // Broad lava beds between fractured tuff/rhyolite ridges.
      const rim = 1 - Math.abs(n(x * 0.00215 - shift * 0.7, z * 0.00176 + 54))
      const uplift = ramp(0.57, 0.98, rim) * ramp(-0.15, 0.57, swell)
      return 17 * swell + 10 * hills + uplift * (80 + 44 * hills) + 4.2 * n(x * 0.016 + 12, z * 0.014)
    }
    if (this.region === 2) {
      // Wide low pampas with coherent benches, gentle inter-terrace slopes and distant mesas.
      const table = ramp(-0.08, 0.4, n(x * 0.00127 + shift * 0.19, z * 0.00103 - 21))
      const shoulder = ramp(-0.43, -0.15, swell)
      return 10 * swell + (58 + 9 * hills) * table + shoulder * 8.4 * hills + 2.6 * n(x * 0.010, z * 0.009)
    }
    // A wide clay valley with branch cuts, ribs and dry terraced shoulders.
    const gully = Math.abs(n(x * 0.0023 + shift * 0.65, z * 0.00275 - 4))
    const bank = ramp(0.1, 0.66, gully)
    const ribs = n(x * 0.013 + 0.6 * hills, z * 0.0073)
    return 18 * swell - 12 * (1 - ramp(0.02, 0.28, gully)) + bank * (34 + 23 * hills + 8 * ribs) + 5 * hills
  }
  private valleyRow(z: number) {
    const old = this.valleyRows.get(z)
    if (old) return old
    const p = this.phase
    const val = {
      x: this.trailX(z),
      slope: this.trailSlope(z),
      // A gentle drainage floor, independent of the optional track paint.
      y: this.levelAtSpawn + 22 * (Math.sin(p[0] + z * 0.0034) - Math.sin(p[0]))
        + 9 * (Math.sin(p[1] + z * 0.0093) - Math.sin(p[1]))
        + 0.76 * (Math.sin(p[2] + z * 0.029) - Math.sin(p[2])),
    }
    if (this.valleyRows.size >= 256) this.valleyRows.delete(this.valleyRows.keys().next().value!)
    this.valleyRows.set(z, val)
    return val
  }
  /** f32 is deliberate: collision and GPU vertices use the same quantized height. */
  vertexHeight(x: number, z: number) {
    const n = this.noise
    const departure = ramp(10, 84, Math.hypot(x, z))
    const native = blend(this.levelAtSpawn, this.land(x, z), departure)
    let base = native, rut = 0
    if (Math.abs(x) < 443) {
      const v = this.valleyRow(z)
      const distance = Math.abs(x - v.x) / Math.sqrt(1 + v.slope * v.slope)
      // Broader blends below tall ridges form valley shoulders rather than
      // narrow incisions. The tyre-sized centre retains a traversable grade.
      const width = 35 + Math.min(116, Math.abs(native - v.y) * 1.38)
      base = blend(v.y, native, ramp(5.4, width, distance))
      if (this.trail) rut = 1 - ramp(this.form.width * 0.66, this.form.width * 1.23, distance)
    }
    const fine = (n(x * 0.039 + 4.5, z * 0.047) * 0.34 + n(x * 0.094, z * 0.093 - 11) * 0.075)
    return Math.fround(base + fine * this.form.rough * (1 - 0.78 * rut) - rut * 0.026)
  }
  private plane(x: number, z: number) {
    const a = Math.floor(x / OFFROAD_STEP) * OFFROAD_STEP
    const b = Math.floor(z / OFFROAD_STEP) * OFFROAD_STEP
    const u = (x - a) / OFFROAD_STEP
    const v = (z - b) / OFFROAD_STEP
    const left = this.vertexHeight(a, b + OFFROAD_STEP)
    const right = this.vertexHeight(a + OFFROAD_STEP, b)
    if (u + v <= 1) {
      const start = this.vertexHeight(a, b)
      const dx = right - start, dz = left - start
      return { height: start + u * dx + v * dz, slopeX: dx / OFFROAD_STEP, slopeZ: dz / OFFROAD_STEP }
    }
    const end = this.vertexHeight(a + OFFROAD_STEP, b + OFFROAD_STEP)
    const dx = end - left, dz = end - right
    return { height: end + (u - 1) * dx + (v - 1) * dz, slopeX: dx / OFFROAD_STEP, slopeZ: dz / OFFROAD_STEP }
  }
  height(x: number, z: number) {
    return this.plane(x, z).height
  }
  trailHeading(_x: number, z: number) {
    return Math.atan2(-this.trailSlope(z), 1)
  }
  groundGrip(x: number, z: number, trail = this.trailCover(x, z)) {
    const patch = 0.04 * this.noise(x * 0.033 + 12, z * 0.03 - 19)
    return blend(this.form.grip + patch, this.form.compact + patch * 0.37, trail)
  }
  loose(x: number, z: number) {
    // 0 = compact, 1 = loose; available independently of the details object.
    return cap((0.91 - this.groundGrip(x, z)) / 0.34)
  }
  sample(x: number, z: number): OffroadSample {
    const trail = this.trailCover(x, z)
    return { ...this.plane(x, z), trail, grip: this.groundGrip(x, z, trail), surface: trail > 0.55 ? 'hardpack' : offroadRegions[this.region].surface }
  }
}

/** A tiny bounded profile cache makes helper sampling usable in CPU ride tests too. */
const profiles = new Map<string, OffroadTerrain>()
export function createFreeTerrain(options: OffroadOptions) {
  const key = (options.seed >>> 0) + ':' + options.region + ':' + +(options.trail !== false)
  const available = profiles.get(key)
  if (available) return available
  const source = new OffroadTerrain(options)
  if (profiles.size >= 8) profiles.delete(profiles.keys().next().value!)
  profiles.set(key, source)
  return source
}
export function sampleOffroadTerrain(seed: number, region: OffroadRegion, x: number, z: number, trail = true) {
  return createFreeTerrain({ seed, region, trail }).sample(x, z)
}
export function offroadTrailX(seed: number, region: OffroadRegion, z: number) {
  return createFreeTerrain({ seed, region }).trailX(z)
}
