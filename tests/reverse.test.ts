import { expect, test, vi } from 'vitest'
import { defaults, actions, bikes } from '../src/config'
import { RideControls } from '../src/controls'
import { Obstacles, contactSolver } from '../src/contact'
import { createFreeTerrain } from '../src/offroad-terrain'
import { idleInput, Ride, step, type RideInput } from '../src/physics'
import { Presentation } from '../src/presentation'
import { Road } from '../src/road'
import { preferences, save } from '../src/storage'

function flat(bike = 0) {
  return new Ride(new Road({ ...defaults, assist: false, bends: 0, hills: 0, bike }))
}
function hold(r: Ride, ticks: number, controls: Partial<RideInput> = {}) {
  for (let i = 0; i < ticks; i++) r.tick({ ...idleInput, ...controls }, 0, 0)
}
function mountain() {
  const r = new Ride(new Road({ ...defaults, offroad: 2, handling: 1, assist: false }))
  r.freeTerrain = createFreeTerrain({ seed: 8347291, region: 1 })
  Object.assign(r.state, { s: 60, d: -48, heading: 0, v: 3, gear: 1 })
  return r
}

test.each([-1, 1])('Iceland stall can roll, brake, pivot and ride downhill (%i)', (turn) => {
  const r = mountain(),
    m = r.state
  let highest = m.s
  for (let i = 0; i < 180; i++) {
    hold(r, 1)
    highest = Math.max(highest, m.s)
  }
  expect(highest).toBeGreaterThan(60.6)
  expect(m.s).toBeLessThan(highest - 0.4)
  expect(m.backSpeed).toBeGreaterThan(0)
  hold(r, 60, { brake: 1 })
  const stopped = m.s
  expect(m.backSpeed).toBe(0)
  hold(r, 120, { brake: 1, turn })
  expect(m.s).toBeCloseTo(stopped, 7)
  expect(turn * m.heading).toBeGreaterThan(0.5)
  for (let i = 0; i < 500 && r.pose().grade >= -0.12; i++) hold(r, 1, { brake: 1, turn })
  expect(r.pose().grade).toBeLessThan(-0.12)
  hold(r, 120, { gas: 1 })
  expect(m.v).toBeGreaterThan(2)
  expect(m.backSpeed).toBe(0)
  expect(m.d).toBeLessThan(-30)
})

test('reverse on all bikes steers the rear toward input and stops for either brake', () => {
  for (let bike = 0; bike < bikes.length; bike++)
    for (const turn of [-1, 1]) {
      const r = flat(bike),
        m = r.state
      const d = m.d
      hold(r, 180, { reverse: true, turn })
      expect(m.backSpeed).toBeCloseTo(1.8)
      expect(m.v).toBe(0)
      expect(m.wheelF).toBeLessThan(0)
      expect(m.s).toBeLessThan(-1)
      expect((m.d - d) * turn).toBeGreaterThan(0.2)
      expect(m.heading * turn).toBeLessThan(0)
      expect(m.km).toBeGreaterThan(0)
      hold(r, 90, { reverse: true, ...(turn > 0 ? { brake: 1 } : { rear: 1 }) })
      expect(m.backSpeed).toBe(0)
      const s = m.s
      hold(r, 60, { brake: 1 })
      expect(m.s).toBe(s)
      hold(r, 120, { gas: 1 })
      expect(m.v).toBeGreaterThan(1)
    }
})

test('release coasts to a stop, forward drive first arrests backing, and reverse cannot flip a fast bike', () => {
  const r = flat(),
    m = r.state
  hold(r, 160, { reverse: true })
  hold(r, 120)
  expect(m.backSpeed).toBe(0)
  expect(m.v).toBe(0)
  hold(r, 160, { reverse: true })
  hold(r, 12, { gas: 1 })
  expect(m.backSpeed).toBeGreaterThan(0)
  expect(m.v).toBe(0)
  hold(r, 160, { gas: 1 })
  expect(m.v).toBeGreaterThan(2)
  hold(r, 30, { reverse: true })
  expect(m.v).toBeGreaterThan(1)
  expect(m.backSpeed).toBe(0)
  r.recover()
  m.auto = true
  hold(r, 10, { reverse: true })
  expect(m.auto).toBe(false)
  expect(m.backSpeed).toBeGreaterThan(0)
  r.recover()
  expect(m.backSpeed).toBe(0)
})

