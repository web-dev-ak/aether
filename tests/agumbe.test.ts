import { expect, test } from 'vitest'
import { defaults, JOURNEY, coverage, scenery } from '../src/config'
import { agumbePhase, agumbeSection } from '../src/agumbe'
import sections from '../src/agumbe-sections.json'
import { CHUNK, Road } from '../src/road'
import { elevation, surfaceGrid } from '../src/ground'
import { prepareTerrain } from '../src/terrain'

test('Agumbe transects follow the mirrored texture in both directions across origin wraps', () => {
  const seed = defaults.seed
  expect(sections.length).toBe(512)
  for (const [i, row] of sections.entries()) {
    expect(row.length).toBe(17)
    for (const station of [i, 1023 - i, i - 2048]) {
      const profile = agumbeSection(seed, (station - agumbePhase(seed)) * 16)
      for (let j = 0; j <= 16; j++)
        if (profile.bank(Math.abs(j - 8) * 42, j > 8) !== row[j] - row[8])
          throw Error('Bad transect ' + i)
    }
  }
})

test('twenty seeds preserve both shoulders with distinct escarpments and drainage', () => {
  const profiles = new Set<string>()
  for (let i = 0; i < 20; i++) {
    const c = { ...defaults, seed: defaults.seed + i * 7919, biome: 2, width: i % 2 ? 6 : 11 }
    const road = new Road(c),
      { ground } = surfaceGrid(c)
    const profile = []
    for (let s = 0; s <= 1024; s += 16) {
      const p = road.at(s)
      for (const side of [-1, 1]) {
        const at = (edge: number) => ground(p, side * (c.width * 0.5 + edge)).y
        for (let edge = 1; edge <= 3; edge++)
          if (!(Math.abs(at(edge) - at(edge - 1)) < 0.32)) throw Error('Shoulder at ' + s)
        profile.push(Math.round(at(42)), Math.round(10 * agumbeSection(c.seed, s).runoff))
      }
    }
    profiles.add(profile.join(','))
  }
  expect(profiles.size).toBe(20)
})

test('Ghats forest and Journey blends share the wheel mesh at chunk edges', () => {
  const journey = { ...defaults, biome: JOURNEY }
  const join = Array.from({ length: 35 }, (_, i) => i).find((i) => {
    const weight = coverage(scenery(i * CHUNK, journey), 2)
    return weight > 0 && weight < 1
  })
  expect(join).toBeDefined()
  for (const [biome, i, quality] of [
    [2, -1, 0],
    [2, 1, 2],
    [JOURNEY, join!, 2],
  ]) {
    const c = { ...defaults, biome, quality, density: 0.3 }
    const { cols, step } = surfaceGrid(c),
      road = new Road(c)
    const a = prepareTerrain(c, i - 1).tile,
      b = prepareTerrain(c, i).tile
    const stride = cols.length * 3
    expect(a.land.normal!.slice(-stride)).toEqual(b.land.normal!.slice(0, stride))
    for (let j = 0; j < CHUNK / step; j += 8)
      for (const d of [-49, -13, 13, 82, 166]) {
        expect(elevation(road, i * CHUNK + j * step, d)).toBeCloseTo(
          b.land.pos[j * stride + 3 * cols.indexOf(d) + 1],
          4,
        )
      }
    if (biome === 2) {
      expect(b.props.chalet).toHaveLength(0)
      expect(b.props.trees.length).toBeGreaterThan(0)
      expect(b.props.trees.every((row) => row[5] === 2 && row.every(Number.isFinite))).toBe(true)
    }
  }
})
