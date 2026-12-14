import { clamp } from './config'
import type { State } from './physics'

// Four shape weights shared by all fabric sections. The simulator supplies the
// clock so photo mode, replays and repeated renders never advance a second time.
export class RiderCloth {
  pressure = 0
  cos = 0
  sin = 0
  inertia = 0
  private clock = -1
  private bike = -1
  private phase = 0
  private velocity = 0
  private speed = 0

  update(m: State, bike: number, reduced: boolean) {
    const dt = m.clock - this.clock
    const reset = this.clock < 0 || bike !== this.bike || dt < 0 || dt > 0.25
    const speed = Math.min(85, Math.abs(m.v))
    // Dynamic pressure saturates as the shell draws taut.
    const load = (speed * speed) / (speed * speed + 22 * 22)
    const target = clamp(
      0.54 * m.forkRate + 0.85 * m.shockRate - 0.06 * m.acc + 0.09 * m.rollRate,
      -0.85,
      0.85,
    )
    if (reset) {
      this.velocity = 0
      this.inertia = target
      this.pressure = load
      this.phase = (m.clock * (13 + 0.34 * speed)) % (Math.PI * 2)
    } else if (dt > 0) {
      this.pressure += (load - this.pressure) * (1 - Math.exp(-dt * 10))
      // Exact damped oscillator for a constant target during this interval.
      // A shock gives the loose edge a short overshoot before it settles.
      const x = this.inertia - target,
        omega = 24,
        decay = 15
      const b = (this.velocity + decay * x) / omega
      const s = Math.sin(omega * dt),
        c = Math.cos(omega * dt),
        fall = Math.exp(-decay * dt)
      this.inertia = target + fall * (x * c + b * s)
      this.velocity = fall * (this.velocity * c - (decay * b + omega * x) * s)
      this.phase = (this.phase + dt * (13 + 0.17 * (speed + this.speed))) % (Math.PI * 2)
    }
    this.clock = m.clock
    this.bike = bike
    this.speed = speed
    const phase = this.phase + 0.46 * Math.sin(7.7 * m.clock) + 0.23 * Math.sin(3.1 * m.clock)
    const ripple = reduced ? 0 : this.pressure * (0.78 + 0.22 * Math.sin(4.6 * m.clock))
    this.cos = ripple * Math.cos(phase)
    this.sin = ripple * Math.sin(phase)
  }

  apply(weights: number[], reduced: boolean) {
    weights[0] = this.pressure
    weights[1] = this.cos
    weights[2] = this.sin
    weights[3] = reduced ? 0 : clamp(this.inertia, -1, 1)
  }
}
