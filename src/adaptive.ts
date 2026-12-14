import { clamp } from './config'

// Learn the callback rate before limiting draws. Missed slots during a
// difficult ride must never lower the target and hide a real slowdown.
export class DisplayRate {
  hz = 0
  private previous = NaN
  private gaps = new Float64Array(32)
  private n = 0
  observe(now: number) {
    if (this.hz >= 120) return
    const gap = now - this.previous
    this.previous = now
    if (!(gap >= 2 && gap <= 50)) return
    this.gaps[this.n++] = gap
    if (this.n < this.gaps.length) return
    // A few early callbacks or a skipped frame shouldn't define the display.
    this.gaps.sort()
    this.hz = Math.max(this.hz, Math.round(1000 / this.gaps[5]))
    this.n = 0
  }
  reset() {
    this.hz = this.n = 0
    this.previous = NaN
  }
}

export function renderRatio(
  width: number,
  height: number,
  dpr: number,
  base: number,
  dynamic: boolean,
  scale: number,
) {
  const requested = Math.min(2, dpr) * base
  if (!dynamic) return requested
  return Math.min(requested, Math.sqrt(2097152 / Math.max(1, width * height))) * scale
}

type Reason = 'sustained load' | 'heavy load' | 'minimum' | 'recovery' | 'cooldown' | 'steady'
export interface ScaleSample {
  at: number
  limit: number
  target: number
  minimum: number
  fps: number
  trimmedFps: number
  previous: number
  scale: number
  reason: Reason
  recoveryMs: number
}

// All durations are in milliseconds of active rides. Track a bounded history
// of decisions, never a queue of individual frames or GPU readbacks.
export class ResolutionController {
  scale = 1
  history: ScaleSample[] = []
  lastChange?: ScaleSample
  private previous = NaN
  private duration = 0
  private count = 0
  private worst = 0
  private bad = 0
  private healthy = 0
  private recovery = 5000
  private sinceRise = Infinity
  private clearWindow() {
    this.duration = this.count = this.worst = 0
  }
  pause() {
    this.clearWindow()
    this.previous = NaN
    this.healthy = this.bad = 0
  }
  reset() {
    this.pause()
    this.scale = 1
    this.sinceRise = Infinity
    this.recovery = 5000
    this.history.length = 0
    this.lastChange = undefined
  }
  sample(now: number, limit: number, minPercent: number, displayHz: number) {
    const interval = now - this.previous
    this.previous = now
    if (!(interval > 0)) return
    this.duration += interval
    this.count++
    this.worst = Math.max(this.worst, interval)
    if (this.duration < 500 || this.count < 4) return
    const target = Math.min(limit, displayHz || limit)
    const minimum = Number.isFinite(minPercent) ? clamp(minPercent, 50, 100) / 100 : 0.75
    // Discard one isolated stall per window for the quality decision only.
    // The FPS meter, saved interval statistics and physics clock use real time.
    const trimmedFps = (1000 * (this.count - 1)) / (this.duration - this.worst)
    const ratio = trimmedFps / target
    if (this.duration < 1000 && ratio >= 0.65) return
    const previous = this.scale
    this.bad = ratio < 0.94 ? this.bad + 1 : 0
    this.healthy = ratio >= 0.98 ? this.healthy + this.duration : 0
    this.sinceRise += this.duration
    let reason: Reason = 'steady'
    if (ratio < 0.82 || this.bad >= 2) {
      // Quantize to 5% steps. Crossing into the reduced effects tier needs
      // a substantial deficit or another failed window at 80%.
      const reserve = ratio >= 0.72 && previous > 0.8 ? 0.8 : minimum
      const desired = Math.floor(previous * Math.sqrt(ratio) * 0.98 * 20) / 20
      this.scale = Math.max(minimum, reserve, desired)
      reason = this.scale === previous ? 'minimum' : ratio < 0.82 ? 'heavy load' : 'sustained load'
      if (this.scale < previous && this.sinceRise < 4000) {
        // If an attempted increase immediately failed, wait longer to retry.
        this.recovery = Math.min(30000, this.recovery * 2)
      }
      this.sinceRise = Infinity
      this.bad = 0
    } else if (previous < 1 && this.healthy > 0) {
      reason = 'cooldown'
      if (this.healthy >= this.recovery) {
        this.scale = Math.min(1, Math.round(previous * 100 + 5) / 100)
        reason = 'recovery'
        this.healthy = this.sinceRise = 0
      }
    }
    if (this.sinceRise >= 4000 && this.sinceRise < Infinity) this.recovery = 5000
    const sample: ScaleSample = {
      at: now,
      limit,
      target,
      minimum,
      fps: (1000 * this.count) / this.duration,
      trimmedFps,
      previous,
      scale: this.scale,
      reason,
      recoveryMs: this.recovery,
    }
    if (this.history.length === 32) this.history.shift()
    this.history.push(sample)
    if (this.scale !== previous) this.lastChange = sample
    this.clearWindow()
    return sample
  }
}
