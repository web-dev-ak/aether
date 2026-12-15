import { expect, test } from 'vitest'
import * as T from 'three'
import { defaults, PLAINS, WOODS, MOOR } from '../src/config'
import { Obstacles } from '../src/contact'
import { FirStand } from '../src/fir'
import { detailRadius } from '../src/foliage'
import { groundPoint } from '../src/ground'
import { Ride } from '../src/physics'
import { Road } from '../src/road'
import { prepareTerrain } from '../src/terrain'

test('understory is deterministic, regional and clear of open fields', () => {
  const layout = (biome: number) => prepareTerrain({ ...defaults, biome }, 2).tile.props
  const wood = layout(WOODS).shrubs
  expect(wood.length).toBeGreaterThan(25)
  expect(layout(WOODS).shrubs).toEqual(wood)
  expect(layout(PLAINS).shrubs).toHaveLength(0)
  const moor = layout(MOOR).shrubs
  expect(moor.length).toBeGreaterThan(0)
  expect(moor.length).toBeLessThan(wood.length)
  expect(wood.every((row) => row.every(Number.isFinite))).toBe(true)
})

test('crossing shrubs off road does not trigger the trunk collider', () => {
  const ride = new Ride(new Road({ ...defaults, biome: WOODS }))
  Object.assign(ride.state, { s: 587, d: 8, v: 12 })
  const p = groundPoint(ride.road.at(587), 8)
  const row = [p.x, 0, p.z + 512, 0, 1, WOODS, 0, 0, 1]
  const before = { ...ride.state }
  new Obstacles({ index: 2, props: { shrubs: [row] } }).resolve(ride)
  expect(ride.state).toEqual(before)
  expect(ride.collisions).toBe(0)
  new Obstacles({ index: 2, props: { trees: [row] } }).resolve(ride)
  expect(ride.collisions).toBe(1)
  expect(ride.state.v).toBeLessThan(before.v)
})

test('close detail follows height, quality changes and rebasing without a stale tree list', () => {
  const u = { value: 0 }
  const stand = new FirStand(new T.Texture(), u, u, u, { value: 60 }, true)
  const group = new T.Group()
  const grove = new T.InstancedMesh(new T.PlaneGeometry(), new T.MeshBasicMaterial(), 3)
  grove.name = 'grove'
  group.add(grove)
  for (const [i, h, z] of [
    [0, 1, -245],
    [1, 1, -213],
    [2, 12, -202],
  ]) {
    grove.setMatrixAt(i, new T.Matrix4().makeScale(1, h, 1).setPosition(0, 0, z))
    grove.setColorAt(i, new T.Color())
  }
  const chunks = new Map([[0, group]])
  expect(detailRadius(1, 60)).toBeLessThan(detailRadius(12, 60))
  expect(detailRadius(1, 0)).toBe(0)
  for (const origin of [0, 256]) {
    const eye = new T.Vector3(0, 0, origin - 255)
    group.position.z = origin
    stand.update(chunks, origin, 1, eye, 42)
    expect(stand.count).toBe(1)
    stand.update(chunks, origin, 1, eye, 60)
    expect(stand.count).toBe(2)
    expect(stand.instanceMatrix.array[30]).toBe(origin - 202)
  }
})
