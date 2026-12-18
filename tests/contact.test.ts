import { expect, test } from 'vitest'
import { defaults } from '../src/config'
import { contactSolver, Obstacles } from '../src/contact'
import { groundPoint } from '../src/ground'
import { idleInput, Ride } from '../src/physics'
import { Road } from '../src/road'

test.each(['trees', 'stones', 'chalet', 'lamp'])('%s stops a direct hit without snapping heading', (kind) => {
  const road = new Road({ ...defaults, bends: 0, hills: 0 })
  const ride = new Ride(road)
  const m = ride.state
  Object.assign(m, { s: 48, d: 25, v: 14, wheelF: 14, wheelR: 14, lean: 0.15 })
  const q = groundPoint(road.at(m.s), m.d)
  const obstacle = new Obstacles({ index: 0, props: { [kind]: [[q.x, 0, q.z - 0.25, 0, 1]] } })
  obstacle.resolve(ride)
  expect(ride.collisions).toBe(1)
  expect(m).toMatchObject({ v: 0, heading: 0, d: 25, wheelF: 0, wheelR: 0, lean: 0.15 })
  expect(m.s).toBeLessThan(48)
  const stopped = { ...m }
  obstacle.resolve(ride)
  expect(m).toEqual(stopped)
})

test.each([-1, 1])('a glancing stone hit preserves heading and projects motion away (%i)', (side) => {
  const road = new Road({ ...defaults, bends: 0 })
  const ride = new Ride(road)
  const m = ride.state
  Object.assign(m, { s: 48, d: 26, heading: 0, v: 14, wheelF: 14, wheelR: 14 })
  const q = groundPoint(road.at(m.s), m.d)
  const obstacle = new Obstacles({ index: 0, props: { stones: [[q.x - side * 0.8, 0, q.z - 0.6, 0, 1]] } })
  obstacle.resolve(ride)
  expect(m.heading).toBe(0)
  expect(ride.collisions).toBe(1)
  expect(m.v).toBeCloseTo(14 * 0.8 ** 2 * 0.78, 10)
  expect(Math.hypot(m.v, m.side)).toBeLessThan(14)
  expect(side * m.side).toBeGreaterThan(0)
  expect(m.side * side * 0.8 - m.v * 0.6).toBeCloseTo(0, 10)
})

test.each([false, true])('steering clears a stone after a direct hit while held throttle cannot ghost through it (sweep=%s)', (sweep) => {
  const road = new Road({ ...defaults, bends: 0, hills: 0, assist: false })
  const ride = new Ride(road)
  const m = ride.state
  Object.assign(m, { s: 45, d: 26, heading: 0, v: 12, wheelF: 12, wheelR: 12 })
  const q = groundPoint(road.at(48), m.d)
  const obstacle = new Obstacles({ index: 0, props: { stones: [[q.x, 0, q.z, 0, 1]] } })
  const drive = (turn: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const previous = { s: m.s, d: m.d }
      ride.tick({ ...idleInput, gas: 0.8, turn }, 0, 0)
      const speed = Math.hypot(m.v, m.side)
      const heading = road.at(m.s).yaw + m.heading
      obstacle.resolve(ride, sweep ? previous : undefined)
      expect(Math.hypot(m.v, m.side)).toBeLessThanOrEqual(speed + 1e-9)
      const delta = road.at(m.s).yaw + m.heading - heading
      if (turn === 0) expect(delta).toBeCloseTo(0, 10)
      else expect(Math.abs(delta)).toBeLessThan(0.007)
    }
  }
  drive(0, 240)
  expect(ride.collisions).toBeGreaterThan(0)
  expect(m.s).toBeLessThan(47)
  expect(m.v).toBeLessThan(0.2)
  expect(Math.abs(m.heading)).toBeLessThan(0.01)
  drive(1, 360)
  expect(m.d).toBeGreaterThan(27.11)
  expect(m.v).toBeGreaterThan(2)
})

test('a nearly head-on tunnel wall hit loses speed without snapping chassis rotation', async () => {
  const road = new Road({ ...defaults })
  const ride = new Ride(road)
  const m = ride.state
  const boundary = road.c.width / 2 + 1.2
  Object.assign(m, { s: 1936, d: boundary + 0.2, heading: Math.PI / 2, v: 16, wheelF: 16, wheelR: 16 })
  const collide = await contactSolver()
  expect(collide(ride, boundary - 0.3)).toBeUndefined()
  expect(ride.collisions).toBe(1)
  expect(m.d).toBeLessThan(boundary)
  expect(m.heading).toBe(Math.PI / 2)
  expect(m.v).toBe(0)
})
