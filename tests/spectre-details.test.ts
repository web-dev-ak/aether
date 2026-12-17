// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { NodeIO, type Document } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { Matrix4, Ray, Vector3 } from 'three'

const path = 'public/assets/spectre.glb'
async function read() {
  await MeshoptDecoder.ready
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
    .read(path)
}

function hitModel(doc: Document, ray: Ray, ignored: string[] = []) {
  const hit = new Vector3()
  let nearest = Infinity,
    name = '',
    place = new Vector3()
  for (const node of doc.getRoot().listNodes()) {
    const matrix = new Matrix4().fromArray(node.getWorldMatrix())
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const material = p.getMaterial()!.getName()
      if (ignored.includes(material)) continue
      const pos = p.getAttribute('POSITION')!
      const points = Array.from({ length: pos.getCount() }, (_, i) =>
        new Vector3().fromArray(pos.getElement(i, [])).applyMatrix4(matrix),
      )
      const ids = p.getIndices()!.getArray()!
      for (let i = 0; i < ids.length; i += 3) {
        if (
          !ray.intersectTriangle(points[ids[i]], points[ids[i + 1]], points[ids[i + 2]], false, hit)
        )
          continue
        const distance = ray.origin.distanceTo(hit)
        if (distance < nearest) {
          nearest = distance
          name = node.getName() + '/' + material
          place.copy(hit)
        }
      }
    }
  }
  return { nearest, name, place }
}

test('the Spectre has visible twin projectors, running lights, a functional recess and both stop lamps', async () => {
  const doc = await read()
  const face = (x: number, y: number, rear = false) =>
    hitModel(
      doc,
      new Ray(new Vector3(x / 1000, y / 1000, rear ? 1.6 : -1.6), new Vector3(0, 0, rear ? -1 : 1)),
    )
  for (const d of [-1, 1]) {
    expect(face(d * 110, 848).name).toBe('bodyShell/led')
    expect(face(d * 110, 832).name).toBe('bodyShell/metal')
    expect(face(d * 94, 871).name).toBe('bodyShell/led')
    expect(face(d * 49, 902, true).name).toBe('bodyShell/brake')
  }
  const throat = face(0, 826),
    mouth = face(66, 834)
  expect(throat.name).toBe('bodyShell/tread')
  expect(mouth.name).toBe('bodyShell/carbon')
  expect(throat.place.z - mouth.place.z).toBeGreaterThan(0.04)
})

test('the windscreen frame does not cut across the live cockpit instrument', async () => {
  const doc = await read()
  const shield = doc
    .getRoot()
    .listMaterials()
    .find((m) => m.getName() === 'shield')!
  expect(shield.getAlphaMode()).toBe('BLEND')
  expect(shield.getBaseColorFactor()[3]).toBeCloseTo(0.32, 2)
  // Neutral eye and actual Machine display plane. Sample the screen just
  // inside the bezel, where the old windscreen bead occluded the readout.
  const eye = new Vector3(0, 1.337, 0.105)
  for (const x of [-0.073, 0, 0.073]) {
    for (const y of [-0.035, 0, 0.035]) {
      const point = new Vector3(x, 1.055 + Math.cos(-0.66) * y, -0.506 + Math.sin(-0.66) * y)
      const ray = new Ray(eye, point.clone().sub(eye).normalize())
      const hit = hitModel(doc, ray, ['shield'])
      expect(hit.nearest, hit.name).toBeGreaterThanOrEqual(eye.distanceTo(point) - 0.0015)
    }
  }
})

test('the Spectre retains its lean and control mounts and fits the detailed-bike budget', async () => {
  const doc = await read()
  const nodes = doc.getRoot().listNodes()
  const node = (name: string) => nodes.find((n) => n.getName() === name)!
  expect(node('front').getWorldTranslation()[2]).toBeCloseTo(-0.735, 3)
  expect(node('rear').getWorldTranslation()[2]).toBeCloseTo(0.73, 3)
  expect(node('slider').getParentNode()).toBe(node('steer'))
  expect(node('throttle').getParentNode()).toBe(node('steer'))
  expect(node('rearPedal').getWorldTranslation()).toEqual([0.205, 0.356, 0.208])
  expect(node('shiftPedal').getWorldTranslation()).toEqual([-0.205, 0.356, 0.208])
  expect(
    node('bodyShell')
      .getMesh()!
      .listPrimitives()
      .some((p) => p.getMaterial()!.getName() === 'mirror'),
  ).toBe(true)
  const primitives = doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
  const triangleCount = primitives.reduce((total, p) => total + p.getIndices()!.getCount() / 3, 0)
  expect(triangleCount).toBeLessThan(110000)
  expect(readFileSync(path).byteLength).toBeLessThan(2 * 1024 * 1024)
  for (const p of primitives) {
    if (['shield', 'mirror', 'brake', 'led', 'amber'].includes(p.getMaterial()!.getName())) continue
    expect(p.getAttribute('COLOR_0')?.getNormalized()).toBe(true)
  }
})
