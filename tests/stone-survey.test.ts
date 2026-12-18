import { expect, test } from 'vitest'
import { prepareTerrain } from '../src/terrain'
import { Ride, idleInput, geometry, step } from '../src/physics'
import { defaults } from '../src/config'
import { Obstacles } from '../src/contact'
import { CHUNK, Road } from '../src/road'
import { stoneProfile, stoneScaleY } from '../src/stone'
import { Presentation } from '../src/presentation'

const settings = {
  ...defaults,
  quality: 0,
  weather: 0,
  bends: 0,
  hills: 0,
  assist: false,
  handling: 1,
}

function cross(obs: Obstacles, at: number, d: number, speed: number, bike = 0, reverse = false) {
  const r = new Ride(new Road({ ...settings, bike })),
    m = r.state
  const sign = reverse ? -1 : 1
  Object.assign(m, {
    s: at - 3 * sign,
    d,
    v: speed,
    wheelF: speed,
    wheelR: speed,
    gear: speed <= 4 ? 1 : speed <= 16 ? 3 : 4,
    heading: reverse ? Math.PI : 0,
  })
  r.stoneHeight = (_, x, z, fx, fz) => obs.stoneHeight(x, z, fx, fz)
  let minimum = speed,
    front = 0,
    rear = 0,
    tf = -1,
    tr = -1,
    fork = 0,
    shock = 0,
    air = 0
  for (let j = 0; j < Math.ceil(840 / speed) && sign * (m.s - at) < 2.5; j++) {
    const prev = { ...m }
    r.tick({ ...idleInput, gas: 0.25 }, 0, 0)
    if (m.stoneF || m.stoneR) {
      expect(m.slipF).toBeCloseTo((m.wheelF - m.v) / Math.max(2.4, m.v), 9)
      expect(m.slipR).toBeCloseTo((m.wheelR - m.v) / Math.max(2.4, m.v), 9)
    }
    obs.resolve(r, prev)
    if (m.stoneF > front) {
      front = m.stoneF
      tf = j
    }
    if (m.stoneR > rear) {
      rear = m.stoneR
      tr = j
    }
    fork = Math.max(fork, m.fork)
    shock = Math.max(shock, m.shock)
    minimum = Math.min(minimum, m.v)
    air = Math.max(air, m.lift)
  }
  return {
    minimum,
    front,
    rear,
    tf,
    tr,
    fork,
    shock,
    air,
    hits: r.collisions,
    beyond: sign * (m.s - at),
  }
}

test('generated low stones are traversable, while the tree before one of them stays solid', () => {
  let traversed = 0,
    blocked = 0
  for (let i = 0; i < 5; i++) {
    const { tile } = prepareTerrain(settings, i)
    const obs = new Obstacles(tile)
    for (const row of tile.props.stones) {
      const [x, , z, yaw, size, stretch, , , burial] = row
      const h = stoneProfile(x, z, yaw, size, stretch, burial, false).height
      if (size < 0.62 || h > 0.19 || Math.abs(x) > 31 || h < 0.025) continue
      const at = i * CHUNK - z
      const sample = cross(obs, at, x, 16)
      if (Math.abs(at - 234.737973) < 0.001) {
        expect(sample.hits).toBeGreaterThan(0)
        const isolated = new Obstacles({ index: i, props: { stones: [row] } })
        expect(cross(isolated, at, x, 16).hits).toBe(0)
        expect(
          cross(new Obstacles({ index: i, props: { trees: tile.props.trees } }), at, x, 16).hits,
        ).toBeGreaterThan(0)
        blocked++
      } else {
        expect(sample.hits).toBe(0)
        expect(sample.minimum).toBeGreaterThan(14)
        expect(sample.beyond).toBeGreaterThan(2)
        expect(sample.air).toBe(0)
        traversed++
      }
    }
  }
  expect([traversed, blocked]).toEqual([13, 1])
})

function stone(height: number, index = 0, kind = 'stones') {
  const yaw = 0.3,
    size = 0.82
  const burial = stoneScaleY(size, yaw) * (kind === 'stones' ? 0.836716 : 0.644579) - height
  return new Obstacles({
    index,
    props: { [kind]: [[25, -burial, -48, yaw, size, 1, 0, 0, burial]] },
  })
}

