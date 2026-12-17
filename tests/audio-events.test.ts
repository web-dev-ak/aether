import { expect, it, vi } from 'vitest'
import { Engine, idleInput } from '../src/engine'
import { MotorEvents, shiftCapacity, type MotorSample } from '../src/motor-events'

const nomad = {
  ...idleInput,
  voice: 3,
  rpm: 4300,
  revs: 0.53,
  load: 0.8,
  shiftSequence: 0,
  shiftTime: 0,
  shiftAt: 0,
  discardThrough: 0,
}

function shift(sequence: number, clock: number, time: number): MotorSample {
  return { ...nomad, shiftSequence: sequence, shiftTime: clock, shiftAt: time }
}

function render(motor: MotorEvents, length: number, block: number, from = 0) {
  const x = new Float32Array(length)
  const y = new Float32Array(length)
  for (let i = 0; i < length; i += block)
    motor.render(from + i, x.subarray(i, i + block), y.subarray(i, i + block))
  return [x, y]
}

// Independent reference: put each shift on an explicit audio sample boundary
// using the old full-buffer DSP API. Both output buses must match bit for bit.
function reference(rate: number, length: number, starts: number[]) {
  const engine = new Engine(rate)
  const x = new Float32Array(length)
  const y = new Float32Array(length)
  let from = 0
  let sequence = 0
  for (const to of [...starts, length]) {
    if (to > from)
      engine.process(
        { ...nomad, shiftSequence: sequence },
        x.subarray(from, to),
        y.subarray(from, to),
      )
    from = to
    sequence++
  }
  return [x, y]
}

it('preserves separate cuts and crank phase across a late batch, including fallback blocks', () => {
  for (const rate of [44100, 48000]) {
    const first = 1013
    const period = Math.round((20 / 120) * rate)
    const length = first + period * 3
    const expected = reference(rate, length, [first, first + period, first + 2 * period])
    for (const block of [128, 2048]) {
      const timeline = new MotorEvents(rate)
      // A slow render batches three messages and overwrites the shift timer.
      for (let n = 1; n <= 3; n++) {
        const event = shift(n, (20 * n) / 120, first / rate)
        timeline.post({ ...event, shift: 0.16 })
        timeline.post(event)
      }
      timeline.post(shift(1, 0.1, 0.05))
      const actual = render(timeline, length, block)
      for (let i = 0; i < 2; i++)
        expect(Buffer.compare(Buffer.from(actual[i].buffer), Buffer.from(expected[i].buffer))).toBe(
          0,
        )
    }
  }
})

it('catches up after a blocked callback instead of carrying delay into later shifts', () => {
  const rate = 48000
  const timeline = new MotorEvents(rate)
  // The first callback starts at frame 18000. Two shifts are overdue; by
  // the fourth, the cut should again land exactly on time at frame 32000.
  for (let n = 1; n <= 4; n++) timeline.post(shift(n, n / 6, n / 6))
  const actual = render(timeline, 24000, 2048, 18000)
  const expected = reference(rate, 24000, [0, 4320, 8640, 14000])
  for (let i = 0; i < 2; i++)
    expect(Buffer.compare(Buffer.from(actual[i].buffer), Buffer.from(expected[i].buffer))).toBe(0)
})

it('flushes a pending cut on suspension, parking or a bike swap without retriggering on resume', () => {
  const timeline = new MotorEvents(48000)
  timeline.post(shift(1, 1, 0))
  timeline.post(shift(2, 1.2, 0.2))
  const first = render(timeline, 256, 128)
  timeline.post({ ...shift(2, 1.2, 0.2), discardThrough: 2 })
  timeline.post(shift(2, 1.2, 0.2))
  timeline.post({ ...shift(3, 0.02, 0.25), discardThrough: 2 })
  const last = render(timeline, 16000 - 256, 128, 256)
  const target = reference(48000, 16000, [0, 12000])
  for (let i = 0; i < 2; i++) {
    expect(first[i]).toEqual(target[i].subarray(0, 256))
    expect(last[i]).toEqual(target[i].subarray(256))
  }
})

it('drops expired and excess events rather than replaying a stale backlog', () => {
  const rate = 48000
  const timeline = new MotorEvents(rate)
  timeline.post(shift(1, 0, 0))
  const noShift = render(timeline, 2048, 128, rate)
  expect(noShift).toEqual(reference(rate, 2048, []))
  const burst = new MotorEvents(rate)
  for (let n = 1; n <= 9; n++) burst.post(shift(n, (n * 20) / 120, 0))
  const length = rate
  const actual = render(burst, length, 128)
  const expected = reference(
    rate,
    length,
    Array.from({ length: shiftCapacity }, (_, i) => (i * rate * 20) / 120),
  )
  for (let i = 0; i < 2; i++)
    expect(Buffer.compare(Buffer.from(actual[i].buffer), Buffer.from(expected[i].buffer))).toBe(0)
})

it('delivers each shift exactly once in a ten-minute transport replay with late frames', () => {
  // Count DSP triggers, not main-thread submissions. Other tests compare actual
  // waveforms; this one deliberately avoids synthesizing 28.8 million samples.
  const rate = 48000
  const timeline = new MotorEvents(rate)
  const expected: number[] = []
  const played: number[] = []
  let frame = 0
  let maxDelay = 0
  const spy = vi
    .spyOn(Engine.prototype, 'process')
    .mockImplementation((control, _x, _y, start = 0) => {
      const id = control.shiftSequence!
      if (!id || id === played.at(-1)) return
      played.push(id)
      maxDelay = Math.max(maxDelay, frame + start - expected[id - 1])
    })
  try {
    const data = new Float32Array(2048)
    const period = (20 * rate) / 120
    const horizon = 600 * rate
    let due = period
    let delivery = 0
    timeline.post(nomad)
    while (frame < horizon + rate) {
      // Alternate normal callbacks and late transfers long enough to batch
      // two shifts. The app's AudioContext timestamp is independent of RAF.
      if (frame >= delivery) {
        while (due < horizon && due <= frame) {
          expected.push(due)
          const event = shift(expected.length, due / rate, due / rate)
          timeline.post(event)
          timeline.post(event)
          due += period
        }
        delivery = frame + (expected.length % 17 === 0 ? 0.29 : 1 / 60) * rate
      }
      timeline.render(frame, data, data)
      frame += data.length
    }
    expect(played).toEqual(expected.map((_, i) => i + 1))
    expect(played.length).toBe(3599)
    expect(maxDelay / rate).toBeLessThan(0.36)
  } finally {
    spy.mockRestore()
  }
})
