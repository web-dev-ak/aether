import sections from './spiti-sections.json'
import { mix, smooth } from './config'

// Sampling at texel centres matches the reflected 512-row GPU texture.
// Keep the integer seed and station separate to retain precision far from spawn.
export const spitiPhase = (seed: number) => (seed >>> 0) % 1024

export function spitiSection(seed: number, station: number) {
  const u = spitiPhase(seed) + station / 16
  const row = Math.max(0, Math.min(511, 511.5 - Math.abs((Math.abs(u + 0.5) % 1024) - 512)))
  const i = Math.floor(row),
    a = sections[i],
    b = sections[Math.min(511, i + 1)]
  const read = (k: number) => mix(a[k], b[k], row - i)
  const bank = (distance: number, right: boolean) => {
    const t = Math.max(0, Math.min(16, distance / 27))
    const k = Math.min(15, Math.floor(t)),
      base = right ? 16 : 0
    return mix(k === 0 ? 0 : read(base + k), read(base + k + 1), t - k)
  }
  // The watercourse should not zigzag whenever the survey changes by
  // a single pixel. Average the width and cut over roughly 100 metres.
  const filtered = (k: number) => {
    let sum = 0
    for (let r = -3; r <= 3; r++) {
      const j = Math.max(0, Math.min(511, i + r))
      const next = Math.max(0, Math.min(511, i + r + 1))
      sum += mix(sections[j][k], sections[next][k], row - i) * (4 - Math.abs(r))
    }
    return sum / 16
  }
  const width = smooth((filtered(0) - 6) / 21)
  const spur = smooth((filtered(7) - 28) / 186)
  return { width, spur, bank }
}

// The road runs on a shelf above the river. Preserve the arid valley's
// asymmetric slopes and incise a second channel through the wider bars.
export function spitiHeight(
  section: ReturnType<typeof spitiSection>,
  edge: number,
  right: boolean,
  height: number,
  water: number,
  peaks: number,
  fold: number,
  grain: number,
  fracture: number,
  drift: number,
  braid: number,
) {
  const { width, spur, bank } = section
  const grit = grain * 1.32 + fracture * 0.78
  if (!right) {
    const toe = 7 + 12 * (1 - spur) + fold * 8
    const ramp = smooth((edge - toe + grit * 2.7) / (12 + 13 * (1 - spur)))
    const cut = (5 + 29 * spur + 5 * fold) * ramp
    const rise = bank(edge + 74, false) * 0.22
    const wash = fold * 19 + grit * 4.7
    const hill = cut + grit * 1.3 + smooth((edge - 16) / 94) * (rise + wash)
    return mix(height + peaks * hill, water - 40, smooth((edge - 335) / 410))
  }
  const centre = 104 + width * 62 + drift * 38
  const half = 9 + width * 10
  const lip = 5 + width * 15 + 9 * fold
  const terrace = smooth((edge - lip + grit * 2.3) / (17 + width * 14))
  const low = smooth((edge - lip - 23 - width * 12 + grit * 3) / (19 + width * 14))
  const bed = water + 2.55 + grain * 2.2 + fold * 1.6
  const shelf = mix(height + grit * 1.6, bed, 0.62 * terrace + 0.38 * low)
  const channel = 1 - smooth((Math.abs(edge - centre) - half * 0.42) / (half * 0.95))
  const fork = centre + (width * 0.75 + 0.25) * (54 + 49 * braid)
  const second = smooth(width / 0.55) * (1 - smooth((Math.abs(edge - fork) - 6) / (11 + width * 9)))
  const bar = mix(shelf, water - 5, Math.max(channel, second))
  const base = centre + half + 51 + width * 68
  const foot = smooth((edge - base + grit * 3.2) / 68)
  const far = bank(Math.max(0, edge - centre), true) * 0.24
  const hillside = foot * (11 + peaks * (far + fold * 21 + grit * 4))
  return mix(bar + hillside, water - 40, smooth((edge - 495) / 410))
}
