// @vitest-environment node
import { expect, test } from 'vitest'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { Matrix4, Ray, Vector3 } from 'three'

async function reader(id: 'vortex' | 'nomad') {
  await MeshoptDecoder.ready
  const document = await new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
    .read('public/assets/' + id + '.glb')

  const surfaces = document
    .getRoot()
    .listNodes()
    .flatMap((node) => {
      const bind = new Matrix4().fromArray(node.getWorldMatrix())
      return (
        node
          .getMesh()
          ?.listPrimitives()
          .map((p) => {
            const pos = p.getAttribute('POSITION')!
            const points = Array.from({ length: pos.getCount() }, (_, i) =>
              new Vector3().fromArray(pos.getElement(i, [])).applyMatrix4(bind),
            )
            return {
              points,
              indices: p.getIndices()!.getArray()!,
              name: node.getName() + '/' + p.getMaterial()!.getName(),
            }
          }) ?? []
      )
    })

  // CAD millimetres converted to the runtime datum. Query the first visible
  // surface, not just whether an emissive material exists in the mesh.
  return (x: number, y: number, rear = false) => {
    const ray = new Ray(
      new Vector3(x / 1000, y / 1000, rear ? 1.5 : -1.5),
      new Vector3(0, 0, rear ? -1 : 1),
    )
    const point = new Vector3()
    let min = Infinity
    let name = ''
    for (const surface of surfaces) {
      const { points, indices } = surface
      for (let i = 0; i < indices.length; i += 3) {
        if (
          !ray.intersectTriangle(
            points[indices[i]],
            points[indices[i + 1]],
            points[indices[i + 2]],
            false,
            point,
          )
        )
          continue
        const depth = Math.abs(point.z - ray.origin.z)
        if (depth < min) {
          min = depth
          name = surface.name
        }
      }
    }
    return name
  }
}

test('both recessed beams in each Vortex housing and both tail banks face the road', async () => {
  const visible = await reader('vortex')
  for (const d of [-1, 1]) {
    expect(visible(d * 122, 864)).toBe('bodyShell/led')
    expect(visible(d * 148, 870)).toBe('bodyShell/led')
    expect(visible(d * 14, 917, true)).toBe('bodyShell/brake')
    expect(visible(d * 49, 927, true)).toBe('bodyShell/brake')
  }
})

test('Nomad keeps its round, steering-mounted lamp and open three-point turn signals', async () => {
  const visible = await reader('nomad')
  expect(visible(0, 847)).toBe('steerShell/led')
  expect(visible(0, 908)).toBe('steerShell/led')
  for (const d of [-1, 1]) {
    expect(visible(d * 89, 876)).toBe('steerShell/led')
    expect(visible(d * 182, 799.5)).toBe('steerShell/amber')
    expect(visible(d * 186.4, 807.6)).toBe('steerShell/amber')
    expect(visible(d * 177.6, 807.6)).toBe('steerShell/amber')
    expect(visible(d * 182, 804)).not.toMatch(/amber/)
    expect(visible(d * 128, 695.5, true)).toBe('bodyShell/amber')
  }
})
