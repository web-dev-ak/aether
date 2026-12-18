import { clamp, mix } from './config'
import { blank, Ride, step, type State } from './physics'

const fields = [
  's',
  'lift',
  'airGrade',
  'stoneF',
  'stoneR',
  'd',
  'v',
  'backSpeed',
  'lean',
  'bar',
  'fork',
  'shock',
  'forkRate',
  'shockRate',
  'gas',
  'brake',
  'burnout',
  'drift',
  'frontBrake',
  'rearBrake',
  'acc',
  'clock',
  'rpm',
  'slipF',
  'slipR',
  'waterF',
  'waterR',
  'looseF',
  'looseR',
  'wheelF',
  'wheelR',
  'loadF',
  'loadR',
  'rollRate',
  'yawRate',
  'side',
] as const
const tau = Math.PI * 2

// A missed draw can put the next deadline in the past. At 144 Hz the next
// callback is only 6.94 ms away. Avoid an immediate catch-up draw at a 60 fps
// cap without rejecting the two-slot cadence of a 120 Hz panel. Keep the
// existing tolerance for a callback arriving just before its deadline.
export function frameDue(now: number, previous: number, due: number, period: number) {
  return !previous || (now - previous >= period * 0.48 && now >= due - Math.min(2, period * 0.1))
}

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
    if (!this.valid || Math.abs(p.s - current.s) > 2 || (ride.freeRoam && Math.abs(p.d - current.d) > 2) || current.clock < p.clock) return ride
    const out: State = this.visual.state,
      t = clamp(remainder / step)
    this.visual.road = ride.road
    this.visual.freeTerrain = ride.freeTerrain
    this.visual.shiftDelay = ride.shiftDelay
    Object.assign(out, current)
    for (const f of fields) out[f] = mix(p[f], current[f], t)
    const yaw = current.heading - p.heading
    out.heading = p.heading + Math.atan2(Math.sin(yaw), Math.cos(yaw)) * t
    // A reverse step is small and signed. Keep the forward wrap for burnouts.
    for (const key of ['angle', 'frontAngle'] as const) {
      const delta = current[key] - p[key]
      const arc = current.backSpeed || p.backSpeed
        ? Math.atan2(Math.sin(delta), Math.cos(delta))
        : (delta + tau) % tau
      out[key] = p[key] + arc * t
    }
    return this.visual
  }
}
