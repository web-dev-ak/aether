import sections from './coast-sections.json'
import { mix, smooth } from './config'

// Same half-texel centres and mirrored ends as the 512-row Big Sur texture.
// A pair of mirrored traversals covers 16,384 m, an exact origin period.
export const coastPhase = (seed: number) => (seed >>> 0) % 1024
export function coastProfile(seed: number, station: number) {
  const u = coastPhase(seed) + station / 16
  const row = Math.max(0, Math.min(511, 511.5 - Math.abs((Math.abs(u + 0.5) % 1024) - 512)))
  const i = Math.floor(row),
    a = sections[i],
    b = sections[Math.min(511, i + 1)]
  const read = (k: number) => mix(a[k], b[k], row - i)
  const point = smooth((read(0) + 3.7) / 10)
  const steep = smooth((read(3) - 68) / 154)
  const inland = (d: number) => {
    const t = Math.min(15, Math.max(1, d / 19 + 1)),
      k = Math.min(14, Math.floor(t))
    return mix(read(k), read(k + 1), t - k)
  }
  return { point, steep, inland }
}

export function coastHeight(
  profile: ReturnType<typeof coastProfile>,
  edge: number,
  sea: boolean,
  height: number,
  water: number,
  peaks: number,
  fold: number,
  grain: number,
  fracture: number,
) {
  const { point, steep, inland } = profile
  const rock = 1.1 * grain + 0.64 * fracture
  if (sea) {
    // A narrow lip above steep coves gives way to broad spurs. Keep
    // submerged terrain below the water even at minimum mountain scale.
    const lip = 4 + point * (18 + 9 * fold)
    const span = 15 + point * 79 + (1 - steep) * 17
    const t = (edge - lip + rock * 2.4 + fold * 3) / span
    const face = smooth(t)
    const toe = smooth((edge - lip) / span)
    const fall = 0.79 * face + 0.21 * toe
    const ledge = -Math.min(6, edge * 0.28) + point * fold * 3
    return (
      mix(height + rock * 0.81 + ledge, water - 12, fall) +
      6 * grain * smooth(t * 4) * (1 - smooth(t - 0.7))
    )
  }
  // The road cuts through harder spurs, with sheltered low saddles
  // where a drainage reaches the sea. Fade below the offshore range grid.
  const bench = 7 + (1 - steep) * 10 + 6 * fold
  const cut = smooth((edge - bench + rock * 3) / (10 + 11 * (1 - steep)))
  const rise = Math.max(0, inland(edge) - inland(0) * 0.66)
  const ridge = (0.192 * rise + 27 * fold + rock * 3.2) * smooth((edge - 11) / 72)
  const ramp = cut * (6 + steep * 15 + point * 6) + 1.9 * rock + ridge
  return mix(height + ramp * peaks, water - 30, smooth((edge - 310) / 475))
}
