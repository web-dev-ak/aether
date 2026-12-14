import * as T from 'three'
import { expect, test, vi } from 'vitest'
import type { Machine } from '../src/machine'
import { Mirrors } from '../src/mirrors'

test('a mirror pair follows its two mounts, uses disjoint crops and restores the main scene', () => {
  const mirrors = new Mirrors(),
    scene = new T.Scene()
  const mount = new T.Group()
  const g = new T.BufferGeometry()
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [-0.44, 1, -0.5, -0.3, 1.1, -0.5, 0.3, 1, -0.5, 0.44, 1.1, -0.5],
      3,
    ),
  )
  const material = new T.MeshStandardMaterial()
  const glass = new T.Mesh(g, material)
  mount.add(glass)
  const bike = { rider: new T.Group(), model: mount, reflector: glass } as unknown as Machine
  bike.rider.visible = false
  mount.position.set(5, 0, -250)
  const crops: number[] = []
  const renderer = {
    shadowMap: { autoUpdate: true },
    getRenderTarget: () => null,
    setRenderTarget: vi.fn(),
    render: vi.fn(() => {
      expect(mount.visible).toBe(false)
      crops.push(mirrors.buffer.scissor.x)
    }),
  } as unknown as T.WebGLRenderer
  const draw = (t: number, on = true) => mirrors.draw(t, on, bike, scene, renderer)
  draw(0)
  const [left, right] = mirrors.cameras
  expect(left.position.x).toBeCloseTo(4.63)
  expect(right.position.x).toBeCloseTo(5.37)
  expect(left.getWorldDirection(new T.Vector3()).x).toBeLessThan(0)
  expect(right.getWorldDirection(new T.Vector3()).x).toBeGreaterThan(0)
  const u = g.getAttribute('uv')
  expect(u.getX(0)).toBeLessThan(0.5)
  expect(u.getX(3)).toBeGreaterThan(0.5)
  expect(u.getX(0)).toBeGreaterThan(u.getX(1))
  expect(u.getX(2)).toBeGreaterThan(u.getX(3))
  mount.position.z += 256
  draw(20)
  draw(35)
  draw(70)
  expect(crops).toEqual([0, 256, 0, 256])
  expect(right.position.z).toBeCloseTo(5.5)
  expect(left.position.z).toBeCloseTo(5.5)
  expect(mount.visible).toBe(true)
  expect(bike.rider.visible).toBe(false)
  expect(renderer.shadowMap.autoUpdate).toBe(true)
  draw(90, false)
  expect(glass.material).toBe(material)
  draw(100)
  expect(crops).toHaveLength(6)
})
