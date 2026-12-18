import { beforeAll, expect, test } from 'vitest'
import { defaults, FJORD } from '../src/config'
import { Ride, idleInput } from '../src/physics'
import { Road, CHUNK } from '../src/road'
import { contactSolver, Obstacles } from '../src/contact'
import { generate } from '../src/terrain'
import { elevation, groundPoint, hasRail, offset, surfaceGrid, waterLevel } from '../src/ground'

let hit: Awaited<ReturnType<typeof contactSolver>>
beforeAll(async () => {
  hit = await contactSolver()
})
function drive(r: Ride, turn: number, gas = 1) {
  const previous = r.state.d
  r.tick({ ...idleInput, turn, gas }, 0, 0)
  return hit(r, previous)
}

test('both shoulders are open with default assist, manual countersteering rejoins the road', () => {
  for (const side of [-1, 1]) {
    const r = new Ride(new Road({ ...defaults }))
    const m = r.state
    m.v = 4
    for (let i = 0; i < 300 && m.d * side < 8; i++) drive(r, side)
    expect(side * m.d).toBeGreaterThan(8)
    expect(r.offRoad).toBe(true)
    expect(r.dirt).toBe(1)
    let excursion = side * m.d
    for (let i = 0; i < 1100 && side * m.d > 3; i++) {
      const facingRoad = side * m.heading < -0.85
      expect(drive(r, facingRoad ? 0 : -side, facingRoad ? 0.87 : 0.25)).toBeFalsy()
      excursion = Math.max(excursion, side * m.d)
    }
    expect(excursion).toBeGreaterThan(10)
    expect(r.offRoad).toBe(false)
    expect(m.v).toBeGreaterThan(0)
    expect(r.collisions).toBe(0)
    expect(m.km).toBeGreaterThan(0.03)
  }
})

test('sparse terrain samples match rendered triangles across quality, seed, origin and hemisphere', () => {
  for (const [index, quality, biome] of [
    [-1, 0, 0],
    [1, 2, 7],
    [10000, 1, FJORD],
  ]) {
    const c = { ...defaults, quality, biome, seed: 222, density: 0.2 }
    const road = new Road(c),
      tile = generate(c, index)
    const { cols, step } = surfaceGrid(c)
    const y = (i: number, j: number) => tile.land.pos[3 * (i * cols.length + j) + 1]
    for (const i of [0, 13, CHUNK / step - 1]) {
      for (let j = 1; j < cols.length; j++) {
        if (Math.min(Math.abs(cols[j]), Math.abs(cols[j - 1])) < c.width * 0.5 + 1.2) continue
        for (const [u, t] of [
          [0.2, 0.4],
          [0.85, 0.75],
        ]) {
          const station = index * CHUNK + (i + t) * step
          const d = (1 - u) * cols[j - 1] + u * cols[j]
          const mesh =
            u + t <= 1
              ? (1 - u - t) * y(i, j - 1) + u * y(i, j) + t * y(i + 1, j - 1)
              : (u + t - 1) * y(i + 1, j) + (1 - u) * y(i + 1, j - 1) + (1 - t) * y(i, j)
          expect(elevation(road, station, d)).toBeCloseTo(mesh, 4)
        }
      }
    }
  }
})
test('lateral travel stays continuous at the outer grid and on tight bends', () => {
  const road = new Road({ ...defaults, bends: 1.6 })
  for (const s of [0, 100, 256, 2560000]) {
    for (const d of [-130, -15.01, -15, 15, 15.01, 54, 130]) {
      const p = road.at(s),
        q = groundPoint(p, d)
      const next = offset(p, d, 0.08, 0.1)
      const v = groundPoint(road.at(next.s), next.d)
      expect(v.x - q.x).toBeCloseTo(0.08 * p.nz + 0.1 * p.nx, 2)
      expect(v.z - q.z).toBeCloseTo(-0.08 * p.nx + 0.1 * p.nz, 2)
    }
  }
})

test('rails and tunnel walls stop crossings on either face, without trapping riders outside', () => {
  const c = { ...defaults }
  expect(hasRail(c, 15, 1)).toBe(false)
  expect(hasRail(c, 15, -1)).toBe(false)
  expect(hasRail({ ...c, biome: FJORD }, 15, 1)).toBe(true)
  for (const side of [-1, 1]) {
    for (const s of [1190, 1936]) {
      const r = new Ride(new Road(c))
      const barrier = side * (c.width / 2 + (s === 1936 ? 1.2 : 0.65))
      r.state.s = s
      r.state.v = 28
      r.state.heading = side * 0.65
      const facing = r.state.heading
      r.state.d = barrier + side * 0.24
      hit(r, barrier - side * 0.44)
      expect(side * (r.state.d - barrier)).toBeLessThan(0)
      expect(r.collisions).toBe(1)
      expect(r.state.heading).toBe(facing)
      expect(r.state.v).toBeGreaterThan(0)
      expect(r.state.v).toBeLessThan(28)
      expect(r.state.v * Math.sin(facing) + r.state.side * Math.cos(facing)).toBeCloseTo(0, 10)
    }
    const r = new Ride(new Road(c))
    const barrier = side * (c.width / 2 + 0.65)
    r.state.s = 1936
    r.state.d = side * 11
    hit(r, r.state.d)
    expect(r.state.d).toBe(side * 11)
    r.state.s = 1190
    r.state.d = barrier - side * 0.15
    hit(r, barrier + side * 0.38)
    expect(side * (r.state.d - barrier)).toBeGreaterThan(0)
  }
})

test('a head-on tree hit stops the bike without turning it after a world rebase', () => {
  const r = new Ride(new Road({ ...defaults, bends: 0 }))
  const m = r.state
  Object.assign(m, { s: 2560001, d: 27, v: 10 })
  const q = groundPoint(r.road.at(m.s), m.d)
  const obstacles = new Obstacles({
    index: 10000,
    props: {
      trees: [[q.x, 0, q.z + 2560000 - 0.3, 0, 12]],
      stones: [],
      chalet: [],
      lamp: [],
      chevron: [],
    },
  })
  obstacles.resolve(r)
  expect(r.collisions).toBe(1)
  expect(m.s).toBeLessThan(2560001)
  expect(r.offRoad).toBe(true)
  expect(m.v).toBe(0)
  expect(m.heading).toBe(0)
})
test('water and manual recovery keep the station and odometer and clear wheel speeds', () => {
  const r = new Ride(new Road({ ...defaults, biome: FJORD }))
  Object.assign(r.state, { s: 50, d: 45, km: 7.82, v: 18 })
  expect(elevation(r.road, 50, 45)).toBeLessThan(waterLevel(r.c))
  expect(hit(r, 45)).toBe(true)
  expect(r.state).toMatchObject({ s: 50, d: r.c.width / 4, v: 0, km: 7.82, heading: 0 })
  r.state.d = -18
  r.recover()
  expect(r.state).toMatchObject({ s: 50, d: r.c.width / 4, v: 0, km: 7.82 })
})