test('reverse wheel interpolation follows a short negative arc', () => {
  const r = flat(),
    p = new Presentation(r)
  r.state.angle = r.state.frontAngle = 0.00001
  p.beforeStep()
  hold(r, 1, { reverse: true })
  const m = p.sample(step / 2).state
  expect(m.angle).toBeLessThan(0.00001)
  expect(m.angle).toBeGreaterThan(-0.01)
  expect(m.frontAngle).toBeCloseTo(m.angle)
})

test('backing cannot cross a trunk or tunnel wall and can pull away again', async () => {
  const r = flat(),
    m = r.state
  const obstacle = new Obstacles({ index: 0, props: { trees: [[25, 0, -47, 0, 6]] } })
  Object.assign(m, { s: 49, d: 25 })
  for (let i = 0; i < 420; i++) {
    const previous = { ...m }
    hold(r, 1, { reverse: true })
    obstacle.resolve(r, previous)
  }
  expect(r.collisions).toBeGreaterThan(0)
  expect(m.s).toBeGreaterThan(47.4)
  expect(m.backSpeed).toBe(0)
  hold(r, 90, { gas: 1 })
  expect(m.v).toBeGreaterThan(1)
  const wall = await contactSolver()
  const boundary = r.c.width / 2 + 1.2
  r.recover()
  Object.assign(m, { s: 1936, d: boundary - 1, heading: -Math.PI / 2 })
  const hits = r.collisions
  for (let i = 0; i < 240; i++) {
    const prior = m.d
    hold(r, 1, { reverse: true })
    wall(r, prior)
  }
  expect(r.collisions).toBeGreaterThan(hits)
  expect(m.d).toBeLessThan(boundary)
  expect(m.backSpeed).toBe(0)
})

test('keyboard, touch and gamepad holds clear independently', () => {
  const timeline = new RideControls()
  const read = (t: number) => timeline.at(t, () => {}).reverse
  timeline.set(1, 'KeyB', 20, true)
  timeline.set(2, 'touch-1', 20, true)
  timeline.set(3, 'KeyB', -1, false)
  timeline.set(4, 'touch-1', -1, false)
  expect(read(1)).toBe(true)
  expect(read(3)).toBe(true)
  expect(read(4)).toBe(false)
  timeline.gamepad(5, 0, 0, 0, 16)
  expect(read(5)).toBe(true)
  timeline.clear()
  expect(read(6)).toBe(false)
})

test('old custom bindings survive and saved reverse does not latch', () => {
  const keys = defaults.keys.slice(0, 20)
  keys[9] = 'KeyB'
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ keys }), setItem: () => {} })
  try {
    const c = preferences()
    expect(c.keys.slice(0, 20)).toEqual(keys)
    expect(c.keys[20]).toBe('KeyV')
    expect(actions.length).toBe(c.keys.length)
    const r = flat()
    hold(r, 60, { reverse: true })
    expect(save(c, r.state).m.backSpeed).toBe(0)
    expect(r.state.backSpeed).toBeGreaterThan(0)
  } finally {
    vi.unstubAllGlobals()
  }
})

test('throttle against a steep face still allows the rider to pivot away', () => {
  const r = flat(),
    m = r.state
  r.freeTerrain = {
    height: (_, z) => -1.35 * z,
    loose: () => 1,
    trailX: () => 0,
    trailHeading: () => 0,
  }
  Object.assign(m, { v: 3, gear: 1 })
  hold(r, 240, { gas: 1 })
  const stalled = m.s
  expect(m.v).toBeLessThan(0.1)
  hold(r, 120, { turn: 1, gas: 1 })
  expect(m.heading).toBeGreaterThan(0.5)
  expect(m.s).toBeCloseTo(stalled, 1)
  hold(r, 300, { turn: 1, gas: 1 })
  expect(m.v).toBeGreaterThan(1)
})

test('holding reverse in flight never changes the arc or heading', () => {
  function run(reverse: boolean) {
    const r = mountain(),
      m = r.state
    Object.assign(m, { s: 418, d: 75, v: 24, gear: 4 })
    let ticks = 0
    for (let i = 0; i < 180; i++) {
      const airborne = m.lift > 0
      hold(r, 1, { gas: airborne ? 0 : 0.25, reverse: airborne && reverse })
      if (airborne) ticks++
    }
    expect(ticks).toBeGreaterThan(50)
    return m
  }
  expect(run(true)).toEqual(run(false))
})
