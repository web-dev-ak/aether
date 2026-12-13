import { clamp, mix } from './config'
import { blank, Ride, step, type State } from './physics'

const fields = [
  's',
  'd',
  'v',
  'lean',
  'heading',
  'bar',
  'fork',
  'shock',
  'forkRate',
  'shockRate',
  'gas',
  'brake',
  'frontBrake',
  'rearBrake',
  'acc',
  'clock',
  'rpm',
  'slipR',
] as const
const tau = Math.PI * 2
// Keep a single sub-step of presentation latency. Never write the interpolated
// state back to the controller, the collision solver or a saved ride.
export class Presentation {
  previous = blank()
  visual: Ride
  private valid = false
  constructor(public source: Ride) {
    this.visual = new Ride(source.road)
  }
  reset() {
    this.valid = false
  }
  beforeStep() {
    Object.assign(this.previous, this.source.state)
    this.valid = true
  }
  sample(remainder: number) {
    const ride = this.source,
      current = ride.state,
      p = this.previous
    if (!this.valid || Math.abs(p.s - current.s) > 2 || current.clock < p.clock) return ride
    const out: State = this.visual.state,
      t = clamp(remainder / step)
    this.visual.road = ride.road
    this.visual.shiftDelay = ride.shiftDelay
    Object.assign(out, current)
    for (const f of fields) out[f] = mix(p[f], current[f], t)
    // Wheel speeds are nonnegative. Preserve forward motion through 2π.
    for (const key of ['angle', 'frontAngle'] as const)
      out[key] = p[key] + ((current[key] - p[key] + tau) % tau) * t
    return this.visual
  }
}

// A long frame should trigger a quick, bounded drop. Raise resolution only
// after consecutive windows near the requested rate, avoiding resize thrash.
export function nextScale(scale: number, fps: number, limit: number, good: number) {
  const ratio = fps / limit
  if (ratio < 0.91) return Math.max(0.6, scale * clamp(Math.sqrt(ratio) * 0.98, 0.76, 0.94))
  if (ratio > 0.976 && good >= 5) return Math.min(1, scale + 0.04)
  return scale
}
