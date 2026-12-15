import { clamp, deckOffset, mix, region, smooth, type Settings } from './config'
import { CHUNK, Road } from './road'

// Decide once at the span centre, including when Journey crosses a region
// boundary or a deck straddles two streamed chunks.
export function isViaduct(s: number, c: Settings) {
  const b = region(s - deckOffset(s), c)
  return b === 4 || b === 1
}

// The middle of the gorge meets water at -32 m. Use the same vertical
// scale when seating the arch, even at the extremes of the hills slider.
export const gorgeDepth = (height: number) => Math.max(15, height + 38)

export function viaductBank(
  y: number,
  height: number,
  across: number,
  offset: number,
  grain: number,
  fold: number,
  side: number,
) {
  const span = Math.abs(offset)
  const spread = smooth((across - 1) / 34)
  // Let the thalweg meander away from the engineered abutments.
  const fromCentre = Math.abs(offset + spread * (fold * 19 + grain * 5))
  const distance = mix(span, fromCentre, spread)
  const reach = 80 + spread * (fold * 13 + grain * 4)
  const fall = smooth((reach - distance) / (54 + spread * (8 + grain * 6)))
  const toe = smooth((across - 3) / 17)
  const cut = height - 0.105 - gorgeDepth(height) * fall + toe * (1.75 * grain + 2.2 * fold)
  // At the ends, feather the excavated face into the existing hill.
  // Across the outlet, keep the channel open until it meets the water.
  const end = 1 - smooth((span - 68) / (16 + 28 * spread))
  const width = side > 0 ? 1 - smooth((across - 22) / 117) : 1 - smooth((across - 9) / 42)
  const shoulder = smooth((across - 1.1) / 6)
  const bed = mix(cut, Math.min(y, cut), toe)
  const blend = (1 - smooth((span - 68) / 12)) * (1 - shoulder) + end * shoulder
  return mix(y, bed, width * blend)
}

export type ArchTemplate = { pos: Float32Array; normal: Float32Array }

// All deformation happens in the terrain worker. Stations are relative to
// the GLB midpoint, forward is -Z. A 4 m panel and both of its neighbours
// evaluate their shared ends in the same road frame.
export function fitViaduct(source: ArchTemplate, c: Settings, index: number, centre: number) {
  const road = new Road(c)
  const poses = Array.from({ length: 169 }, (_, i) => road.at(centre - 84 + i))
  const pos = new Float32Array(source.pos.length),
    normal = new Float32Array(source.normal.length)
  const sx = (c.width * 0.5 + 0.65) / 4.75
  const local = centre - index * CHUNK
  for (let i = 0; i < pos.length; i += 3) {
    const d = source.pos[i] * sx,
      y = source.pos[i + 1],
      s = -source.pos[i + 2]
    const t = clamp(s + 84, 0, 168),
      j = Math.min(167, Math.floor(t)),
      f = t - j
    const a = poses[j],
      b = poses[j + 1]
    const nx = mix(a.nx, b.nx, f),
      nz = mix(a.nz, b.nz, f)
    const bank = mix(a.bank, b.bank, f)
    const height = mix(a.y, b.y, f)
    const scale = (gorgeDepth(height) * 0.53 - 1.8) / 20.54
    const drop = y >= -1.8 ? y : -1.8 + (y + 1.8) * scale
    pos[i] = mix(a.x, b.x, f) + nx * d
    pos[i + 1] = height + bank * d + drop
    pos[i + 2] = -local - s + nz * d
    // Apply the inverse transpose of the width, bank and road tangent
    // to preserve vertical columns and the orientation of the soffit.
    const ny = source.normal[i + 1] / (y >= -1.8 ? 1 : scale)
    const across = source.normal[i] / sx - ny * bank
    const grade = mix(a.grade, b.grade, f) * (y >= -1.8 ? 1 : 1 + ((y + 1.8) * 0.53) / 20.54)
    const back = (source.normal[i + 2] * nx) / Math.max(0.5, 1 - d * mix(a.curv, b.curv, f)) + ny * grade
    const len = Math.hypot(across, ny, back) || 1
    normal[i] = (nx * across + nz * back) / len
    normal[i + 1] = ny / len
    normal[i + 2] = (nz * across - nx * back) / len
  }
  return { pos, normal }
}
