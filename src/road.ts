import { FJORD, clamp, random, type Settings } from './config'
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
    let x = 0
    for (const w of this.waves) x += Math.cos(s * w[0] + w[2]) * (w[1] * this.c.bends)
    return x
  }
  at(s: number) {
    let x = 0,
      dx = 0,
      ddx = 0
    for (let j = 0; j < 4; j++) {
      const w = this.waves[j],
        p = s * w[0] + w[2],
        a = w[1] * this.c.bends,
        t = Math.cos(p) * a
      x += t
      dx -= Math.sin(p) * a * w[0]
      ddx -= t * w[0] * w[0]
    }
    const k = Math.sqrt(1 + dx * dx),
      curv = ddx / (k * k * k),
      a = s / 274 + this.waves[1][2],
      b = s / 85 + this.waves[0][2],
      h = this.c.hills * (this.c.biome === FJORD ? 0.48 : 1)
    const y = (15 * Math.sin(a) + 3.6 * Math.cos(b)) * h
    const grade = (((15 / 274) * Math.cos(a) - (3.6 / 85) * Math.sin(b)) * h) / k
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
