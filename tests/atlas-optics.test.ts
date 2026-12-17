// @vitest-environment node
import { expect, test } from 'vitest'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { Matrix4, Ray, Vector3 } from 'three'

test('Atlas projector rims, turn signals and tail lights are visible on the packed bike', async () => {
  await MeshoptDecoder.ready
  const doc = await new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
    .read('public/assets/atlas.glb')

  // Cast into the actual quantized meshes. Checking for a material alone missed
  // the lower fairing occluding the bottom of each projector on the original.
  const surfaces = doc
    .getRoot()
    .listNodes()
    .flatMap((node) => {
      const transform = new Matrix4().fromArray(node.getWorldMatrix())
      return (
        node
          .getMesh()
          ?.listPrimitives()
          .map((p) => {
            const position = p.getAttribute('POSITION')!
            const points = Array.from({ length: position.getCount() }, (_, i) =>
              new Vector3().fromArray(position.getElement(i, [])).applyMatrix4(transform),
            )
            return {
              points,
              indices: p.getIndices()!.getArray()!,
              name: node.getName() + '/' + p.getMaterial()!.getName(),
            }
          }) ?? []
      )
    })

  // Probe locations in the same mm units as the bike drawings.
  function visible(x: number, y: number, rear = false) {
    const ray = new Ray(
      new Vector3(x / 1000, y / 1000, rear ? 1.5 : -1.5),
      new Vector3(0, 0, rear ? -1 : 1),
    )
    const hit = new Vector3()
    let nearest = Infinity
    let surface = ''
    for (const { points, indices, name } of surfaces) {
      for (let i = 0; i < indices.length; i += 3) {
        if (
          !ray.intersectTriangle(
            points[indices[i]],
            points[indices[i + 1]],
            points[indices[i + 2]],
            false,
            hit,
          )
        )
          continue
        const depth = Math.abs(hit.z - ray.origin.z)
        if (depth < nearest) {
          nearest = depth
          surface = name
        }
      }
    }
    return surface
  }

  for (const d of [-1, 1]) {
    const x = d * 83
    expect(visible(x, 935)).toBe('bodyShell/led')
    for (let i = 0; i < 12; i++) {
      const theta = ((i + 0.5) * Math.PI) / 6
      expect(visible(x + 30 * Math.cos(theta), 935 + 30 * Math.sin(theta))).toBe(
        'bodyShell/titanium',
      )
    }
    expect(visible(d * 236, 933)).toBe('bodyShell/amber')
    expect(visible(d * 175, 751, true)).toBe('bodyShell/amber')
    for (const diode of [19, 32, 45, 58, 71]) {
      expect(visible(d * diode, 829, true)).toBe('bodyShell/brake')
    }
    // Luggage reflectors leave with the cases; the powered lamps never do.
    const luggage = d < 0 ? 'leftCaseShell' : 'rightCaseShell'
    for (const reflector of [342, 396]) {
      expect(visible(d * reflector, 683, true)).toBe(luggage + '/lensRed')
    }
  }
})
