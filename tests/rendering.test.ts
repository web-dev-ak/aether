import { expect, test } from 'vitest'
import * as T from 'three'
import { Range } from '../src/range'
import { Chain } from '../src/chain'
import { defaults } from '../src/config'
import { geometry } from '../src/physics'
import { Road } from '../src/road'
import { growGrass, prepareTerrain } from '../src/terrain'
import { runTerrainJob } from '../src/terrain-jobs'

test('one worker transfer preserves grass triangles, atlas flags and linear HDR colors', () => {
  for (const biome of [0, 3, 7]) {
    const { plan } = prepareTerrain({ ...defaults, biome, density: 0.25 }, 0)
    const reference = growGrass(plan)
    const { result, transfer } = runTerrainJob({ i: 0, version: 1, plan })
    expect(transfer).toHaveLength(1)
    const detail = structuredClone(result.detail!, { transfer })
    const { pos, col, uv, idx } = detail.grass
    expect(detail.grassStarts).toEqual(reference.grassStarts)
    expect(pos.buffer === col.buffer && uv.buffer === idx.buffer && uv.buffer === col.buffer).toBe(
      true,
    )
    expect(pos.length).toBeGreaterThan(0)
    expect(pos.every((x, i) => x === reference.grass.pos[i])).toBe(true)
    expect(idx.every((x, i) => x === reference.grass.idx[i])).toBe(true)
    expect(uv.every((x, i) => x === reference.grass.uv[i])).toBe(true)
    expect(col.every((x, i) => Math.abs((x * 4) / 65535 - reference.grass.col[i]) < 0.000031)).toBe(
      true,
    )
    expect(pos.buffer.byteLength).toBe(20 * (pos.length / 3) + idx.byteLength)
  }
})

test('one mountain batch covers both view directions across rebases and LOD changes', () => {
  const peaks = new Range({}, defaults)
  const camera = new T.PerspectiveCamera(61, 1.8, 0.15, 8500)
  const batch = peaks.batch
  expect(peaks.children).toEqual([batch])
  for (const origin of [-1280, -256, 0, 256, 1024, 32768]) {
    for (const low of [false, true]) {
      camera.position.set(0, 4, -100)
      peaks.update(origin, camera, low, 1.36, 0)
      const offsets = batch.material.uniforms.offsets.value
      for (const yaw of [0, Math.PI, Math.PI / 2, -Math.PI / 2, 0]) {
        camera.rotation.y = yaw
        camera.updateMatrixWorld()
        peaks.prepare(camera)
        expect(batch.material.uniforms.offsets.value).toBe(offsets)
        expect(batch.geometry).toBe(low ? peaks.coarse : peaks.fine)
        const actual = new Set<string>()
        for (let i = 0; i < batch.count; i++) actual.add(offsets[2 * i] + '/' + offsets[2 * i + 1])
        expect(actual.size).toBe(batch.count)
        expect(batch.count).toBeLessThan(peaks.tiles.filter((t) => t.visible).length)
        const frustum = new T.Frustum().setFromProjectionMatrix(
          new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
        )
        let required = 0
        for (const { position, visible } of peaks.tiles) {
          const key = position.x + '/' + position.z
          if (actual.has(key)) expect(visible).toBe(true)
          if (!visible) continue
          const centre = position.clone().add(peaks.position)
          for (const y of [0, 500, 2100]) {
            centre.y = y
            if (!frustum.containsPoint(centre)) continue
            required++
            expect(actual.has(key)).toBe(true)
          }
        }
        expect(required).toBeGreaterThan(0)
      }
    }
  }
})

test('a full sprocket pitch cycles all eight chain poses without fresh matrix uploads', () => {
  const link = new T.Group()
  link.add(new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()))
  const chain = new Chain(link)
  const swing = new T.Group()
  const meshes = chain.group.children as T.InstancedMesh[]
  for (let bike = 0; bike < geometry.length; bike++) {
    chain.select(bike, swing)
    const versions = meshes.map((m) => m.instanceMatrix.version)
    const poses = new Set<number>()
    for (let i = -1; i <= 8; i++) {
      chain.update(((i + 0.3) * 2 * Math.PI) / (8 * 38))
      const visible = meshes.filter((m) => m.visible)
      expect(visible).toEqual([meshes[(8 + i) % 8]])
      const mesh = visible[0]
      poses.add(mesh.instanceMatrix.array[14])
      expect(mesh.count).toBeLessThanOrEqual(mesh.instanceMatrix.count)
      expect(mesh.instanceMatrix.array.every(Number.isFinite)).toBe(true)
    }
    expect(poses.size).toBe(8)
    expect(meshes.map((m) => m.instanceMatrix.version)).toEqual(versions)
  }
})

test('minimap samples match the full road profile', () => {
  const road = new Road({ ...defaults })
  for (let i = -960; i < 960; i += 6) expect(road.lateral(i)).toBe(road.at(i).x)
})
