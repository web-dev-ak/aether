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
  for (const biome of [0, 3, 7, 8]) {
    const { plan } = prepareTerrain({ ...defaults, biome, density: biome === 3 ? 1.5 : 0.25 }, 0)
    const reference = growGrass(plan)
    const { result, transfer } = runTerrainJob({ i: 0, version: 1, plan })
    expect(transfer).toHaveLength(1)
    const detail = structuredClone(result.detail!, { transfer })
    expect(detail.grassStarts).toEqual(reference.grassStarts)
    expect(detail.strips).toHaveLength(16)
    const buffer = detail.strips[0].pos.buffer
    let base = 0,
      bytes = 0,
      row = 0
    for (const { pos, col, uv, idx, first, end } of detail.strips) {
      expect(first).toBe(row)
      expect([pos, col, uv, idx].every((a) => a.buffer === buffer)).toBe(true)
      expect(idx).toBeInstanceOf(Uint16Array)
      const start = reference.grassStarts[first]
      expect(idx.length).toBe(reference.grassStarts[end] - start)
      expect(
        idx.every((x, i) => x < pos.length / 3 && x + base === reference.grass.idx[start + i]),
      ).toBe(true)
      expect(pos.every((x, i) => x === reference.grass.pos[3 * base + i])).toBe(true)
      expect(uv.every((x, i) => x === reference.grass.uv[2 * base + i])).toBe(true)
      expect(
        col.every(
          (x, i) => Math.abs((x * 4) / 65535 - reference.grass.col[3 * base + i]) < 0.000031,
        ),
      ).toBe(true)
      base += pos.length / 3
      bytes += idx.byteLength
      row = end
    }
    expect(row).toBe(reference.grassStarts.length - 1)
    if (biome === 8) expect(base).toBe(0)
    else expect(base).toBeGreaterThan(0)
    expect(base * 3).toBe(reference.grass.pos.length)
    expect(bytes).toBe(2 * reference.grass.idx.length)
    expect(buffer.byteLength).toBe(20 * base + bytes)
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
        let previous = -1
        for (let i = 0; i < batch.count; i++) {
          const x = offsets[2 * i]
          const z = offsets[2 * i + 1]
          const distance =
            (x - camera.position.x) ** 2 + (z + peaks.position.z - camera.position.z) ** 2
          if (distance < previous) throw Error('Mountain patch drawn ahead of a closer patch')
          previous = distance
          actual.add(x + '/' + z)
        }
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
