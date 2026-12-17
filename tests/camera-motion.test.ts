import * as T from 'three'
import { expect, it } from 'vitest'
import { SuspensionCamera } from '../src/camera-motion'
import { defaults } from '../src/config'
import { View, type Machine } from '../src/machine'
import { Ride } from '../src/physics'
import { Road } from '../src/road'

it('responds to signed suspension travel and settles on constant compression', () => {
  const camera = new SuspensionCamera()
  expect(camera.sample(0.018, 0, false, false)).toBe(0)
  const landing = camera.sample(0.078, 1 / 60, false, false)
  expect(landing).toBeLessThan(-0.003)
  expect(landing).toBeGreaterThanOrEqual(-0.008)
  let steady = landing
  for (let i = 2; i <= 60; i++) steady = camera.sample(0.078, i / 60, false, false)
  expect(Math.abs(steady)).toBeLessThan(0.000001)
  expect(camera.sample(-0.041, 61 / 60, false, false)).toBeCloseTo(0.008, 12)
})

it('freezes on pause and clears stale response on a reset, rewind or missed time', () => {
  const camera = new SuspensionCamera()
  camera.sample(0, 1, false, false)
  const impulse = camera.sample(0.035, 1.02, false, false)
  expect(impulse).toBeLessThan(0)
  expect(camera.sample(0.08, 1.02, false, false)).toBe(impulse)
  expect(camera.sample(0.08, 1.03, false, true)).toBe(impulse)
  expect(camera.sample(0.08, 1.03, true, false)).toBe(0)
  expect(camera.sample(0.03, 1.01, false, false)).toBe(0)
  expect(camera.sample(0.04, 1.4, false, false)).toBe(0)
})

it('does not change the measured response at matched times on different refresh rates', () => {
  const times = [0.2, 0.4, 0.6, 0.8]
  const trace = (steps: number[]) => {
    let t = 0, i = 0
    const camera = new SuspensionCamera()
    camera.sample(0, 0, false, false)
    return times.map((end) => {
      let out = 0
      while (end - t > 1e-10) {
        t = Math.min(end, t + steps[i++ % steps.length])
        const travel = t < 0.2 ? 0.22 * t : Math.max(0, 0.044 - 0.22 * (t - 0.2))
        out = camera.sample(travel, t, false, false)
      }
      return out
    })
  }
  const reference = trace([1 / 60])
  for (const steps of [[1 / 30], [1 / 144], [1 / 72, 1 / 48]]) {
    trace(steps).forEach((out, i) => expect(out).toBeCloseTo(reference[i], 11))
  }
})

it.each([0, 1, 2, 3])('keeps the gaze steady through axle travel in view %i', (camera) => {
  const previous = { innerWidth: globalThis.innerWidth, innerHeight: globalThis.innerHeight }
  Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080 })
  try {
    const trace = (hit: boolean, reducedMotion: boolean) => {
      const ride = new Ride(new Road({ ...defaults, camera, surface: 1, reducedMotion, bends: 0, hills: 0 }))
      const view = new View()
      const bike = { root: new T.Group(), chassis: new T.Group() } as Machine
      Object.assign(ride.state, { s: 100, v: 20 })
      view.update(ride, bike, 0, 'ride', false)
      Object.assign(ride.state, { clock: 1 / 60, fork: hit ? 0.075 : 0 })
      view.update(ride, bike, 1 / 60, 'ride', false)
      return view
    }
    const base = trace(false, false)
    const landing = trace(true, false)
    const offset = landing.camera.position.y - base.camera.position.y
    expect(Math.abs(offset)).toBeGreaterThan(0.0005)
    expect(Math.abs(offset)).toBeLessThan(0.008)
    expect(Math.sign(offset)).toBe(camera < 2 ? -1 : 1)
    expect(landing.target.y - base.target.y).toBeCloseTo(offset, 10)
    expect(landing.camera.quaternion.angleTo(base.camera.quaternion)).toBeLessThan(1e-7)
    expect(trace(true, true).camera.position.distanceTo(trace(false, true).camera.position)).toBe(0)
  } finally {
    Object.assign(globalThis, previous)
  }
})
