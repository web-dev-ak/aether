import { test, expect } from 'vitest'
import { crag, cragBatches, cragCount } from '../src/pacific'
import { Obstacles } from '../src/contact'
import { defaults } from '../src/config'
import { CHUNK, Road } from '../src/road'
import { prepareTerrain } from '../src/terrain'
import { Ride } from '../src/physics'

test('crag families retain matching crowns and closed, non-degenerate faces in both resolutions', () => {
  const fingerprints = new Set<string>()
  for (let variant = 0; variant < cragCount; variant++) {
    const full = new Set<string>()
    for (const low of [false, true]) {
      const g = crag(low, variant)
      const pos = g.attributes.position,
        n = g.attributes.normal
      const edges = new Map<string, number>()
      const key = (i: number) => [pos.getX(i), pos.getY(i), pos.getZ(i)].join(',')
      const points = new Set<string>()
      for (let i = 0; i < pos.count; i++) {
        const a = key(i),
          b = key(i % 3 === 2 ? i - 2 : i + 1)
        if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.999)) throw Error('Invalid face')
        if (low && !full.has(a)) throw Error('LOD vertex drift')
        if (!low) full.add(a)
        points.add(a)
        const edge = a < b ? a + '|' + b : b + '|' + a
        edges.set(edge, (edges.get(edge) ?? 0) + 1)
      }
      expect([...edges.values()].every((n) => n === 2)).toBe(true)
      expect(pos.count / 3).toBeLessThanOrEqual(low ? 126 : 266)
      if (low) {
        expect(points.size).toBeLessThan(full.size)
        fingerprints.add([...points].join(';'))
      }
    }
  }
  expect(fingerprints.size).toBe(cragCount)
})

test('seeded rock batches draw every instance exactly once and keep the shoulder open', () => {
  const variants = new Set<number>()
  for (const biome of [1, 4])
    for (const index of [-2, 0, 1, 5, 10000]) {
      const c = { ...defaults, biome, density: 0.1, bends: 0 }
      const rows = prepareTerrain(c, index).tile.props.crags
      const groups = cragBatches(c.seed, index, rows)
      expect(groups).toEqual(cragBatches(c.seed, index, rows))
      expect(groups.length).toBeLessThanOrEqual(3)
      const assigned = groups.flatMap((batch) => batch.instances)
      expect(assigned.length).toBe(rows.length)
      expect(new Set(assigned).size).toBe(rows.length)
      for (const { variant, instances } of groups) {
        if (instances.length) variants.add(variant)
        const pos = crag(false, variant).attributes.position
        for (const [x, , , yaw, r, , aspect] of instances) {
          let clearance = Infinity
          for (let i = 0; i < pos.count; i++) {
            const dx = r * (pos.getX(i) * Math.cos(yaw) + pos.getZ(i) * aspect * Math.sin(yaw))
            clearance = Math.min(clearance, Math.abs(x + dx) - c.width / 2)
          }
          if (clearance < 3.5) throw Error('Crag inside verge at ' + index + ' clearance ' + clearance)
        }
      }
    }
  expect(variants.size).toBeGreaterThan(6)
})

test('rock collision follows the long axis after rotation and an origin change', () => {
  const road = new Road({ ...defaults, bends: 0 })
  for (const index of [-3, 10000])
    for (const aspect of [0.55, 1.15])
      for (const yaw of [0, Math.PI / 2]) {
        const s = index * CHUNK + 22
        const obstacle = new Obstacles({
          index,
          props: { crags: [[23, 0, -22, yaw, 6, 4, aspect, 0.5]] },
        })
        const rx = 0.32 + 6 * 0.81 * (yaw === 0 ? 1 : aspect)
        for (const side of [-1, 1])
          for (const margin of [-0.04, 0.04]) {
            const r = new Ride(road)
            const d = 23 + side * (rx + margin)
            Object.assign(r.state, { s, d, v: 8 })
            obstacle.resolve(r)
            if (margin > 0) expect(r.state.d).toBe(d)
            else expect((r.state.d - d) * side).toBeGreaterThan(0.04)
          }
      }
})
