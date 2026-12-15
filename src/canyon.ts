import sections from './colorado-sections.json'
import { mix, smooth } from './config'

// One profile every four survey texels. Keep each bank separate. Mirror
// at the edges of the measured patch so the whole ride has continuous relief.
export function canyonSection(row: number, across: number, right: boolean) {
  const last = sections.length - 1
  const u = last - Math.abs((Math.abs(row) % (last * 2)) - last)
  const i = Math.floor(u),
    j = Math.min(i + 1, last)
  const d = Math.max(0, Math.min(across, 16))
  const k = Math.min(15, Math.floor(d))
  const n = (right ? 16 : 0) + k
  const a = sections[i],
    b = sections[j]
  return mix(k ? mix(a[n - 1], b[n - 1], u - i) : 0, mix(a[n], b[n], u - i), d - k)
}

// Keep the survey's side valleys and spurs. Squeeze the cross sections
// to the ride scale, then cut hard beds through the resulting slopes.
export function canyonFloor(seed: number, noise: (x: number, y: number) => number) {
  const start = (seed >>> 0) % 510
  return (x: number, z: number, edge: number, right: boolean) => {
    if (edge <= 6) return 0
    const wash = noise(x * 0.002, z * 0.0027)
    const bank = noise(z * 0.0041, right ? 37 : -17)
    const opening = smooth((noise(z * 0.00073, 3.7) - 0.12) / 0.61)
    const toe = 17 + 20 * (1 + bank) + 23 * wash + 46 * opening
    const rill = noise(x * 0.023, z * 0.021) * 2.7 + noise(x * 0.077, z * 0.061) * 0.79
    const reach = (edge - toe + rill) / (19 + 9 * opening)
    const station = start - z / 17 + wash * 8 + noise(x * 0.009, z * 0.006) * 2
    const raw = canyonSection(station, reach, right) * (1 - 0.29 * opening)
    const fan = smooth((edge - 6) / 30)
    const base = raw * 0.056 + fan * (0.6 + 1.53 * wash + 0.46 * rill)
    // Recessive shale forms ramps between resistant ledges. Apply one
    // elevation function to both banks so beds line up across gullies.
    const beds =
      4 * smooth((base - 5) / 3.3) +
      11 * smooth((base - 16) / 2.7) +
      3 * smooth((base - 23) / 2.1) +
      9 * smooth((base - 34) / 2.7) +
      7 * smooth((base - 56) / 4)
    return (0.53 * base + beds + smooth(base / 9) * rill * 0.39) * fan
  }
}
