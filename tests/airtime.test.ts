import { expect, test } from 'vitest'
import { defaults } from '../src/config'
import { Ride, idleInput, step } from '../src/physics'
import { Presentation } from '../src/presentation'
import { createFreeTerrain } from '../src/offroad-terrain'
import { Road } from '../src/road'

function fixture(height: (s: number) => number, v: number, s = 0, paved = false) {
  const road = new Road({ ...defaults, assist: false, handling: 1 })
  const r = new Ride(road)
  if (paved) {
    road.at = (s: number) => ({
      x: 0, y: height(s), s, k: 1, curv: 0, grade: (height(s + 0.01) - height(s - 0.01)) / 0.02,
      yaw: 0, nx: 1, nz: 0, bank: 0,
    })
  } else r.freeTerrain = {
    height: (_x, z) => height(-z), loose: () => 0.75, trailX: () => 0, trailHeading: () => 0,
  }
  Object.assign(r.state, { s, v, d: 0, gear: 4 })
  return r
}
const ramp = (s: number) => s < 2 ? 0 : s < 9 ? 0.31 * (s - 2) : Math.max(0, 2.17 - 0.055 * (s - 9))

test.each([false, true])('supported ramp launches then lands (paved=%s)', (paved) => {
  const r = fixture(ramp, 16, 0, paved)
  const p = new Presentation(r)
  let max = 0, airborne = 0, speed = 0, landing = false, verticalDeltas: number[] = []
  let priorY = r.pose().y, priorLift = 0
  for (let i = 0; i < 240; i++) {
    p.beforeStep()
    r.tick({ ...idleInput, gas: 0.35, ...(airborne > 4 && !landing ? { brake: 0.85, turn: 1 } : {}) }, 0, 0)
    const m = r.state
    const w = r.pose()
    const view = p.sample(step / 2)
    max = Math.max(max, m.lift)
    if (m.lift > 0.06) {
      airborne++
      if (priorLift > 0.06 && airborne > 4) {
        if (speed) expect(m.v).toBeCloseTo(speed, 8)
        speed = m.v
        expect(m.loadF + m.loadR).toBe(0)
        verticalDeltas.push(w.y - priorY)
      }
      expect(view.state.lift).toBeCloseTo((priorLift + m.lift) / 2)
    }
    if (airborne && m.lift === 0) landing = true
    priorLift = m.lift
    priorY = w.y
  }
  expect(max).toBeGreaterThan(0.35)
  expect(airborne).toBeGreaterThan(20)
  expect(landing).toBe(true)
  expect(verticalDeltas[0]).toBeGreaterThan(verticalDeltas.at(-1)!)
})

test('ordinary grades, slow ramps, abrupt uphill walls and reset do not launch', () => {
  for (const [height, v] of [
    [(s: number) => 2 * Math.sin(s / 20), 17],
    [ramp, 3],
    [(s: number) => s < 10 ? 0 : 2, 16],
    [(s: number) => s < 9 ? Math.max(0, 0.31 * (s - 2)) : -24, 16],
  ] as const) {
    const r = fixture(height, v)
    let lift = 0
    for (let i = 0; i < 120; i++) {
      r.tick(idleInput, 0, 0)
      lift = Math.max(lift, r.state.lift)
    }
    expect(lift).toBe(0)
  }
  const r = fixture(ramp, 18)
  for (let i = 0; i < 120 && r.state.lift < 0.15; i++) r.tick(idleInput, 0, 0)
  expect(r.state.lift).toBeGreaterThan(0.15)
  r.recover()
  r.tick(idleInput, 0, 0)
  expect(r.state.lift).toBe(0)
  expect(r.state.airGrade).toBe(0)
})


test('a generated Icelandic crest lifts and lands without a tile or save state change', () => {
  const seed = 8347291
  const r = new Ride(new Road({ ...defaults, seed, offroad: 2 }))
  r.freeTerrain = createFreeTerrain({ seed, region: 1 })
  Object.assign(r.state, { s: 418, d: 75, v: 24, gear: 4 })
  let maximum = 0
  for (let i = 0; i < 240; i++) {
    r.tick({ ...idleInput, gas: 0.25 }, 0, 0)
    maximum = Math.max(maximum, r.state.lift)
  }
  expect(maximum).toBeGreaterThan(0.3)
  expect(maximum).toBeLessThan(2)
  expect(r.state.lift).toBe(0)
})

test('scenery impact invalidates approach history and never supplies launch energy', () => {
  const r = fixture(ramp, 18)
  for (let i = 0; i < 120 && r.state.lift < 0.15; i++) r.tick(idleInput, 0, 0)
  expect(r.state.lift).toBeGreaterThan(0.15)
  r.collisions++
  r.state.v = 0
  r.cancelFlight()
  expect(r.state.lift).toBe(0)
  r.tick(idleInput, 0, 0)
  expect(r.state.lift).toBe(0)
})
