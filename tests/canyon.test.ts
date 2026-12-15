import { expect, test } from 'vitest'
import { canyonFloor, canyonSection } from '../src/canyon'
import sections from '../src/colorado-sections.json'
import { defaults } from '../src/config'
import { prepareTerrain } from '../src/terrain'
import { sandstone } from '../src/sandstone'
import { CHUNK, Road } from '../src/road'
import { surfaceGrid } from '../src/ground'

test('Colorado sections preserve both banks and meet continuously at the mirrored edges', () => {
  expect(sections).toHaveLength(256)
  for (const [i, row] of sections.entries()) {
    expect(row).toHaveLength(32)
    expect(row.slice(0, 16)).not.toEqual(row.slice(16))
    for (let j = 0; j < 32; j++)
      if (canyonSection(i, 1 + (j % 16), j >= 16) !== row[j]) throw Error('Changed survey sample')
  }
  for (const row of [-510, -255, 0, 255, 510, 1020]) {
    for (const bank of [true, false]) {
      expect(canyonSection(row - 0.1, 5.4, bank)).toBeCloseTo(canyonSection(row + 0.1, 5.4, bank), 8)
      expect(canyonSection(row, 0, bank)).toBe(0)
    }
  }
})

test('seed selects a survey section even without local noise and leaves space at the road edge', () => {
  const shape = (seed: number) => canyonFloor(seed, () => 0)
  const profile = (seed: number) =>
    Array.from({ length: 128 }, (_, i) => shape(seed)(130, i * 17, 130, true))
  expect(profile(341)).toEqual(profile(341))
  expect(profile(341)).not.toEqual(profile(8442))
  for (const d of [-1, 0, 1, 4, 6]) expect(shape(123)(130, 0, d, true)).toBe(0)
})

test('twenty seeds give distinct bank profiles with gradual shoulders on the open approach', () => {
  const profiles = new Set<string>()
  for (let i = 0; i < 20; i++) {
    const c = { ...defaults, biome: 7, seed: defaults.seed + i * 7919 }
    const road = new Road(c)
    const { ground } = surfaceGrid(c)
    const profile = []
    // Stop before the first bridge cut. Compare heights relative to the road
    // so a change in road grade alone cannot masquerade as a new canyon.
    for (let s = 0; s <= 1024; s += 16) {
      const p = road.at(s)
      for (const side of [-1, 1]) {
        const height = (d: number) => ground(p, side * (c.width / 2 + d)).y - p.y
        for (let d = 1; d <= 6; d++) {
          if (!(Math.abs(height(d) - height(d - 1)) < 0.3))
            throw Error(`Sudden shoulder grade at seed ${c.seed}, station ${s}, offset ${side * d}`)
        }
        profile.push(Math.round(height(125)), Math.round(height(210)))
      }
    }
    expect(profile.every(Number.isFinite)).toBe(true)
    profiles.add(profile.join(','))
  }
  expect(profiles.size).toBe(20)
})

test('red canyon banks retain position and normals through terrain joins in both directions', () => {
  const c = { ...defaults, biome: 7, density: 0.18 }
  const { cols } = surfaceGrid(c)
  const stride = 3 * cols.length
  for (const i of [-3, 0, 20001]) {
    const a = prepareTerrain(c, i).tile,
      b = prepareTerrain(c, i + 1).tile
    expect(a.land.normal!.slice(-stride)).toEqual(b.land.normal!.slice(0, stride))
    expect(
      a.land.pos
        .slice(-stride)
        .every((v, k) => Math.abs(v - b.land.pos[k] + (k % 3 === 2 ? CHUNK : 0)) < 0.00005),
    ).toBe(true)
    expect(a.props.ledges.length).toBeGreaterThan(0)
    expect(a.props.ledges.every((row) => row.every(Number.isFinite) && row[4] > 0 && row[5] > 0)).toBe(
      true,
    )
  }
  expect(prepareTerrain({ ...c, biome: 0 }, 1).tile.props.ledges).toHaveLength(0)
})

test('fractured ledges have valid triangles, normals and texture coordinates', () => {
  const g = sandstone()
  for (const a of Object.values(g.attributes)) {
    expect(a.count).toBe(g.attributes.position.count)
    expect(a.array.every(Number.isFinite)).toBe(true)
  }
  expect(g.attributes.position.count % 3).toBe(0)
  for (let i = 0; i < g.attributes.normal.count; i++) {
    const n = g.attributes.normal
    if (Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) < 0.99) throw Error('Degenerate ledge triangle')
  }
})
