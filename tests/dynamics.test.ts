import { expect, test } from 'vitest'
import { Ride, idleInput, step, geometry } from '../src/physics'
import { Road } from '../src/road'
import { defaults, bikes } from '../src/config'
const run = (bike = 0, v = 0) => {
  const ride = new Ride(new Road({ ...defaults, bike, hills: 0, bends: 0, handling: 2, assist: false }))
  ride.state.v = v
  return ride
}
function stop(wet: number, abs: boolean, rearOnly = false) {
  const r = run(0, 100 / 3.6)
  r.c.abs = abs
  const m = r.state
  let slip = 0,
    dive = 0,
    absCount = 0
  for (let i = 0; i < 2500 && m.v > 0; i++) {
    r.tick({ ...idleInput, brake: rearOnly ? 0 : 1, rear: rearOnly ? 1 : 0 }, wet, 0)
    if (m.v > 3) slip = Math.min(slip, m.slipR)
    dive = Math.max(dive, m.fork - m.shock)
    absCount += Number(m.absActive)
  }
  expect(m.v).toBe(0)
  return { distance: m.km * 1000, slip, dive, absCount }
}
test('braking from 100 km/h transfers weight, ABS resists locking and rain lengthens stops', () => {
  const dry = stop(0, true),
    wet = stop(1, true),
    pedal = stop(1, false, true),
    abs = stop(1, true, true)
  console.log({ dry, wet, pedal, abs })
  expect(dry.distance).toBeGreaterThan(28)
  expect(dry.distance).toBeLessThan(55)
  expect(wet.distance).toBeGreaterThan(dry.distance * 1.15)
  expect(dry.dive).toBeGreaterThan(0.012)
  expect(pedal.slip).toBeCloseTo(-1, 1)
  expect(abs.slip).toBeGreaterThan(-0.2)
  expect(abs.absCount).toBeGreaterThan(0)
  expect(abs.distance).toBeLessThan(pedal.distance)
  expect(pedal.distance).toBeGreaterThan(wet.distance)
})
test('independent axle velocities, controlled slip, no accumulating roll at rest', () => {
  const slips = []
  for (const tc of [true, false]) {
    const r = run(1)
    r.c.traction = tc
    const m = r.state
    let peak = 0,
      tcCount = 0
    for (let i = 0; i < 150; i++) {
      r.tick({ ...idleInput, gas: 1 }, 1, 0)
      tcCount += Number(m.tcActive)
      peak = Math.max(peak, m.slipR)
    }
    expect(tcCount > 0).toBe(tc)
    expect(m.wheelR).toBeGreaterThan(m.wheelF)
    expect(m.loadR).toBeGreaterThan(m.loadF)
    expect(m.fork).toBeLessThan(m.shock)
    slips.push(peak)
  }
  expect(slips[0]).toBeLessThan(0.15)
  expect(slips[1]).toBeGreaterThan(0.4)
  const r = run()
  for (let i = 0; i < 400; i++) r.tick({ ...idleInput, turn: 1 }, 1, 1)
  expect(r.state.lean).toBe(0)
  expect(r.state.km).toBe(0)
})
test('initial countersteer precedes roll and positive steering on all bikes', () => {
  for (const [bike] of bikes.entries()) {
    const r = run(bike, 19),
      m = r.state
    const right = { ...idleInput, turn: 0.4, gas: 0.14 }
    r.tick(right, 0, 0)
    expect(m.bar).toBeLessThan(0)
    for (let i = 0; i < 78; i++) r.tick(right, 0, 0)
    expect(m.lean).toBeGreaterThan(0.07)
    expect(m.yawRate).toBeGreaterThan(0.02)
    expect(m.d).toBeGreaterThan(2.1)
    expect(m.loadR + m.loadF).toBeCloseTo((bikes[bike].mass + 77) * 9.81, 4)
    expect(geometry[bike][0] + geometry[bike][1]).toBeGreaterThan(1.4)
  }
})
test('same braking manoeuvre at 60 Hz and 120 Hz', () => {
  const distances = [step, 1 / 60].map((dt) => {
    const r = run(3, 28)
    for (let i = 0; i < 10 / dt; i++) r.tick({ ...idleInput, brake: 0.72 }, 0.3, 0, dt)
    return r.state.km * 1000
  })
  expect(Math.abs(distances[0] - distances[1])).toBeLessThan(0.8)
})

test('all motorcycles on dry and wet pavement, snow and wet gravel at 120 Hz', () => {
  let worst = 0
  for (let bike = 0; bike < bikes.length; bike++) {
    for (const [wet, snow, surface] of [
      [0, 0, 0],
      [1, 0, 0],
      [0.7, 1, 0],
      [1, 0, 1],
    ]) {
      const r = new Ride(
          new Road({
            ...defaults,
            bike,
            hills: 1.55,
            bends: 1.55,
            seed: 123,
            style: 3,
            cruise: 200,
            surface,
          }),
        ),
        m = r.state
      m.auto = true
      for (let i = 0; i < 160000 && m.km < 15; i++) {
        r.tick(idleInput, wet, snow)
        worst = Math.max(worst, Math.abs(m.d - r.c.width * 0.25))
      }
      expect(m.km).toBeGreaterThanOrEqual(15)
      expect(r.collisions).toBe(0)
    }
  }
  console.log('360 km maximum deviation in metres', worst)
  expect(worst).toBeLessThan(1.9)
}, 60000)
