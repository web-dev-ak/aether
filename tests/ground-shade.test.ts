import { expect, test } from 'vitest'
import * as T from 'three'
import { GroundShade } from '../src/ground-shade'
import { Canopy } from '../src/canopy'
import type { TerrainTile } from '../src/terrain'
import type { Assets } from '../src/assets'
import { CHUNK } from '../src/road'

test('a post stays anchored through a rebase, cache refresh and route replacement', () => {
  for (const index of [-1, 0, 39067]) {
    const origin = index * CHUNK
    const shade = new GroundShade(),
      group = new T.Group()
    shade.attach(group, {
      index,
      props: { trees: [], stones: [], guardrail: [[0, 0, -255, 0]], lamp: [], chevron: [] },
    } as unknown as TerrainTile)
    const chunks = new Map([[index, group]])
    const pixel = (x: number, z: number) => {
      const uv = shade['origin']
      return shade['pixels'][Math.floor((z - uv.y) * 8 + 256) * 512 + Math.floor((x - uv.x) * 8 + 256)]
    }
    const p = new T.Vector3(0, 0, -255)
    shade.refresh(p, origin, 1, chunks)
    const post = pixel(0.069, -255)
    expect(post).toBeGreaterThan(135)
    expect(pixel(1, -255)).toBe(0)
    const version = shade['texture'].version
    p.z += CHUNK
    shade.refresh(p, origin + CHUNK, 1, chunks)
    expect(pixel(0.069, 1)).toBe(post)
    expect(shade['texture'].version).toBe(version)
    p.z -= 12
    shade.refresh(p, origin + CHUNK, 1, chunks)
    expect(pixel(0.069, 1)).toBe(post)
    expect(shade['texture'].version).toBe(version + 1)
    shade.refresh(p, origin + CHUNK, 2, new Map())
    expect(pixel(0.069, 1)).toBe(0)
  }
})

test('tread shadows respond to chassis roll and independent axle movement', () => {
  const shade = new GroundShade()
  const root = new T.Group(),
    chassis = new T.Group(),
    front = new T.Group(),
    rear = new T.Group()
  root.add(chassis)
  chassis.add(front, rear)
  front.position.set(0, 0.34, -0.785)
  rear.position.set(0, 0.32, 0.76)
  const bike = { root, chassis, front, rear }
  shade.follow(bike)
  expect(shade['wheels'].toArray()).toEqual([0, -0.785, 0, 0.76])
  chassis.rotation.z = -0.48
  front.position.z += 0.013
  shade.follow(bike)
  expect(shade['wheels'].x).toBeCloseTo(0.085 * Math.tan(0.48), 5)
  expect(shade['wheels'].z).toBeCloseTo(shade['wheels'].x, 5)
  expect(shade['wheels'].y).toBeCloseTo(-0.772)
  expect(shade['wheels'].w).toBe(0.76)
})

test('bike switches install one canopy receiver per opaque material and preserve transparent glass', () => {
  const canopy = new Canopy({ textures: {} } as Assets)
  const m = new T.MeshPhysicalMaterial(),
    glass = new T.MeshPhysicalMaterial({ transparent: true })
  canopy.vehicle(m)
  const hook = m.onBeforeCompile
  canopy.vehicle(m)
  expect(m.onBeforeCompile).toBe(hook)
  const base = glass.onBeforeCompile
  canopy.vehicle(glass)
  expect(glass.onBeforeCompile).toBe(base)
})
