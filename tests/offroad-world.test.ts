import * as T from 'three'
import { describe, expect, it } from 'vitest'
import {
  createFreeTerrain, offroadHorizonGeometry, offroadRegions, offroadTileGeometry, offroadTrailX, OffroadWorld,
  OFFROAD_HORIZON, OFFROAD_MAX_TILES, OFFROAD_RADIUS, OFFROAD_STEP, OFFROAD_TILE, sampleOffroadTerrain,
  type OffroadRegion,
} from '../src/offroad-world'

const ids: OffroadRegion[] = [0, 1, 2, 3]
const seed = 9781
const stride = OFFROAD_TILE / OFFROAD_STEP + 1
const triple = (g: T.BufferGeometry, attr: string, i: number) => {
  const a = g.getAttribute(attr)
  return [a.getX(i), a.getY(i), a.getZ(i)]
}

describe('deterministic off-road terrain', () => {
  it('exposes four stable region IDs and different terrain on the same coordinates', () => {
    expect(offroadRegions.map((r) => [r.id, r.name])).toEqual([
      [0, 'Caucasus Steppe'], [1, 'Icelandic Highlands'], [2, 'Patagonian Steppe'], [3, 'Chachuna Valley'],
    ])
    const x = -1451.35, z = 1447.1
    const bases = ids.map((id) => sampleOffroadTerrain(seed, id, x, z))
    expect(new Set(bases.map((g) => g.height)).size).toBe(4)
    expect(new Set(bases.map((g) => g.surface)).size).toBe(4)
    expect(bases).toEqual(ids.map((id) => sampleOffroadTerrain(seed, id, x, z)))
    expect(ids.map((id) => sampleOffroadTerrain(seed + 7, id, x, z))).not.toEqual(bases)
    for (const region of ids) {
      const far = sampleOffroadTerrain(seed, region, -4_051_689.24, 2_771_019.63)
      expect(Object.values(far).filter((v) => typeof v === 'number').every(Number.isFinite)).toBe(true)
    }
  })
  it.each(ids)('anchors the optional trail and gives it a compact physical surface in region %s', (region) => {
    const withTrail = createFreeTerrain({ seed, region })
    const noTrail = createFreeTerrain({ seed, region, trail: false })
    expect(offroadTrailX(seed, region, 0)).toBe(0)
    for (const z of [-9000.13, -299.14, 0, 271.19, 8201.14]) {
      const x = offroadTrailX(seed, region, z)
      const contact = withTrail.sample(x, z)
      expect(contact.trail).toBe(1)
      expect(contact.surface).toBe('hardpack')
      expect(contact.grip).toBeGreaterThan(withTrail.sample(x + 6, z).grip)
      expect(noTrail.sample(x, z).trail).toBe(0)
      expect(noTrail.sample(x, z).surface).toBe(offroadRegions[region].surface)
      expect(withTrail.loose(x, z)).toBeLessThan(noTrail.loose(x, z))
      const heading = Math.atan2((withTrail.trailX(z - 0.02) - withTrail.trailX(z + 0.02)) / 0.04, 1)
      expect(withTrail.trailHeading(x, z)).toBeCloseTo(heading, 7)
      expect(withTrail.sample(x + 8, z)).toEqual(noTrail.sample(x + 8, z))
    }
  })
  it.each(ids)('keeps the optional valley track traversable over 16 km in region %s', (region) => {
    const source = createFreeTerrain({ seed, region, trail: true })
    let largestGrade = 0
    for (let z = -8000.61; z <= 8000; z += 3.7) {
      const x = source.trailX(z)
      const start = source.height(x, z)
      const end = source.height(source.trailX(z + 3), z + 3)
      const grade = Math.abs(end - start) / Math.hypot(3, source.trailX(z + 3) - x)
      largestGrade = Math.max(largestGrade, grade)
    }
    expect(largestGrade).toBeLessThan(0.3)
  })
  it.each(ids)('matches rendered triangles with height and normal in all quadrants, region %s', (region) => {
    const source = createFreeTerrain({ seed, region })
    const mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial())
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 1000)
    for (const [tx, tz] of [[-11, -4], [0, 0], [21, -17], [-5, 12]]) {
      mesh.geometry.dispose()
      mesh.geometry = offroadTileGeometry(source, tx, tz)
      const bx = tx * OFFROAD_TILE, bz = tz * OFFROAD_TILE
      mesh.position.set(bx, 0, bz)
      mesh.updateMatrixWorld()
      for (const [x, z] of [[0.07, 0.11], [1.93, 1.5], [5.56, 32.12], [12.22, 61.91], [95.98, 95.99]]) {
        const point = source.sample(bx + x, bz + z)
        ray.ray.origin.set(bx + x, point.height + 340, bz + z)
        const hit = ray.intersectObject(mesh)[0]
        expect(hit.point.y).toBeCloseTo(point.height, 6)
        expect(-hit.face!.normal.x / hit.face!.normal.y).toBeCloseTo(point.slopeX, 6)
        expect(-hit.face!.normal.z / hit.face!.normal.y).toBeCloseTo(point.slopeZ, 6)
      }
    }
    mesh.geometry.dispose()
    mesh.material.dispose()
  })
  it.each(ids)('shares all four edge vertex/normal/color coordinates, region %s', (region) => {
    const source = createFreeTerrain({ seed, region })
    const center = offroadTileGeometry(source, -7, 9)
    const east = offroadTileGeometry(source, -6, 9), west = offroadTileGeometry(source, -8, 9)
    const south = offroadTileGeometry(source, -7, 10), north = offroadTileGeometry(source, -7, 8)
    const last = stride - 1
    for (let i = 0; i < stride; i++) {
      const pairs: [T.BufferGeometry, number, number][] = [
        [west, i * stride, i * stride + last],
        [east, i * stride + last, i * stride],
        [north, i, last * stride + i],
        [south, last * stride + i, i],
      ]
      for (const [other, a, b] of pairs) for (const attr of ['position', 'normal', 'color']) {
        const lhs = triple(center, attr, a), rhs = triple(other, attr, b)
        expect(attr === 'position' ? lhs[1] : lhs).toEqual(attr === 'position' ? rhs[1] : rhs)
      }
    }
    for (const g of [center, east, west, south, north]) g.dispose()
  })
  it('stitches the far horizon on all four edges and extends beyond the far view distance', () => {
    const field = createFreeTerrain({ seed, region: 1 })
    const horizon = offroadHorizonGeometry(field, -48, 144)
    const edge = (OFFROAD_RADIUS + 0.5) * OFFROAD_TILE
    const part = (2 * OFFROAD_RADIUS + 1) * (stride - 1)
    const positions = horizon.getAttribute('position')
    expect(positions.count).toBeGreaterThan(4 * part)
    expect(Math.abs(positions.getX(positions.count - part))).toBe(OFFROAD_HORIZON)
    for (let i = 0; i < 4 * part; i++) {
      const x = positions.getX(i), z = positions.getZ(i), y = positions.getY(i)
      expect(Math.max(Math.abs(x), Math.abs(z))).toBe(edge)
      expect([x, z].every((a) => a % OFFROAD_STEP === 0)).toBe(true)
      expect(y).toBe(field.height(-48 + x, 144 + z))
    }
    horizon.dispose()
  })
  it('keeps a bounded square, reuses overlap, rebases both axes and disposes stale geometry', () => {
    const world = new OffroadWorld({ seed, region: 2 })
    const center = () => world.group.getObjectByName('Offroad ground 0:0') as T.Mesh<T.BufferGeometry>
    world.stream(4, 12)
    expect(world.tileCount).toBe(OFFROAD_MAX_TILES)
    expect(world.dressingCount).toBe(9)
    expect(world.group.children).toHaveLength(OFFROAD_MAX_TILES + 10)
    const base = center()
    let disposed = false
    base.geometry.addEventListener('dispose', () => { disposed = true })
    world.stream(40, 20, 1024, -2048)
    expect(center()).toBe(base)
    expect(base.position.toArray()).toEqual([-1024, 0, 2048])
    world.stream(OFFROAD_TILE + 5, -2, 44, -888)
    expect(center()).toBe(base)
    expect(world.covers(OFFROAD_TILE + 5, -2)).toBe(true)
    expect(world.group.children).toHaveLength(OFFROAD_MAX_TILES + 10)
    world.stream(-40_801_021, 41_900_047, -40_801_024, 41_900_032)
    expect(disposed).toBe(true)
    expect(center()).toBeUndefined()
    expect(world.covers(-40_801_021, 41_900_047)).toBe(true)
    expect(world.covers(0, 0)).toBe(false)
    expect(world.tileCount).toBe(OFFROAD_MAX_TILES)
    world.dispose()
    expect(world.tileCount).toBe(0)
    expect(world.group.children).toHaveLength(0)
    world.stream(0, 0)
    expect(world.covers(0, 0)).toBe(false)
  })
})
