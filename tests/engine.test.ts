import { expect, it } from 'vitest'
import { Engine, motors, idleInput } from '../src/engine'
import { bikes } from '../src/config'
const power = (s: Float32Array) => Math.sqrt(s.reduce((sum, x) => sum + x * x, 0) / s.length)
const tone = { ...idleInput, rpm: 3280, voice: 6, load: 0.68, revs: 0.46 }
it('produces the same samples across audio block boundaries independently of video frames', () => {
  const output = (size: number) => {
    const motor = new Engine(48000)
    const x = new Float32Array(16384),
      y = new Float32Array(16384)
    for (let i = 0; i < x.length; i += size)
      motor.process(tone, x.subarray(i, i + size), y.subarray(i, i + size))
    return x
  }
  const a = output(128)
  expect(a).toEqual(output(1024))
  expect(power(a)).toBeGreaterThan(0.08)
  expect(motors[tone.voice].events).toEqual([0, 270])
})
it('renders every firing pattern at idle, shift cut and redline with finite bounded levels', () => {
  for (const rate of [44100, 48000]) {
    const motor = new Engine(rate),
      x = new Float32Array(8192),
      y = new Float32Array(8192)
    motors.forEach(({ events }, voice) => {
      const b = bikes[voice] ?? bikes[3]
      expect(events.length).toBe(b.cyl)
      for (const revs of [0.13, 0.76, 0.95, 1.01]) {
        motor.process(
          {
            ...tone,
            voice,
            rpm: b.red * revs,
            load: revs > 0.5 ? 1 : 0.02,
            shift: +(revs === 0.76),
            revs,
          },
          x,
          y,
        )
        expect(x.every((v) => Math.abs(v) < 1.05) && y.every((v) => Math.abs(v) < 1.05)).toBe(true)
        expect(power(x)).toBeGreaterThan(0.006)
      }
    })
  }
})
it('responds to engine load at the same RPM', () => {
  const rms = (load: number) => {
    const x = new Float32Array(4096)
    new Engine(48000).process({ ...tone, load }, x, new Float32Array(x.length))
    return power(x)
  }
  expect(rms(0.96)).toBeGreaterThan(rms(0.005) * 1.55)
})
