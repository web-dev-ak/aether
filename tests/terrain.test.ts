import { test, expect } from 'vitest'
import { defaults, fjordRide } from '../src/config'
import { generate } from '../src/terrain'
import { CHUNK } from '../src/road'
test('shared border positions and terrain normals survive rebasing', () => {
  for (const k of [0, 4, 14, 3907]) {
    const config = { ...defaults, biome: 10, density: 0.25 }
    const a = generate(config, k),
      b = generate(config, k + 1)
    const rows = CHUNK / 2 + 1
    for (const label of ['land', 'pavement', 'gravel'] as const) {
      const n = b[label].pos.length / rows,
        l = a[label].pos.slice(-n),
        r = b[label].pos.slice(0, n)
      for (let j = 0; j < n; j++)
        expect(Math.abs(l[j] - r[j] + (j % 3 === 2 ? CHUNK : 0))).toBeLessThan(0.00005)
    }
    const stride = a.land.normal!.length / rows
    expect(a.land.normal!.slice(-stride)).toEqual(b.land.normal!.slice(0, stride))
  }
})
test('repeatable terrain and vegetation at negative and large stations', () => {
  for (const n of [-1, 10000]) {
    const c = { ...defaults, quality: 0, density: 0.25 }
    const a = generate(c, n),
      b = generate(c, n)
    expect(a.grassStarts).toHaveLength(CHUNK / 4 + 1)
    expect(a.grassStarts[0]).toBe(0)
    expect(a.grassStarts.at(-1)).toBe(a.grass.idx.length)
    expect(a.grassStarts.every((n, i) => n % 3 === 0 && (!i || n >= a.grassStarts[i - 1]))).toBe(true)
    expect(a.props.trees).toEqual(b.props.trees)
    expect(a.land.pos).toEqual(b.land.pos)
    expect(a.props.trees.length).toBeGreaterThan(10)
  }
})
test('fjord water stays below the ride and the tunnel hillside ends before open water', () => {
  const c = { ...defaults, ...fjordRide, density: 0.25 }
  for (const i of [-2, 0, 7, 8]) {
    const t = generate(c, i)
    const rows = CHUNK / 2 + 1,
      stride = t.land.pos.length / rows
    const lake = -3.2 - c.hills * 8.65
    for (let j = 0; j < rows; j++) {
      expect(t.land.pos[(j + 1) * stride - 2]).toBeLessThan(lake)
      expect(t.pavement.pos[j * 6 + 1]).toBeGreaterThan(lake)
    }
    expect(t.land.normal!.every(Number.isFinite)).toBe(true)
  }
})
