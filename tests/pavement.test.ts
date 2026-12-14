import { test, expect } from 'vitest'
import { defaults } from '../src/config'
import { CHUNK, Road } from '../src/road'
import { cells, depressionAt, depressions, roadPeriod, waterAt } from '../src/road-water'
import { prepareTerrain } from '../src/terrain'
import { idleInput, Ride } from '../src/physics'

test('asphalt, edge stones, drainage and normals join across tile and phase boundaries', () => {
  for (const quality of [0, 2])
    for (const index of [-1, 0, roadPeriod / CHUNK - 1, 3907]) {
      const c = { ...defaults, quality, density: 0.25 }
      const { pavement: a, gravel: b } = prepareTerrain(c, index).tile
      const next = prepareTerrain(c, index + 1).tile.pavement
      expect(a.normal!.slice(-6)).toEqual(next.normal!.slice(0, 6))
      for (let i = 0; i < 6; i++) {
        const delta = a.col[a.col.length - 6 + i] - next.col[i]
        expect(i % 3 === 0 ? delta % roadPeriod : delta).toBeCloseTo(0, 6)
      }
      for (let i = 0; i < a.pos.length / 3; i++) {
        const stone = 4 * Math.floor(i / 2) + 1 + (i % 2)
        for (let j = 0; j < 3; j++) expect(a.pos[i * 3 + j]).toBe(b.pos[stone * 3 + j])
        for (let j = 0; j < 2; j++) expect(2 * a.uv[i * 2 + j]).toBe(b.uv[stone * 2 + j])
      }
    }
})

test('water field samples texel centres and wraps smoothly across the route origin', () => {
  const x = 153 / cells,
    y = 192 / cells
  expect(depressionAt(0.5 * y, 0.5 * x)).toBeCloseTo(depressions[0] / 255, 7)
  expect(depressionAt(-0.5 * y, -0.5 * x)).toBeCloseTo(depressions.at(-1)! / 255, 7)
  expect(depressionAt(0, 0)).toBeCloseTo(
    (depressions[0] + depressions[cells - 1] + depressions.at(-1)! + depressions.at(-cells)!) / 1020,
    7,
  )
  expect(depressionAt(roadPeriod - 0.001, 2)).toBeCloseTo(depressionAt(-0.001, 2), 7)
})

test('water varies per axle on wet pavement, fades at portals and resets on dry roads', () => {
  const road = new Road({ ...defaults, surface: 0 }),
    ride = new Ride(road)
  const p = road.at(1858)
  const sample = (s: number) => waterAt(p, s, 1, 8, 0.55, 1)
  expect(sample(1852)).toBeGreaterThan(sample(1858))
  expect(sample(1858)).toBeGreaterThan(0)
  expect(sample(1864)).toBe(0)
  expect(sample(1936)).toBe(0)
  expect(waterAt(p, 1936, 18, 8, 0.55, 0)).toBe(0.55)
  ride.state.s = 252
  ride.tick(idleInput, 0.55, 0)
  expect(ride.state.waterF).toBeGreaterThan(0.3)
  expect(ride.state.waterR).toBeGreaterThan(0.3)
  expect(ride.state.waterF).not.toBeCloseTo(ride.state.waterR, 4)
  ride.tick(idleInput, 0, 0)
  expect(ride.state.waterF + ride.state.waterR).toBe(0)
})
