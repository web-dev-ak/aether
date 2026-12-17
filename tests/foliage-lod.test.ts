import * as T from 'three'
import { expect, it } from 'vitest'
import { FirStand } from '../src/fir'

it('keeps far impostors available for unadmitted trees in dense woodland', () => {
  const amount = 820
  const leaf = new T.Texture()
  const reach = { value: 60 }
  const stand = new FirStand(leaf, { value: 0 }, { value: 0 }, { value: 0 }, reach, false, leaf)
  const group = new T.Group()
  const geo = new T.BufferGeometry()
  const active = new T.InstancedBufferAttribute(new Float32Array(amount), 1)
  geo.setAttribute('detailActive', active)
  const batch = new T.InstancedMesh(geo, new T.MeshBasicMaterial(), amount)
  batch.name = 'trees'
  const matrix = new T.Matrix4()
  const color = new T.Color()
  for (let i = 0; i < amount; i++) {
    matrix.makeScale(4, 4, 4).setPosition(2 + i % 8, 0, -39 - (i % 13))
    batch.setMatrixAt(i, matrix)
    batch.setColorAt(i, color)
  }
  group.add(batch)
  const chunks = new Map([[0, group]])
  const camera = new T.Vector3(0, 3, -32)
  stand.update(chunks, 0, 0, camera, 60)
  expect(stand.count).toBe(768)
  expect(Array.from(active.array).filter(Boolean)).toHaveLength(768)
  expect(Array.from(active.array).filter((x) => x === 0)).toHaveLength(52)
  stand.update(chunks, 0, 1, camera, 0)
  expect(stand.visible).toBe(false)
  expect(active.array.every((x) => x === 0)).toBe(true)
  stand.update(chunks, 0, 2, new T.Vector3(999, 3, -32), 60)
  expect(stand.count).toBe(0)
  expect(active.array.every((x) => x === 0)).toBe(true)
})
