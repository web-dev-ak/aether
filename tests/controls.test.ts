import { it, expect } from 'vitest'
import { RideControls } from '../src/controls'
import { Ride, step } from '../src/physics'
import { defaults } from '../src/config'
import { Road } from '../src/road'

it('consumes press and release at separate simulation ticks inside the same late callback', () => {
  const timeline = new RideControls()
  timeline.set(5, 'KeyW', 0, true)
  timeline.set(21, 'KeyW', 0, false)
  timeline.set(12, 'KeyS', 1, true)
  timeline.set(24, 'KeyS', 1, false)
  const read = (n: number) => ({ ...timeline.at(n * step * 1000, () => {}) })
  expect(read(1)).toMatchObject({ gas: 1, brake: 0 })
  expect(read(2)).toMatchObject({ gas: 1, brake: 1 })
  expect(read(3)).toMatchObject({ gas: 0, brake: 0 })
})

it('handles simultaneous devices, cancellation, pad edges and blur', () => {
  const inputs = new RideControls(),
    calls: number[] = []
  const read = (ms: number) => inputs.at(ms, (n) => calls.push(n))
  inputs.set(1, 'ArrowUp', 0, true)
  inputs.set(2, 'KeyW', 0, true)
  inputs.set(3, 'touch-4', 3, true)
  inputs.set(5, 'touch-4', -1, false)
  inputs.set(6, 'ArrowUp', -1, false)
  inputs.gamepad(7, -0.4, 0, 0.3, 6)
  inputs.gamepad(8, -0.4, 0, 0.3, 6)
  expect(read(4)).toMatchObject({ turn: 1, gas: 1 })
  expect(read(6)).toMatchObject({ turn: 0, gas: 1 })
  expect(read(8)).toMatchObject({ turn: -0.4, brake: 0.3, gas: 1 })
  expect(calls).toEqual([10, 5])
  inputs.set(9, 'Space', 4, true)
  inputs.clear()
  expect(read(10)).toEqual({ turn: 0, gas: 0, brake: 0, rear: 0, reverse: false })
})

it('holds the same throttle history, shift tick and path across display schedules', () => {
  const tape: [number, string, number, boolean][] = [
    [4, 'KeyW', 0, true],
    [872, 'ShiftLeft', 5, true],
    [884, 'ShiftLeft', 5, false],
    [1123, 'KeyD', 3, true],
    [1308, 'KeyD', 3, false],
    [1310, 'KeyA', 2, true],
    [1445, 'KeyA', 2, false],
    [1922, 'KeyW', 0, false],
    [1935, 'KeyS', 1, true],
    [2100, 'KeyS', 1, false],
  ]
  const run = (intervals: number[]) => {
    const inputs = new RideControls(),
      ride = new Ride(new Road({ ...defaults, manual: true }))
    ride.state.v = 4
    const shifts: number[] = []
    let now = 0,
      i = 0,
      acc = 0,
      ticks = 0,
      frame = 0
    while (ticks < 270) {
      const elapsed = intervals[frame++ % intervals.length]
      now += elapsed
      // An event at exactly 2100 ms can otherwise miss a simulated 2099.99999999999 ms callback.
      while (i < tape.length && tape[i][0] <= now + 1e-6) inputs.set(...tape[i++])
      acc += elapsed / 1000
      while (acc >= step && ticks < 270) {
        const controls = inputs.at(now - (acc - step) * 1000, (n) => {
          if (n === 5) {
            ride.shift(1)
            shifts.push(ticks)
          }
        })
        ride.tick(controls, 0, 0)
        ticks++
        acc -= step
      }
    }
    expect(shifts).toEqual([104])
    expect(ride.state.gear).toBe(2)
    return ride.state
  }
  const reference = run([1000 / 120])
  for (const hz of [30, 60, 90, 144]) expect(run([1000 / hz])).toEqual(reference)
  expect(run([7, 13, 88, 41, 12, 22])).toEqual(reference)
})
