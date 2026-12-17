import { expect, test } from 'vitest'
import { defaults } from '../src/config'
import { loose, offset } from '../src/ground'
import { Ride, geometry, idleInput } from '../src/physics'
import { Road } from '../src/road'
import { waterAt } from '../src/road-water'
import type { Atmosphere } from '../src/atmosphere'
import { Spray } from '../src/spray'

test('on either road edge, the leading tire loses pavement before the other one', () => {
  for (const edge of [-1, 1]) {
    for (const direction of [-1, 1]) {
      const c = { ...defaults, bike: 2, assist: false }
      const ride = new Ride(new Road(c))
      Object.assign(ride.state, {
        s: 680,
        d: edge * (c.width * 0.5 - 0.08),
        heading: edge * direction * 0.65,
        v: 12,
      })
      ride.tick({ ...idleInput, brake: 0.8 }, 0, 0)
      const { looseF, looseR, fork, shock } = ride.state
      expect(direction > 0 ? looseF : looseR).toBeGreaterThan(0.27)
      expect(direction > 0 ? looseR : looseF).toBe(0)
      expect(Number.isFinite(fork) && Number.isFinite(shock)).toBe(true)
    }
  }
})

test('a wet bend samples water using each actual contact station and shoulder blend', () => {
  const c = { ...defaults, bike: 2 }
  const road = new Road(c)
  const ride = new Ride(road)
  const wet = 0.63
  const snow = 0.12
  const [front, rear] = geometry[c.bike]
  const initial = { s: 765, d: c.width * 0.5 - 0.12, heading: 0.48, v: 10 }
  const p = road.at(initial.s)
  const expected = [front, -rear].map((wheel) => {
    const { s, d } = offset(
      p,
      initial.d,
      wheel * Math.cos(initial.heading),
      wheel * Math.sin(initial.heading),
    )
    return waterAt(road.at(s), s, d, c.width, wet, (1 - snow) * (1 - loose(c, d)))
  })
  Object.assign(ride.state, initial)
  ride.tick(idleInput, wet, snow)
  expect(ride.state.waterF).toBeCloseTo(expected[0], 9)
  expect(ride.state.waterR).toBeCloseTo(expected[1], 9)
  ride.recover()
  ride.tick(idleInput, 0, 0)
  expect(ride.state).toMatchObject({ looseF: 0, looseR: 0, waterF: 0, waterR: 0 })
})

test('dust and spray originate at the individual tire on the material', () => {
  const ride = new Ride(new Road({ ...defaults, surface: 0 }))
  const effect = new Spray()
  const sky = { snow: 0, u: { daylight: { value: 1 } } } as Atmosphere
  Object.assign(ride.state, { v: 22, wheelR: 22, s: 680, looseF: 0.55, waterR: 0.4 })
  effect.update(ride, sky, false)
  expect(effect.particles.visible).toBe(true)
  expect(effect.uniforms.frontFlow.value).toBeGreaterThan(0)
  expect(effect.uniforms.strength.value).toBeGreaterThan(0)
  expect(effect.uniforms.dust.value.toArray()).toEqual([0.55, 0])
  ride.state.waterR = 0
  effect.update(ride, sky, false)
  expect(effect.uniforms.strength.value).toBe(0)
  effect.update(ride, sky, true)
  expect(effect.particles.visible).toBe(false)
})

test('free-roam dust ignores the road roof and subsides on wet soil without standing water', () => {
  const ride = new Ride(new Road({ ...defaults, surface: 1 }))
  const effect = new Spray()
  const sky = { wet: 0, snow: 0, u: { daylight: { value: 1 } } } as Atmosphere
  const u = effect.uniforms
  Object.assign(ride.state, { s: 1936, d: 0, v: 33, looseF: 0.2, looseR: 0.6 })
  effect.update(ride, sky, false)
  expect(effect.particles.visible).toBe(false)

  for (const map of [1, 2, 3, 4]) {
    ride.c.offroad = map
    sky.wet = 0
    effect.update(ride, sky, false)
    expect(effect.particles.visible).toBe(true)
    expect(u.frontFlow.value).toBeCloseTo(0.146)
    expect(u.strength.value).toBeCloseTo(0.438)
    expect(u.dust.value.toArray()).toEqual([0.2, 0.6])

    sky.wet = 0.6
    effect.update(ride, sky, false)
    expect(u.frontFlow.value).toBeCloseTo(0.0584)
    expect(u.strength.value).toBeCloseTo(0.1752)
    expect(u.dust.value.x).toBeCloseTo(0.08)
    expect(u.dust.value.y).toBeCloseTo(0.24)

    sky.wet = 1
    effect.update(ride, sky, false)
    expect(effect.particles.visible).toBe(false)
  }

  ride.c.offroad = 0
  sky.wet = 0
  effect.update(ride, sky, false)
  expect(effect.particles.visible).toBe(false)
})
