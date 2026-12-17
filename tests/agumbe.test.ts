import { expect, test } from 'vitest'
import { defaults, JOURNEY, coverage, scenery } from '../src/config'
import { agumbePhase, agumbeSection } from '../src/agumbe'
import sections from '../src/agumbe-sections.json'
import { CHUNK, Road } from '../src/road'
import { elevation, surfaceGrid } from '../src/ground'
import { MeshData, packGrass, prepareTerrain } from '../src/terrain'
import { regionalPlant } from '../src/verge'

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

test('gully forms vary by shelter without adding roots, draw ranges or mesh budget', () => {
  const x = 9,
    y = 8,
    z = -357
  const shape = (runoff: number, chance = 0.07) => {
    const mesh = new MeshData()
    const planted = regionalPlant(mesh, x, y, z, 0.55, 1.7, 0.74, 2, 0, chance, runoff)
    return { mesh, planted }
  }
  const silhouettes = new Set<number>()
  for (const moisture of [0, 0.43, 0.9]) {
    const { mesh, planted } = shape(moisture)
    expect(planted).toBe(true)
    silhouettes.add(mesh.idx.length)
    const count = mesh.pos.length / 3
    expect(count).toBeLessThanOrEqual(72)
    expect(mesh.idx.length / 3).toBeLessThanOrEqual(72)
    expect(mesh.idx.every((index) => index >= 0 && index < count)).toBe(true)
    expect(mesh.uv.length).toBe(count * 2)
    expect(mesh.col.length).toBe(count * 3)
    expect(mesh.uv.filter((_, i) => i % 2 === 0).every((u) => u === -4)).toBe(true)
    expect(mesh.pos.every(Number.isFinite)).toBe(true)
    expect(
      mesh.pos.some(
        (value, i) =>
          i % 3 === 0 &&
          Math.abs(value - x) < 0.02 &&
          mesh.pos[i + 1] <= y &&
          Math.abs(mesh.pos[i + 2] - z) < 0.02 &&
          mesh.uv[(i / 3) * 2 + 1] === 0,
      ),
    ).toBe(true)
    expect(shape(moisture, 0.15).planted).toBe(false)
  }
  expect(silhouettes.size).toBe(3)
})

test('Agumbe packs deterministic understory at negative and positive chunk origins', () => {
  for (const index of [-1, 2]) {
    const c = { ...defaults, biome: 2, quality: 2, density: 0.35 }
    const { plan } = prepareTerrain(c, index)
    const packed = packGrass(plan)
    expect(packed.strips.length).toBe(CHUNK / 16)
    expect(packed.strips.some((strip) => strip.uv.includes(-4))).toBe(true)
    expect(packed.grassStarts[0]).toBe(0)
    expect(packed.grassStarts.at(-1)).toBe(
      packed.strips.reduce((total, strip) => total + strip.idx.length, 0),
    )
    for (const strip of packed.strips) {
      expect(strip.idx).toBeInstanceOf(Uint16Array)
      expect(strip.idx.every((i) => i < strip.pos.length / 3)).toBe(true)
    }
    expect(packGrass(plan)).toEqual(packed)
  }
})
