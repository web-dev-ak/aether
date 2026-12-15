import { test, expect } from 'vitest'
import { defaults } from '../src/config'
import { coastProfile } from '../src/coast'
import { surfaceGrid, waterLevel } from '../src/ground'
import { CHUNK, Road } from '../src/road'
import { prepareTerrain } from '../src/terrain'
import { crag, shoreline } from '../src/pacific'
import sections from '../src/coast-sections.json'

const settings = { ...defaults, biome: 4, density: 0.15 }

test('terrain follows the Big Sur texture centres and reflected survey boundaries', () => {
  expect(sections.length).toBe(512)
  for (let i = 0; i < 512; i++) {
    const row = sections[i]
    expect(row).toHaveLength(16)
    for (const s of [i * 16, (1023 - i) * 16, i * 16 - 32768]) {
      const p = coastProfile(0, s)
      if (p.inland(0) !== row[1] || p.inland(266) !== row[15]) throw Error('Profile alignment at ' + s)
    }
  }
  for (const s of [-8, 8184, 16376]) {
    expect(coastProfile(0, s - 8).point).toBeCloseTo(coastProfile(0, s + 8).point, 9)
  }
})

test('twenty seeded coastlines have distinct inlets, a gradual verge and open water offshore', () => {
  const profiles = new Set<string>()
  for (let i = 0; i < 20; i++) {
    const c = { ...settings, seed: settings.seed + 7919 * i, peaks: i === 0 ? 0 : 1 }
    const { ground } = surfaceGrid(c),
      road = new Road(c)
    const profile = []
    for (let s = 0; s <= 1024; s += 16) {
      const p = road.at(s)
      for (const side of [-1, 1]) {
        const height = (t: number) => ground(p, side * (c.width / 2 + t)).y
        for (let d = 1; d <= 4; d++) {
          if (!(Math.abs(height(d) - height(d - 1)) < 0.3)) throw Error('Rough shoulder at ' + s)
        }
      }
      const y = (offset: number) => ground(p, c.width / 2 + offset).y
      if (!(y(230) < waterLevel(c) && y(600) < waterLevel(c))) throw Error('Island at ' + s)
      profile.push(Math.round(y(31) - p.y), Math.round(y(65) - p.y))
    }
    expect(profile.every(Number.isFinite)).toBe(true)
    profiles.add(profile.join(','))
  }
  expect(profiles.size).toBe(20)
})

test('coast normals, rocky outcrops and surf are stable across streaming boundaries', () => {
  for (const i of [-3, 2, 20001]) {
    const c = { ...settings, quality: i < 0 ? 0 : 2 }
    const a = prepareTerrain(c, i).tile,
      b = prepareTerrain(c, i + 1).tile
    const stride = a.land.pos.length / (a.pavement.pos.length / 6)
    expect(a.land.normal!.slice(-stride)).toEqual(b.land.normal!.slice(0, stride))
    expect(
      a.land.pos
        .slice(-stride)
        .every((v, k) => Math.abs(v - b.land.pos[k] + (k % 3 === 2 ? CHUNK : 0)) < 0.00005),
    ).toBe(true)
    expect(a.hasCoast).toBe(true)
    expect(a.props.crags.length).toBeGreaterThan(0)
    expect(a.props.crags.every((r) => r.every(Number.isFinite) && r[4] > 0 && r[5] > 0)).toBe(true)
    const foam = shoreline(a, waterLevel(c))
    expect(foam.index!.count).toBeGreaterThan(0)
    expect(
      foam.attributes.position.array.every(
        (v, i) => Number.isFinite(v) && (i % 3 !== 1 || v === waterLevel(c)),
      ),
    ).toBe(true)
    expect(foam.index!.array.every((i) => i < foam.attributes.position.count)).toBe(true)
  }
  const other = prepareTerrain({ ...settings, biome: 0 }, 0).tile
  expect(other.hasCoast).toBe(false)
  expect(other.props.crags).toEqual([])
})
test('coastal outcrops keep valid triangles at both detail levels', () => {
  for (const low of [false, true]) {
    const g = crag(low),
      n = g.attributes.normal
    for (const attr of Object.values(g.attributes)) expect(attr.array.every(Number.isFinite)).toBe(true)
    for (let i = 0; i < n.count; i++)
      if (Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) < 0.99) throw Error('Degenerate triangle')
  }
})
