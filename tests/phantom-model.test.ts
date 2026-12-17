// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { getBounds, NodeIO, type Root } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { Box3, Matrix4, Ray, Triangle, Vector3 } from 'three'

const path = 'public/assets/phantom.glb'
const packed = async () => {
  await MeshoptDecoder.ready
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
    .read(path)
}
test('Phantom preserves its contact points and stays within the detailed fleet asset budget', async () => {
  const root = (await packed()).getRoot()
  const named = (name: string) => root.listNodes().find((node) => node.getName() === name)!
  const expected = [
    ['front', 'slider', [0, 0.314, -0.711]],
    ['rear', 'swing', [0, 0.314, 0.719]],
    ['frontLever', 'steer', [0.176, 1, -0.41]],
    ['clutch', 'steer', [-0.176, 1, -0.41]],
    ['throttle', 'steer', [0.269, 0.987, -0.356]],
    ['rearPedal', undefined, [0.205, 0.356, 0.208]],
    ['shiftPedal', undefined, [-0.205, 0.356, 0.208]],
  ] as const
  for (const [id, parent, point] of expected) {
    expect(named(id).getParentNode()?.getName()).toBe(parent)
    expect(named(id).getWorldTranslation()).toEqual(point.map((v) => expect.closeTo(v, 5)))
  }
  for (const slot of ['front', 'rear']) {
    const bounds = getBounds(named(slot))
    expect(Math.abs(bounds.min[1])).toBeLessThan(0.001)
    expect(Math.abs(bounds.max[1] - 0.628)).toBeLessThan(0.001)
  }
  const lines = named('hydraulics')
  expect(lines.getParentNode()).toBe(named('steer'))
  expect(lines.getMesh()!.listPrimitives()[0].listTargets()).toHaveLength(8)
  const prims = root.listMeshes().flatMap((mesh) => mesh.listPrimitives())
  expect(prims.length).toBeLessThan(100)
  expect(prims.reduce((sum, p) => sum + p.getIndices()!.getCount() / 3, 0)).toBeLessThan(105_000)
  expect(readFileSync(path).length).toBeLessThan(1.5 * 1024 * 1024)
  for (const p of prims) {
    if (['mirror', 'brake', 'led', 'amber'].includes(p.getMaterial()!.getName())) continue
    expect(p.getAttribute('COLOR_0')?.getNormalized()).toBe(true)
  }
})

function meshSurfaces(root: Root) {
  return root.listNodes().flatMap((node) => {
    const bind = new Matrix4().fromArray(node.getWorldMatrix())
    return (node.getMesh()?.listPrimitives() ?? []).map((p) => {
      const position = p.getAttribute('POSITION')!
      const vertices = Array.from({ length: position.getCount() }, (_, i) =>
        new Vector3().fromArray(position.getElement(i, [])).applyMatrix4(bind),
      )
      return {
        name: node.getName(),
        vertices,
        indices: p.getIndices()!.getArray()!,
        bounds: new Box3().setFromPoints(vertices),
        material: p.getMaterial()!.getName(),
      }
    })
  })
}

test('Phantom projector rims, front and rear indicators, and rear emitters remain visible', async () => {
  const surfaces = meshSurfaces((await packed()).getRoot())
  function visible(x: number, y: number, rear = false) {
    const ray = new Ray(
      new Vector3(x / 1000, y / 1000, rear ? 1.5 : -1.5),
      new Vector3(0, 0, rear ? -1 : 1),
    )
    const hit = new Vector3()
    let distance = Infinity
    let surface = ''
    for (const { vertices, indices, bounds, material } of surfaces) {
      if (!ray.intersectsBox(bounds)) continue
      for (let i = 0; i < indices.length; i += 3) {
        if (
          !ray.intersectTriangle(
            vertices[indices[i]],
            vertices[indices[i + 1]],
            vertices[indices[i + 2]],
            false,
            hit,
          )
        )
          continue
        const depth = Math.abs(hit.z - ray.origin.z)
        if (depth < distance) {
          distance = depth
          surface = material
        }
      }
    }
    return surface
  }
  for (const d of [-1, 1]) {
    for (const x of [58, 103]) expect(visible(d * x, 858)).toBe('led')
    expect(visible(d * 58, 876)).toBe('titanium')
    expect(visible(d * 174, 923)).toBe('amber')
    expect(visible(d * 40, 895, true)).toBe('brake')
    expect(visible(d * 46, 902, true)).toBe('brake')
    expect(visible(d * 133, 794, true)).toBe('amber')
  }
})

test('Phantom primaries and belly leave room for the front wheel through fork travel and full lock', async () => {
  const root = (await packed()).getRoot()
  const surfaces = meshSurfaces(root)
  const gap = 0.02
  const cell = 0.03
  const fixed = new Map<string, { tri: Triangle; bounds: Box3 }[]>()
  const bucket = (v: Vector3) => v.toArray().map((x) => Math.floor(x / cell))
  for (const { name, vertices, indices } of surfaces) {
    if (name !== 'bodyShell') continue
    for (let i = 0; i < indices.length; i += 3) {
      const tri = new Triangle(
        vertices[indices[i]],
        vertices[indices[i + 1]],
        vertices[indices[i + 2]],
      )
      const bounds = new Box3().setFromPoints([tri.a, tri.b, tri.c])
      if (bounds.min.z >= -0.25 || bounds.min.y >= 0.83) continue
      bounds.expandByScalar(gap)
      const [x0, y0, z0] = bucket(bounds.min)
      const [x1, y1, z1] = bucket(bounds.max)
      for (let x = x0; x <= x1; x++)
        for (let y = y0; y <= y1; y++)
          for (let z = z0; z <= z1; z++) {
            const k = [x, y, z].join('/')
            const list = fixed.get(k) ?? []
            list.push({ tri, bounds })
            fixed.set(k, list)
          }
    }
  }
  const pivot = new Vector3(
    ...root
      .listNodes()
      .find((n) => n.getName() === 'steer')!
      .getWorldTranslation(),
  )
  const axis = new Vector3(0, Math.cos(0.44), Math.sin(0.44))
  const contact = new Vector3(),
    sample = new Vector3()
  const moving = new Map<string, Vector3>()
  for (const { name, vertices } of surfaces)
    if (name === 'frontShell' || name === 'sliderShell')
      for (const v of vertices)
        if (v.z < -0.23 && v.y > 0.25 && v.y < 0.89)
          moving.set(
            v
              .toArray()
              .map((x) => Math.round(x * 1000))
              .join('/'),
            v,
          )
  expect(fixed.size).toBeGreaterThan(500)
  expect(moving.size).toBeGreaterThan(5000)
  for (const lock of [-0.47, -0.34, -0.17, 0, 0.17, 0.34, 0.47])
    for (const fork of [-0.043, 0, 0.04, 0.078]) {
      const travel = new Vector3(0, fork, fork * 0.46)
      for (const v of moving.values()) {
        sample.copy(v).add(travel).sub(pivot).applyAxisAngle(axis, lock).add(pivot)
        for (const { tri, bounds } of fixed.get(bucket(sample).join('/')) ?? []) {
          if (bounds.containsPoint(sample))
            expect(tri.closestPointToPoint(sample, contact).distanceTo(sample)).toBeGreaterThan(gap)
        }
      }
    }
})
