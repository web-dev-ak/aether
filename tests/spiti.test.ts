import { test, expect } from 'vitest'
import { defaults, JOURNEY } from '../src/config'
import { CHUNK, Road } from '../src/road'
import { surfaceGrid, elevation, waterLevel } from '../src/ground'
import { prepareTerrain } from '../src/terrain'
import { spitiSection } from '../src/spiti'
import sections from '../src/spiti-sections.json'

const settings = { ...defaults, biome: 1, density: 0.15 }

test('Spiti sample centres and both banks align with the mirrored survey rows', () => {
  expect(sections.length).toBe(512)
  for (const [i, row] of sections.entries()) {
    expect(row.length).toBe(33)
    expect(row[0]).toBeGreaterThan(0)
    for (const station of [i * 16, (1023 - i) * 16, i * 16 - 32768]) {
      const section = spitiSection(0, station)
      for (let j = 1; j <= 32; j++) {
        if (section.bank((((j - 1) % 16) + 1) * 27, j > 16) !== row[j])
          throw Error('Bank sample mismatch at ' + station)
      }
    }
  }
  for (const station of [-8, 8184, 16376]) {
    const a = spitiSection(0, station - 12),
      b = spitiSection(0, station + 12)
    expect(a.width).toBeCloseTo(b.width, 8)
    expect(a.bank(145, true)).toBeCloseTo(b.bank(145, true), 8)
  }
})

test('twenty seeds have distinct open shoulders and a river on the shelf side', () => {
  const profiles = new Set<string>()
  for (let i = 0; i < 20; i++) {
    const c = { ...settings, seed: settings.seed + i * 7919, peaks: i === 0 ? 0 : 1 }
    const road = new Road(c),
      { ground, cols } = surfaceGrid(c)
    const right = cols.filter((d) => d > 35 && d < 310)
    const samples = []
    for (let s = 0; s <= 1024; s += 16) {
      const p = road.at(s)
      for (const side of [-1, 1]) {
        const at = (d: number) => ground(p, side * (c.width * 0.5 + d)).y
        for (let t = 1; t <= 5; t++) {
          if (!(Math.abs(at(t) - at(t - 1)) < 0.3)) throw Error('Shoulder discontinuity at ' + s)
        }
      }
      const river = right.filter((d) => ground(p, d).y < waterLevel(c))
      if (!river.length) throw Error('Dry river at ' + s + ' on seed ' + c.seed)
      samples.push(river[0], river.at(-1))
    }
    profiles.add(samples.join(','))
  }
  expect(profiles.size).toBe(20)
})

test('terrain seams and wheel contacts survive Spiti rebases and Journey transitions', () => {
  for (const i of [-2, 2, 14, 16, 18, 20001]) {
    const c = { ...settings, biome: i >= 14 && i <= 18 ? JOURNEY : 1, quality: i < 0 ? 0 : 2 }
    const { cols, step } = surfaceGrid(c),
      road = new Road(c)
    const a = prepareTerrain(c, i).tile,
      b = prepareTerrain(c, i + 1).tile
    const stride = cols.length * 3
    expect(a.land.normal!.slice(-stride)).toEqual(b.land.normal!.slice(0, stride))
    expect(
      a.land.pos
        .slice(-stride)
        .every((v, k) => Math.abs(v - b.land.pos[k] + (k % 3 === 2 ? CHUNK : 0)) < 0.00005),
    ).toBe(true)
    for (let r = 0; r < CHUNK / step; r += 8) {
      const s = i * CHUNK + r * step
      for (const d of [-49, 13, 82, 166]) {
        const height = a.land.pos[r * stride + 3 * cols.indexOf(d) + 1]
        expect(elevation(road, s, d)).toBeCloseTo(height, 4)
      }
    }
    if (c.biome === 1) {
      expect(a.props.trees).toHaveLength(0)
      expect(a.props.crags.every((row) => row.every(Number.isFinite))).toBe(true)
    }
  }
})