test.each([4, 16, 32, 60])('front then rear contact, no launch or locking at %i m/s', (speed) => {
  const obs = stone(0.09)
  for (let bike = 0; bike < geometry.length; bike++) {
    const hit = cross(obs, 48, 25, speed, bike)
    expect(hit.hits).toBe(0)
    expect(hit.minimum).toBeGreaterThan(speed * 0.65)
    expect(hit.beyond).toBeGreaterThan(2)
    expect(hit.air).toBe(0)
    expect(hit.front).toBeGreaterThan(0.05)
    expect(hit.rear).toBeGreaterThan(0.05)
    expect(hit.tf).toBeLessThan(hit.tr)
    expect(hit.fork).toBeGreaterThan(0)
    expect(hit.shock).toBeGreaterThan(0)
    expect(hit.fork).toBeLessThanOrEqual(0.078)
    expect(hit.shock).toBeLessThanOrEqual(0.068)
  }
})

test('buried and shallow rock, grazing line, riprap, and tall rock have different responses', () => {
  const low = stone(0.08)
  const hidden = stone(-0.02)
  expect(hidden.stoneHeight(25, -48, 0, -1)).toBe(0)
  expect(low.stoneHeight(25, -48, 0, -1)).toBeCloseTo(0.08)
  expect(low.stoneHeight(25.3, -48, 0, -1)).toBeLessThan(0.08)
  expect(low.stoneHeight(25.3, -48, 0, -1)).toBeGreaterThan(0)
  expect(low.stoneHeight(26, -48, 0, -1)).toBe(0)
  const control = cross(hidden, 48, 25, 16)
  const small = cross(low, 48, 25, 16)
  const larger = cross(stone(0.19), 48, 25, 16)
  expect(small.minimum).toBeLessThan(control.minimum)
  expect(larger.minimum).toBeLessThan(small.minimum)
  expect(larger.hits).toBe(0)
  expect(cross(stone(0.1, 0, 'riprap'), 48, 25, 16).front).toBeGreaterThan(0.09)
  expect(cross(stone(0.39), 48, 25, 16).minimum).toBe(0)
})

test('support survives a rebase and follows the leading wheel in either direction', () => {
  for (const reverse of [false, true]) {
    const a = cross(stone(0.08), 48, 25, 16, 0, reverse)
    const b = cross(stone(0.08, 10000), 10000 * CHUNK + 48, 25, 16, 0, reverse)
    expect(b.hits).toBe(0)
    expect(b.tf).toBeLessThan(b.tr)
    // Different terrain changes tick spacing. Compare at matched absolute
    // tire coordinates for the precision check, not at discrete peak ticks.
    expect(Math.min(a.front, b.front, a.rear, b.rear)).toBeGreaterThan(0.07)
    const near = stone(0.08),
      far = stone(0.08, 10000)
    for (const z of [-48.3, -48, -47.8]) {
      const fz = reverse ? 1 : -1
      expect(far.stoneHeight(25, z - 10000 * CHUNK, 0, fz)).toBeCloseTo(
        near.stoneHeight(25, z, 0, fz),
        9,
      )
    }
  }
})

test('axle height interpolates, stays passive at rest and clears on recovery', () => {
  const r = new Ride(new Road(settings)),
    m = r.state
  const obs = stone(0.08)
  const [front, rear] = geometry[0]
  Object.assign(m, { s: 48 - front, d: 25 })
  r.stoneHeight = (_, x, z, fx, fz) => obs.stoneHeight(x, z, fx, fz)
  const p = new Presentation(r)
  p.beforeStep()
  const ground = r.pose()
  r.tick(idleInput, 0, 0)
  expect(p.sample(step / 2).state.stoneF).toBeCloseTo(0.04)
  expect(r.pose().y - ground.y).toBeCloseTo((0.08 * rear) / (front + rear))
  expect(r.pose().grade - ground.grade).toBeCloseTo(0.08 / (front + rear))
  for (let i = 0; i < 120; i++) r.tick(idleInput, 0, 0)
  expect(m.v).toBe(0)
  expect(m.lift).toBe(0)
  r.recover()
  expect([m.stoneF, m.stoneR]).toEqual([0, 0])
})

test('old scatter records use their standard burial, never a width-only wall', () => {
  const obs = new Obstacles({ index: 0, props: { stones: [[25, 0, -48, 0, 0.65]] } })
  const sample = cross(obs, 48, 25, 16)
  expect(sample.hits).toBe(0)
  expect(sample.front).toBeGreaterThan(0.15)
  expect(sample.rear).toBeGreaterThan(0.15)
})
