import { it, expect } from 'vitest'
import * as T from 'three'
import { defaults } from '../src/config'
import { Ride, step } from '../src/physics'
import { Road, originAt } from '../src/road'
import { Presentation, nextScale } from '../src/presentation'
import { View, type Machine } from '../src/machine'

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
it('responds to a sustained frame deficit and avoids rapid resolution changes', () => {
  expect(nextScale(1, 34, 60, 0)).toBeLessThan(0.8)
  expect(nextScale(0.7, 59.8, 60, 2)).toBe(0.7)
  expect(nextScale(0.7, 60, 60, 5)).toBeGreaterThan(0.7)
  expect(nextScale(0.6, 21, 60, 0)).toBe(0.6)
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
