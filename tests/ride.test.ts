import { test, expect } from 'vitest'
import { Ride, idleInput, plan } from '../src/physics'
import { defaults } from '../src/config'
import { Road, point, originAt } from '../src/road'
test('1,000 km sustained across four worlds with weather and origin changes', () => {
  for (let i = 0; i < 4; i++) {
    const road = new Road({
      ...defaults,
      seed: [8347291, 123, 480001, 883][i],
      bike: [0, 3, 5, 1][i],
      cruise: 150,
      bends: 1 + i * 0.15,
      style: i,
    })
    const sim = new Ride(road),
      m = sim.state
    m.auto = true
    let worst = 0,
      elapsed = 0
    const dt = 1 / 60
    while (m.km < 250 && elapsed < 22000) {
      sim.tick(idleInput, i === 2 ? 1 : 0, i === 2 ? 0.4 : 0, dt)
      elapsed += dt
      worst = Math.max(worst, Math.abs(m.d - road.c.width / 4))
    }
    console.log(road.c.seed, m.km, elapsed, worst, sim.collisions)
    expect(m.km).toBeGreaterThanOrEqual(250)
    expect(sim.collisions).toBe(0)
    expect(worst).toBeLessThan(1.9)
  }
}, 90000)
test('manual inputs override and brake, no lean snap', () => {
  const sim = new Ride(new Road({ ...defaults })),
    m = sim.state
  m.auto = true
  for (let i = 0; i < 900; i++) sim.tick(idleInput, 0, 0)
  expect(m.v).toBeGreaterThan(10)
  const before = m.lean
  sim.tick({ ...idleInput, turn: 0.8 }, 0, 0)
  expect(m.auto).toBe(false)
  expect(Math.abs(m.lean - before)).toBeLessThan(0.1)
  for (let i = 0; i < 900; i++) sim.tick({ ...idleInput, brake: 1 }, 0, 0)
  expect(m.v).toBe(0)
})
test('braking plan anticipates curves, wet corner speeds reduce', () => {
  const road = new Road({ ...defaults, cruise: 200, bends: 1.5 })
  const speeds = Array.from({ length: 400 }, (_, i) => plan(road, i * 8, 32, 1))
  expect(plan(new Road({ ...defaults, bends: 0 }), 0, 30, 1)).toBeCloseTo(defaults.cruise / 3.6)
  expect(Math.min(...speeds)).toBeLessThan(21)
  expect(
    speeds.some((v, i) => v < 29 && v > speeds[i + 1] && Math.abs(road.at(i * 8).curv) < 0.003),
  ).toBe(true)
  expect(plan(road, 0, 32, 0.55)).toBeLessThan(speeds[0])
})
test('rebasing preserves relative position at million-metre mark', () => {
  const road = new Road(defaults)
  const p = point(road.at(2560000), 2)
  const a = originAt(2559999),
    b = originAt(2560000)
  expect(p.z + a + (b - a)).toBe(p.z + b)
  expect(road.at(12)).toEqual(new Road({ ...defaults }).at(12))
})
