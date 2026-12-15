import { expect, test } from 'vitest'
import { defaults, JOURNEY, MOOR, PLAINS, WOODS } from '../src/config'
import { Obstacles } from '../src/contact'
import { Ride } from '../src/physics'
import { CHUNK, Road, point } from '../src/road'
import { prepareTerrain, packGrass } from '../src/terrain'

const c = { ...defaults, biome: JOURNEY, quality: 2, seed: 8347291 }
test('the same fallen trunks block the same places on both detailed settings', () => {
  const { tile } = prepareTerrain(c, 2)
  const medium = prepareTerrain({ ...c, quality: 1 }, 2).tile
  expect(tile.falls.length).toBeGreaterThan(0)
  expect(medium.falls).toEqual(tile.falls)
  expect(medium.timber.idx.length).toBeLessThan(tile.timber.idx.length)
  for (const [x, , z, x1, , z1, r] of tile.falls) {
    const dx = x1 - x,
      dz = z1 - z
    for (const tree of tile.props.trees) {
      const u = tree[0] - x,
        v = tree[2] - z
      const t = Math.max(0, Math.min(1, (dx * u + dz * v) / (dx * dx + dz * dz)))
      if (Math.hypot(u - dx * t, v - dz * t) < r + tree[4] * 0.033 + 0.13)
        throw Error('Tree intersects fallen trunk')
    }
  }
})

test('timber strips have finite matched attributes and complete triangles across origin changes', () => {
  for (const index of [-1, 2, 39067]) {
    const {
      tile: { timber: g, timberStarts, land },
    } = prepareTerrain({ ...c, biome: WOODS, density: 0.65 }, index)
    expect(g.pos.length).toBeGreaterThan(0)
    expect(g.pos.length).toBe(g.normal!.length)
    expect(g.pos.length).toBe(g.col.length)
    expect(g.pos.length * 2).toBe(g.uv.length * 3)
    expect(land.verge.length * 3).toBe(land.pos.length * 2)
    expect([g.pos, g.normal!, g.col, g.uv, land.verge].every((a) => a.every(Number.isFinite))).toBe(true)
    expect(g.idx.every((i) => i < g.pos.length / 3)).toBe(true)
    expect(timberStarts[0]).toBe(0)
    expect(timberStarts.at(-1)).toBe(g.idx.length)
    expect(timberStarts.every((n, i) => n % 3 === 0 && (!i || n >= timberStarts[i - 1]))).toBe(true)
  }
})
test('the length of a log is solid but the open verge beside it remains rideable', () => {
  const road = new Road({ ...c, biome: WOODS })
  for (const index of [-2, 2, 39067]) {
    const s = index * CHUNK + 54
    const a = point(road.at(s), 6)
    const b = point(road.at(s), 10)
    const log = new Obstacles({
      index,
      props: {},
      falls: [[a.x, 0, a.z + index * CHUNK, b.x, 0, b.z + index * CHUNK, 0.29]],
    })
    const ride = new Ride(road)
    // Sample each rounded end 2 cm outside and inside its contact radius.
    const radius = 0.32 + 0.29 * 0.83
    for (const side of [-1, 1]) {
      for (const margin of [0.02, -0.02]) {
        const probe = new Ride(road)
        const d = 8 + side * (2 + radius + margin)
        Object.assign(probe.state, { s, d, v: 12 })
        const before = { ...probe.state }
        log.resolve(probe)
        if (margin > 0) expect(probe.state).toEqual(before)
        else expect(side * (probe.state.d - d)).toBeGreaterThan(0.02)
      }
    }
    Object.assign(ride.state, { s: s - 0.16, d: 8, v: 12 })
    log.resolve(ride)
    expect(ride.collisions).toBe(1)
    expect(ride.state.v).toBeLessThan(12)
  }
})
test('regional shapes stay in the packed grass stream and respect density and quality', () => {
  for (const [biome, uv] of [
    [7, -4],
    [2, -4],
    [PLAINS, -5],
    [MOOR, -5],
    [5, -6],
  ]) {
    const { tile, plan } = prepareTerrain({ ...c, biome, density: 0.35 }, 2)
    if ([7, PLAINS, MOOR].includes(biome)) expect(tile.timber.idx.length).toBe(0)
    const { strips } = packGrass(plan)
    expect(strips.some((s) => s.uv.includes(uv))).toBe(true)
  }
  for (const settings of [{ quality: 0 }, { density: 0 }]) {
    const { tile, plan } = prepareTerrain({ ...c, ...settings }, 2)
    expect(tile.falls).toEqual([])
    expect(tile.timber.idx).toHaveLength(0)
    expect(packGrass(plan).strips.every((s) => s.uv.every((u) => u > -4))).toBe(true)
  }
})
