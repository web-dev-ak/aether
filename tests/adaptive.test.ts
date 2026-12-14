import { expect, it } from 'vitest'
import { DisplayRate, renderRatio, ResolutionController } from '../src/adaptive'
import { frameDue } from '../src/presentation'

function run(limit = 60, floor = 75, display = 144) {
  const control = new ResolutionController()
  let time = 0
  control.sample(time, limit, floor, display)
  const advance = (frames: number, ms: number) => {
    for (let i = 0; i < frames; i++) control.sample((time += ms), limit, floor, display)
  }
  return { control, advance }
}

it('ignores an isolated stall without hiding it from the recorded rate', () => {
  const { control, advance } = run()
  for (let i = 0; i < 10; i++) {
    advance(1, 240)
    advance(46, 1000 / 60)
  }
  expect(control.history.length).toBeGreaterThan(5)
  expect(control.history[0].fps).toBeLessThan(50)
  expect(control.history[0].trimmedFps).toBeCloseTo(60)
  expect(control.lastChange).toBeUndefined()
})

it.each([50, 75, 90, 100])(
  'bounds sustained overload at %i percent and retains only recent decisions',
  (floor) => {
    const { control, advance } = run(60, floor)
    advance(10, 50)
    expect(control.scale).toBeLessThanOrEqual(Math.max(0.6, floor / 100))
    advance(500, 50)
    expect(control.scale).toBe(floor / 100)
    expect(control.history.length).toBe(32)
    expect(control.history.at(-1)?.reason).toBe('minimum')
    expect(control.history.every((s) => s.scale >= s.minimum && s.scale <= 1)).toBe(true)
    control.reset()
    expect(control.scale).toBe(1)
    expect(control.history).toHaveLength(0)
  },
)

it('needs two moderate deficits, five healthy seconds and a longer wait after a failed recovery', () => {
  const { control, advance } = run(55)
  advance(50, 20)
  expect(control.scale).toBe(1)
  advance(50, 20)
  expect(control.scale).toBe(0.9)
  expect(control.lastChange?.reason).toBe('sustained load')
  advance(240, 18)
  expect(control.scale).toBe(0.9)
  advance(40, 18)
  expect(control.scale).toBe(0.95)
  expect(control.lastChange?.reason).toBe('recovery')
  advance(100, 20)
  expect(control.scale).toBeLessThan(0.95)
  expect(control.lastChange?.recoveryMs).toBe(10000)
  const lower = control.scale
  advance(500, 18)
  expect(control.scale).toBe(lower)
  advance(60, 18)
  expect(control.scale).toBeCloseTo(lower + 0.05)
})

it('does not count paused time, missing terrain or old windows towards recovery', () => {
  const { control, advance } = run(60)
  advance(10, 50)
  advance(240, 17)
  control.pause()
  advance(1, 60000)
  advance(100, 17)
  expect(control.scale).toBe(0.75)
  expect(control.history.every((s) => s.fps > 15)).toBe(true)
})

it('samples display slots before the limiter and never learns a lower target during load', () => {
  const rate = new DisplayRate()
  for (let i = 0; i <= 32; i++) rate.observe((i * 1000) / 60)
  expect(rate.hz).toBe(60)
  for (let i = 0; i <= 128; i++) rate.observe(1000 + (i * 1000) / 30)
  expect(rate.hz).toBe(60)
  rate.reset()
  for (let i = 0; i <= 32; i++) rate.observe((i * 1000) / 144)
  expect(rate.hz).toBe(144)
})

it('keeps full scale on a healthy display at each available frame limit', () => {
  for (const hz of [60, 75, 90, 120, 144, 165]) {
    for (const limit of [30, 45, 60, 75, 90, 105, 120]) {
      const controller = new ResolutionController()
      const period = 1000 / limit
      let previous = 0,
        due = 0
      for (let i = 0; i < hz * 12; i++) {
        const now = 1000 + (i * 1000) / hz
        if (!frameDue(now, previous, due, period)) continue
        due = previous && now - due < period ? due + period : now + period
        previous = now
        controller.sample(now, limit, 75, hz)
      }
      expect(controller.history.at(-1)?.target).toBe(Math.min(limit, hz))
      expect(controller.lastChange, hz + ' Hz, ' + limit + ' FPS').toBeUndefined()
    }
  }
})

it('applies the floor to the adaptive base only and preserves a fixed high-DPI surface', () => {
  expect(renderRatio(1920, 1080, 1, 1, true, 0.75)).toBe(0.75)
  expect(renderRatio(1280, 720, 1, 0.82, true, 0.75)).toBeCloseTo(0.82 * 0.75)
  expect(renderRatio(1920, 1080, 2, 1, true, 0.75) ** 2 * 1920 * 1080).toBeCloseTo(
    2097152 * 0.75 ** 2,
  )
  expect(renderRatio(1920, 1080, 2, 1, false, 0.75)).toBe(2)
})
