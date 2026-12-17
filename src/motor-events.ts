import { Engine, idleInput, type EngineInput } from './engine'

// The ride clock may stop or rewind. shiftAt is the corresponding AudioContext
// time in seconds, captured once at the accepted shift, not at every redraw.
export interface MotorSample extends EngineInput {
  shiftSequence: number
  shiftTime: number
  shiftAt: number
  discardThrough: number
}

// The physical gearbox locks out further shifts for 160 ms. Four slots cover
// every valid event in the half-second recovery window, including both ends.
export const shiftCapacity = 4

export class MotorEvents {
  private readonly engine: Engine
  private readonly control = { ...idleInput, shiftSequence: 0 }
  private readonly shifts = Array.from({ length: shiftCapacity }, () => ({
    sequence: 0,
    clock: 0,
    frame: 0,
  }))
  private first = 0
  private count = 0
  private received = 0
  private discarded = 0
  private previousClock = 0
  private previousStamp = 0
  private previousFrame = -Infinity

  constructor(private readonly rate: number) {
    this.engine = new Engine(rate)
  }

  post(sample: MotorSample) {
    if (sample.shiftSequence < this.received) return
    const control = this.control
    control.voice = sample.voice
    control.rpm = sample.rpm
    control.revs = sample.revs
    control.load = sample.load
    control.brake = sample.brake
    control.shift = sample.shift

    if (sample.discardThrough > this.discarded) {
      // A suspended device, menu or different bike must not replay the old ride.
      this.discarded = sample.discardThrough
      this.received = Math.max(this.received, this.discarded)
      this.count = 0
      this.previousFrame = -Infinity
    }
    if (sample.shiftSequence === this.received) return
    this.received = sample.shiftSequence
    if (this.count === shiftCapacity) this.dropFirst()
    const event = this.shifts[(this.first + this.count++) % shiftCapacity]
    event.sequence = sample.shiftSequence
    event.clock = sample.shiftTime
    event.frame = Math.round(sample.shiftAt * this.rate)
  }

  private dropFirst() {
    this.first = (this.first + 1) % shiftCapacity
    this.count--
  }

  // Render directly into the host's buffers, including events inside a long
  // fallback block. No slices, views, packets or oscillator restarts here.
  render(frame: number, exhaust: Float32Array, block: Float32Array) {
    let start = 0
    while (this.count) {
      const event = this.shifts[this.first]
      if (frame - event.frame > 0.5 * this.rate) {
        this.dropFirst()
        continue
      }
      // A late batch can have identical audio timestamps. Keep the simulation
      // spacing for consecutive shifts, but don't replay long silences.
      let gap = Math.max(1, Math.round(Math.min(0.2, event.clock - this.previousClock) * this.rate))
      // Resume live timing after a stall instead of carrying one late frame
      // through every subsequent shift. Leave the 67 ms cut room to release.
      if (event.frame > this.previousStamp && this.previousFrame > this.previousStamp) {
        const lag = this.previousFrame - this.previousStamp
        gap -= Math.min(lag, Math.max(0, gap - Math.round(0.09 * this.rate)))
      }
      const due = Math.max(frame, event.frame, this.previousFrame + gap)
      if (due >= frame + exhaust.length) break
      const offset = due - frame
      if (offset > start) this.engine.process(this.control, exhaust, block, start, offset)
      this.control.shiftSequence = event.sequence
      this.previousFrame = due
      this.previousStamp = event.frame
      this.previousClock = event.clock
      start = offset
      this.dropFirst()
    }
    this.engine.process(this.control, exhaust, block, start)
  }
}
