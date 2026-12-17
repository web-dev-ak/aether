import { clamp } from './config'

// Exact first-order response to a target moving between two samples. Holding
// the newest sample for the whole frame changes the apparent camera lag when
// successive frames take different amounts of time (e.g. 60 FPS on 144 Hz).
export class CameraResponse {
  private input = 0
  private filtered = 0
  sample(target: number, rate: number, dt: number, reset: boolean, angle = false) {
    if (reset) {
      this.input = this.filtered = target
      return target
    }
    let delta = target - this.input
    if (angle) delta = Math.atan2(Math.sin(delta), Math.cos(delta))
    const span = rate * dt
    if (span > 0) {
      const weight = -Math.expm1(-span)
      this.filtered += (this.input - this.filtered) * weight + delta * (1 - weight / span)
    }
    this.input += delta
    return this.filtered
  }
}

// Follow only the change in suspension compression. A steady load (such as a
// long climb) stops moving the view; the suspension can keep its own position.
export class SuspensionCamera {
  private rest = new CameraResponse()
  private clock = Number.NaN
  private displacement = 0

  sample(compression: number, clock: number, reset: boolean, frozen: boolean) {
    const dt = clock - this.clock
    if (reset || !Number.isFinite(dt) || (!frozen && (dt < 0 || dt > 0.15))) {
      this.clock = clock
      this.rest.sample(compression, 13, 0, true)
      return (this.displacement = 0)
    }
    if (frozen || dt === 0) return this.displacement
    this.clock = clock
    const baseline = this.rest.sample(compression, 13, dt, false)
    return (this.displacement = clamp((baseline - compression) * 0.22, -0.008, 0.008))
  }
}
