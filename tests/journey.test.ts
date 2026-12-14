import { test, expect, vi } from 'vitest'
import {
  bridge,
  deckOffset,
  defaults,
  galleryOffsets,
  JOURNEY,
  MOOR,
  PLAINS,
  region,
  tunnel,
  WOODS,
} from '../src/config'
import { Road } from '../src/road'
import { Ride, idleInput } from '../src/physics'
import { preferences } from '../src/storage'
import { roadPeriod, waterAt } from '../src/road-water'
import { prepareTerrain } from '../src/terrain'
import { turbine } from '../src/turbine'
import { broadleafGeometry } from '../src/broadleaf'

const c = { ...defaults, biome: JOURNEY }
const stations = [0, 655, 1370, 2110, 2720, 3420, 4390, 5040, 5800, 6640, 7370, 8120]
const route = (seed: number, block: number) =>
  stations.map((s) => region(s + block * 8960, { ...c, seed }))

test('a new profile starts in Journey and existing world selections survive', () => {
  try {
    vi.stubGlobal('localStorage', { getItem: () => null })
    expect(preferences().biome).toBe(JOURNEY)
    for (const biome of [0, 11, PLAINS, WOODS, MOOR]) {
      vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ biome }) })
      expect(preferences().biome).toBe(biome)
    }
  } finally {
    vi.unstubAllGlobals()
  }
})
test('each block visits all 12 landscapes, even after eviction or riding backwards', () => {
  const first = route(c.seed, 0)
  expect(first).toEqual([0, WOODS, PLAINS, 7, 4, 5, 1, 8, 6, 3, 2, MOOR])
  for (const seed of [c.seed, 92, 433, 17]) {
    for (let i = -3; i < 4; i++) {
      const ids = route(seed, i)
      expect(new Set(ids)).toEqual(new Set(first))
      expect(ids[11]).not.toEqual(route(seed, i + 1)[0])
    }
  }
  expect(route(c.seed, 0)).toEqual(first)
  expect(route(92, 0)).not.toEqual(first)
  expect(route(c.seed, 1)).not.toEqual(first)
})
test('analytic bend and grade agree with the mesh alignment through transitions', () => {
  const road = new Road(c),
    e = 0.01
  let worst = 0
  for (let s = -9000; s < 18100; s += 7) {
    const a = road.at(s - e),
      p = road.at(s),
      b = road.at(s + e)
    worst = Math.max(
      worst,
      Math.abs(road.lateral(s) - p.x),
      Math.abs(p.curv - (b.yaw - a.yaw) / (2 * e * p.k)),
      Math.abs(p.grade - (b.y - a.y) / (2 * e * p.k)),
    )
  }
  expect(worst).toBeLessThan(0.000001)
})
test('auto ride can traverse the full itinerary and the following boundary', () => {
  const ride = new Ride(new Road({ ...c, bike: 2, cruise: 102 }))
  ride.state.auto = true
  let maxOffset = 0
  for (let i = 0; i < 75000 && ride.state.s < 9100; i++) {
    ride.tick(idleInput, 0, 0)
    maxOffset = Math.max(maxOffset, Math.abs(ride.state.d))
  }
  expect(ride.state.s).toBeGreaterThanOrEqual(9100)
  expect(maxOffset).toBeLessThan(c.width / 2)
})
test('offset galleries block rain, stay clear of decks and wrap with pavement coordinates', () => {
  const road = new Road(c)
  for (let i = -24; i < 24; i++) {
    const s = 1936 + i * 2240 + galleryOffsets[(i + 24) % 24]
    expect(tunnel(s + roadPeriod)).toBe(true)
    expect(waterAt(road.at(s), s, 0, c.width, 1, 1)).toBe(0)
    expect(Math.abs(deckOffset(s))).toBeGreaterThan(160)
    expect(bridge(s - deckOffset(s) + roadPeriod)).toBe(true)
  }
})
test('open country has a distinct planting density and landmark set', () => {
  const props = (biome: number) => prepareTerrain({ ...c, biome, density: 0.5 }, 2).tile.props
  const plain = props(PLAINS),
    wood = props(WOODS)
  expect(wood.trees.length).toBeGreaterThan(plain.trees.length * 3)
  expect(wood.windmill).toHaveLength(0)
  expect(plain.windmill.length).toBeGreaterThan(0)
})
test('broadleaf meshes are finite and wind farm triangles never span a moving joint', () => {
  const tree = broadleafGeometry()
  tree.computeBoundingBox()
  expect(tree.boundingBox!.max.y).toBeGreaterThan(0.75)
  expect(tree.attributes.position.array.every(Number.isFinite)).toBe(true)
  const farm = turbine({ value: 0 })
  const mask = farm.geometry.attributes.rotor.array
  expect(new Set(mask)).toEqual(new Set([0, 1]))
  for (let i = 0; i < mask.length; i += 3) expect(mask[i] + mask[i + 1] + mask[i + 2]).toBe(3 * mask[i])
})
