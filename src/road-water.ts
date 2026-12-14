import { clamp, mix, random, tunnelCover } from './config'
import type { Sample } from './road'

// Common period of 256 m chunks, 192 m depressions and 2240 m galleries.
export const roadPeriod = 53760
export const cells = 128
const rng = random(16701)
export const depressions = Uint8Array.from({ length: cells * cells }, () => rng() * 256)

function cell(x: number, y: number) {
  return depressions[(y & (cells - 1)) * cells + (x & (cells - 1))] / 255
}

// Same texel centres and wrapping as the bilinear RedFormat texture.
// Use the unfiltered-by-distance level for wheel contact at every quality.
export function depressionAt(s: number, d: number) {
  const u = (d * cells) / 153 - 0.5,
    v = (s * cells) / 192 - 0.5
  const x = Math.floor(u),
    y = Math.floor(v)
  return mix(
    mix(cell(x, y), cell(x + 1, y), u - x),
    mix(cell(x, y + 1), cell(x + 1, y + 1), u - x),
    v - y,
  )
}

export function basinAt(p: Sample, d: number) {
  return clamp(0.87 - Math.hypot(p.grade, p.bank) * 8 - p.bank * d * 1.55)
}

// Gradients and local dips change how long the surface holds water.
// Fine scratches only affect shading, never the contact forces.
export function waterAt(p: Sample, s: number, d: number, width: number, wet: number, paved: number) {
  const exposed = wet * (1 - tunnelCover(s, d, width))
  if (!paved || !exposed) return exposed
  const factor = 1 + paved * ((depressionAt(s, d) - 0.5) * 0.46 + (basinAt(p, d) - 0.5) * 0.32)
  return clamp(exposed * factor)
}
