import { FJORD, JOURNEY, MOOR, PLAINS, clamp, random, scenery, type Settings } from './config'
const bendFactor = [1, 1.12, 1.08, 0.69, 0.91, 0.91, 0.78, 0.53, 1, 0.72, 1, 1, 0.17, 0.98, 0.52]
const hillFactor = [1, 1.22, 0.95, 0.56, 0.73, 1, 0.89, 0.62, 0.96, 1, 1, 0.48, 0.2, 0.87, 0.67]
const varied = (biome: number) => biome === JOURNEY || biome === PLAINS || biome === MOOR
export const CHUNK = 256
// Monotone longitudinal parameter prevents self intersections. Metric converts
// station increments to metres of travel, including on offset lanes.
export class Road {
  waves: number[][]
  constructor(public c: Settings) {
    const rnd = random(c.seed)
    this.waves = [250, 107, 49, 29].map((l, i) => [
      1 / (l * (0.92 + 0.16 * rnd())),
      [105, 43, 13, 3.7][i] * (0.8 + 0.38 * rnd()),
      rnd() * 6.28,
    ])
  }
  // The minimap needs only the lateral coordinate for its 32 samples.
  lateral(s: number) {
    if (varied(this.c.biome)) return this.at(s).x
    let x = 0
    for (const w of this.waves) x += Math.cos(s * w[0] + w[2]) * (w[1] * this.c.bends)
    return x
  }
  at(s: number) {
    const view = varied(this.c.biome) ? scenery(s, this.c) : null
    const delta = view ? bendFactor[view.to] - bendFactor[view.from] : 0
    const amplitude = view ? bendFactor[view.from] + view.t * delta : 1
    let x = 0,
      dx = 0,
      ddx = 0
    for (let j = 0; j < 4; j++) {
      const w = this.waves[j],
        p = s * w[0] + w[2],
        a = w[1] * this.c.bends,
        t = Math.cos(p) * a
      // Keep the valley alignment. Only the two short waves tighten on
      // passes and open out on the plains. Differentiate the envelope too.
      const variable = view && j >= 2
      const f = variable ? amplitude : 1,
        df = variable ? view.dt * delta : 0
      const speed = -Math.sin(p) * a * w[0]
      x += t * f
      dx += speed * f + t * df
      ddx += 2 * speed * df + t * ((variable ? view.ddt * delta : 0) - w[0] * w[0] * f)
    }
    const k = Math.sqrt(1 + dx * dx),
      curv = ddx / (k * k * k),
      a = s / 274 + this.waves[1][2],
      b = s / 85 + this.waves[0][2],
      slope = view ? hillFactor[view.to] - hillFactor[view.from] : 0,
      h =
        this.c.hills *
        (view ? hillFactor[view.from] + view.t * slope : this.c.biome === FJORD ? 0.48 : 1)
    const profile = 15 * Math.sin(a) + 3.6 * Math.cos(b)
    const y = profile * h
    const grade =
      (((15 / 274) * Math.cos(a) - (3.6 / 85) * Math.sin(b)) * h +
        (view ? profile * view.dt * slope * this.c.hills : 0)) /
      k
    return {
      x,
      y,
      s,
      k,
      curv,
      grade,
      yaw: Math.atan(dx),
      nx: 1 / k,
      nz: dx / k,
      bank: clamp(-curv * 5, -0.055, 0.055),
    }
  }
}
export type Sample = ReturnType<Road['at']>
export function point(p: Sample, d: number) {
  return { x: p.x + d * p.nx, y: p.y + d * p.bank, z: -p.s + d * p.nz }
}
export const originAt = (s: number) => Math.floor(s / CHUNK) * CHUNK
