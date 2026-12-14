import { it, expect } from 'vitest'
import * as T from 'three'
import { defaults } from '../src/config'
import { Ride, step } from '../src/physics'
import { Road, originAt } from '../src/road'
import { Presentation, frameDue } from '../src/presentation'
import { View, type Machine } from '../src/machine'

it('does not pay for a missed 60 fps slot with a single 144 Hz catch-up frame', () => {
  const period = 1000 / 60
  expect(frameDue(1034.7, 1027.8, 1033.33, period)).toBe(false)
  expect(frameDue(1041.7, 1027.8, 1033.33, period)).toBe(true)
  expect(frameDue(1041.7, 0, 2000, period)).toBe(true)
  expect(frameDue(1015.9, 1000, 1016.67, period)).toBe(true)
})

it('maintains the requested cap on steady displays with divisible and fractional refresh ratios', () => {
  for (const hz of [60, 75, 90, 105, 120, 144, 165, 240]) {
    for (const cap of [30, 45, 60, 75, 90, 105, 120]) {
      const period = 1000 / cap
      let previous = 0,
        due = 0,
        count = 0
      for (let i = 0; i < hz * 10; i++) {
        const now = 1000 + i * (1000 / hz)
        if (!frameDue(now, previous, due, period)) continue
        due = previous && now - due < period ? due + period : now + period
        previous = now
        count++
      }
      expect(Math.abs(count - Math.min(cap, hz) * 10), hz + ' Hz at ' + cap).toBeLessThanOrEqual(1)
    }
  }
})

it('draws between physics states and preserves the authoritative wheel and position at a rebase', () => {
  const ride = new Ride(new Road({ ...defaults }))
  const m = ride.state,
    frames = new Presentation(ride)
  Object.assign(m, { s: 255.875, angle: Math.PI * 2 - 0.1, frontAngle: Math.PI * 2 - 0.15 })
  frames.beforeStep()
  Object.assign(m, { s: 256.125, angle: 0.1, frontAngle: 0.15, clock: step })
  const result = frames.sample(step * 0.5).state
  expect(result.s).toBeCloseTo(256)
  expect(result.angle).toBeCloseTo(Math.PI * 2)
  expect(result.frontAngle).toBeCloseTo(Math.PI * 2)
  expect(m.s).toBe(256.125)
  expect(m.angle).toBe(0.1)
  frames.reset()
  expect(frames.sample(0)).toBe(ride)
})

it('interpolates through the short heading arc without rotating the view through zero', () => {
  const ride = new Ride(new Road({ ...defaults }))
  const view = new Presentation(ride)
  ride.state.heading = Math.PI - 0.04
  view.beforeStep()
  ride.state.heading = -Math.PI + 0.04
  ride.state.slipF = 0.22
  const sample = view.sample(step / 2).state
  expect(sample.heading).toBeCloseTo(Math.PI, 8)
  expect(sample.slipF).toBeCloseTo(0.11, 8)
  expect(ride.state.heading).toBeLessThan(0)
})

it('keeps the motorcycle centered during uneven frame delivery and chunk crossings', () => {
  const ride = new Ride(new Road({ ...defaults, bends: 0, hills: 0 }))
  const view = new View(),
    bike = { root: new T.Group() } as Machine
  const size = { innerWidth: 1920, innerHeight: 911 }
  const old = [globalThis.innerWidth, globalThis.innerHeight]
  Object.assign(globalThis, size)
  try {
    view.camera.aspect = 1920 / 911
    view.yaw = Math.PI / 2
    view.pitch = -0.31
    const m = ride.state
    m.s = 251
    m.v = 29
    const anchor = new T.Vector3()
    for (const ms of [17, 6, 32, 40, 18, 11, 63, 16, 17, 33, 17, 13]) {
      m.s += ms * m.v * 0.001
      bike.root.position.set(0, 0, originAt(m.s) - m.s)
      view.update(ride, bike, ms * 0.001, 'ride', false)
      view.camera.updateMatrixWorld()
      anchor.copy(bike.root.position)
      anchor.y += 0.75
      expect(Math.abs(anchor.project(view.camera).x)).toBeLessThan(0.00001)
      expect(view.camera.position.y).toBeGreaterThan(1.2)
    }
  } finally {
    Object.assign(globalThis, { innerWidth: old[0], innerHeight: old[1] })
  }
})
it('filters sudden rider look input and keeps camera motion stable across render rates', () => {
  const ride = new Ride(new Road({ ...defaults, camera: 2, bends: 0, hills: 0 }))
  const bike = { root: new T.Group(), chassis: new T.Group() } as Machine
  const old = [globalThis.innerWidth, globalThis.innerHeight]
  Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080 })
  try {
    const trace = (hz: number) => {
      const view = new View()
      view.update(ride, bike, 1 / hz, 'ride', false)
      view.yaw = 1
      view.pitch = 0.14
      view.update(ride, bike, 1 / hz, 'ride', false)
      expect(Math.abs(view.target.x)).toBeLessThan(3)
      for (let k = 1; k < hz / 6; k++) view.update(ride, bike, 1 / hz, 'ride', false)
      return view.target
    }
    expect(trace(30).distanceTo(trace(120))).toBeLessThan(0.00001)
  } finally {
    Object.assign(globalThis, { innerWidth: old[0], innerHeight: old[1] })
  }
})
