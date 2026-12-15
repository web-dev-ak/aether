import sections from './agumbe-sections.json'
import { clamp, mix, smooth } from './config'

// Same mirrored survey rows as the distant terrain, including negative stations.
export const agumbePhase = (seed: number) => ((seed >>> 0) + 154) % 1024

export function agumbeSection(seed: number, s: number) {
  const u = agumbePhase(seed) + s / 16
  const y = clamp(511.5 - Math.abs((Math.abs(u + 0.5) % 1024) - 512), 0, 511)
  const i = Math.floor(y)
  const read = (k: number, shift = 0) =>
    mix(sections[clamp(i + shift, 0, 511)][k], sections[clamp(i + shift + 1, 0, 511)][k], y - i)
  const grade = (read(0) - read(16)) / 480
  const relief = smooth((Math.abs(grade) - 0.04) / 0.78)
  const hollow = (read(8, -5) + read(8, 5)) * 0.5 - read(8)
  const runoff = smooth((hollow + 3) / 34)
  const bank = (edge: number, right: boolean) => {
    const x = clamp(8 + ((right ? 1 : -1) * edge) / 42, 0, 16)
    const k = Math.min(15, Math.floor(x))
    return mix(read(k), read(k + 1), x - k) - read(8)
  }
  return { grade, relief, runoff, bank }
}

export function agumbeHeight(
  section: ReturnType<typeof agumbeSection>,
  edge: number,
  right: boolean,
  fold: number,
  grain: number,
  cleft: number,
) {
  const { grade, relief, runoff, bank } = section
  const uphill = smooth(0.5 + (right ? -grade : grade) * 2.6)
  // Drainage cuts through the road bench. A softer apron below a gully
  // lets shrubs colonise the exposed toe between steep faces.
  const drain = runoff * (0.55 + 0.45 * cleft)
  const toe = 5 + 5 * (1 - relief) + 2.6 * fold + drain * 7
  const cut = smooth((edge - toe + grain * 1.7) / (8 + 10 * (1 - relief)))
  const rise = (5 + 10 * relief + 4 * fold) * (1 - 0.63 * drain) * cut
  const fall = smooth((edge - 5 + 2 * grain) / (25 + 16 * (1 - relief))) * (6 + 9 * relief)
  const apron = mix(-fall, rise, uphill)
  const ditch = smooth((edge - 3) / 3) * (1 - smooth((edge - 6) / 4))
  const channel = 1 - smooth(Math.abs(cleft + fold * 0.4) / 0.35)
  const slope = bank(edge, right) * 0.125 + fold * 14 - channel * (4 + runoff * 11)
  const bench =
    1.8 *
    Math.sin(edge * 0.76 + fold * 3.8 + grain * 1.2) *
    cut *
    uphill *
    (1 - smooth((edge - 20) / 23))
  return (
    apron + bench + slope * smooth((edge - 12) / 98) + grain * 1.6 - ditch * (0.24 + runoff * 0.73)
  )
}
