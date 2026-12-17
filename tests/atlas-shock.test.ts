// @vitest-environment node
import { expect, test } from 'vitest'
import { NodeIO, type Node } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import * as T from 'three'
import { defaults } from '../src/config'
import { Machine } from '../src/machine'
import { Ride } from '../src/physics'
import { Road } from '../src/road'

const atlas = process.env.AETHER_ATLAS_SHOCK_ASSET ?? 'public/assets/atlas.glb'
const metre = 1000
const nominalLength = 0.282
const faces = [-1, 1] as const

function surface(node: Node, local = true) {
  const toLocal = new T.Matrix4()
  if (local) toLocal.fromArray(node.getWorldMatrix()).invert()
  const triangles: { triangle: T.Triangle; material: string }[] = []
  node.traverse((child) => {
    const transform = toLocal
      .clone()
      .multiply(new T.Matrix4().fromArray(child.getWorldMatrix()))
    for (const part of child.getMesh()?.listPrimitives() ?? []) {
      const pos = part.getAttribute('POSITION')!
      const points = Array.from({ length: pos.getCount() }, (_, i) =>
        new T.Vector3()
          .fromArray(pos.getElement(i, []))
          .applyMatrix4(transform),
      )
      const index = part.getIndices()!.getArray()!
      for (let i = 0; i < index.length; i += 3) {
        triangles.push({
          triangle: new T.Triangle(
            points[index[i]],
            points[index[i + 1]],
            points[index[i + 2]],
          ),
          material: part.getMaterial()!.getName(),
        })
      }
    }
  })
  return triangles
}

function pick(
  surfaces: ReturnType<typeof surface>,
  origin: T.Vector3,
  direction: T.Vector3,
) {
  const ray = new T.Ray(origin, direction)
  const hit = new T.Vector3()
  let depth = Infinity
  let material = ''
  for (const {
    triangle: { a, b, c },
    material: name,
  } of surfaces) {
    if (
      ray.intersectTriangle(a, b, c, false, hit) &&
      origin.distanceTo(hit) < depth
    ) {
      depth = origin.distanceTo(hit)
      material = name
    }
  }
  return { depth, material }
}

// Check structural contact using actual edge/surface intersections. Only
// consider the outer arms of the new crossmember (away from its eye and bolt)
// and metal on the existing frame/swingarm so painted trim cannot satisfy it.
function railContacts(mount: Node, carrier: Node) {
  const metal = new Set(['metal', 'frame', 'titanium', 'alloy'])
  const edges = new T.Ray()
  const hit = new T.Vector3()
  const envelope = (node: Node) =>
    surface(node, false)
      .filter(({ material }) => metal.has(material))
      .map(({ triangle: { a, b, c } }) => {
        const vertices = [a, b, c] as const
        return { vertices, bounds: new T.Box3().setFromPoints([...vertices]) }
      })
  function crosses(
    edge: readonly T.Vector3[],
    face: readonly [T.Vector3, T.Vector3, T.Vector3],
  ) {
    for (let i = 0; i < 3; i++) {
      const a = edge[i],
        b = edge[(i + 1) % 3]
      const length = a.distanceTo(b)
      if (!length) continue
      edges.origin.copy(a)
      edges.direction.copy(b).sub(a).divideScalar(length)
      if (
        edges.intersectTriangle(...face, false, hit) &&
        a.distanceTo(hit) <= length + 0.000001
      )
        return true
    }
    return false
  }
  const rail = envelope(carrier)
  const bridge = envelope(mount)
  return faces.map((side) => {
    let contacts = 0
    for (const a of bridge.filter(({ vertices }) =>
      vertices.some((v) => side * v.x > 0.09),
    )) {
      for (const b of rail) {
        if (
          a.bounds.intersectsBox(b.bounds) &&
          (crosses(a.vertices, b.vertices) || crosses(b.vertices, a.vertices))
        )
          contacts++
      }
    }
    return contacts
  })
}

// Reconstruct the glTF node graph without WebGL or unrelated bike textures.
// Machine still receives the packed transforms, including quantization nodes.
function object(source: Node) {
  const group = new T.Group()
  group.name = source.getName()
  group.position.fromArray(source.getTranslation())
  group.quaternion.fromArray(source.getRotation())
  group.scale.fromArray(source.getScale())
  group.userData = source.getExtras()
  for (const part of source.getMesh()?.listPrimitives() ?? []) {
    const material = new T.MeshStandardMaterial()
    material.name = part.getMaterial()!.getName()
    group.add(new T.Mesh(new T.BufferGeometry(), material))
  }
  for (const child of source.listChildren()) group.add(object(child))
  return group
}

function machineFixture(scene: T.Group) {
  const settings = { ...structuredClone(defaults), bike: 2, panniers: false }
  const chassis = new T.Group()
  const root = new T.Group().add(chassis)
  const rig: Machine = Object.assign(Object.create(Machine.prototype), {
    assets: { models: { atlas: scene } },
    canopy: { vehicle() {} },
    c: settings,
    root,
    chassis,
    rider: new T.Group(),
    chain: { group: new T.Group(), select() {}, update() {} },
    dash: { width: 520, height: 260 },
    screen: new T.Mesh(
      new T.PlaneGeometry(),
      new T.MeshBasicMaterial({ map: new T.Texture() }),
    ),
    wide: new T.PlaneGeometry(),
    headlight: new T.SpotLight(),
    mount: 0,
    shockPoint: new T.Vector3(),
  })
  rig.select()
  const ride = new Ride(new Road(settings))
  return { rig, ride }
}

test('Atlas packed rear shock has cross-bolted mounts and follows both pins through travel', async () => {
  await MeshoptDecoder.ready
  const doc = await new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
    .read(atlas)
  const root = doc.getRoot()
  const find = (name: string) => {
    const matching = root.listNodes().filter((node) => node.getName() === name)
    expect(matching, name).toHaveLength(1)
    return matching[0]
  }
  const upper = find('shockUpper')
  const lower = find('shockLower')
  const facesMm: Record<string, number[]> = {}
  const railIntersections: Record<string, number[]> = {}
  for (const [mount, parent] of [
    [upper, 'body'],
    [lower, 'swing'],
  ] as const) {
    const name = mount.getName()
    expect(mount.getParentNode()?.getName()).toBe(parent)
    const shell = find(name + 'Shell')
    expect(shell.getParentNode()).toBe(mount)
    expect(shell.getMesh()?.listPrimitives().length).toBeGreaterThan(0)
    railIntersections[name] = railContacts(mount, find(parent + 'Shell'))
    for (const count of railIntersections[name])
      expect(count, name + ' rail join').toBeGreaterThan(0)
    const triangles = surface(mount)
    // The baseline had open rings. A visible pin head must occupy the actual
    // center from both sides and the pin itself must continue through the eye.
    facesMm[name] = faces.map((side) => {
      const { depth, material } = pick(
        triangles,
        new T.Vector3(side * 0.1, 0, 0),
        new T.Vector3(-side, 0, 0),
      )
      const span = (0.1 - depth) * metre
      expect(span, name + ' pin face').toBeGreaterThan(20)
      expect(['metal', 'titanium', 'alloy']).toContain(material)
      const rim = pick(
        triangles,
        new T.Vector3(side * 0.1, 0.007, 0),
        new T.Vector3(-side, 0, 0),
      )
      expect(rim.material, name + ' exposed pin head').toBe('metal')
      return span
    })
    for (const x of [-0.014, 0, 0.014]) {
      const { depth } = pick(
        triangles,
        new T.Vector3(x, 0, 0),
        new T.Vector3(0, 1, 0),
      )
      expect(depth, name + ' continuous pin center at ' + x).toBeGreaterThan(
        0.004,
      )
      expect(depth, name + ' continuous pin center at ' + x).toBeLessThan(0.012)
    }
  }

  const scene = new T.Group().add(
    ...(root.getDefaultScene() ?? root.listScenes()[0])
      .listChildren()
      .map(object),
  )
  const { rig, ride } = machineFixture(scene)
  const worldUpper = scene.getObjectByName(upper.getName())!
  const worldLower = scene.getObjectByName(lower.getName())!
  let upperError = 0
  let lowerError = 0
  let previousLength = Infinity
  let minLength = Infinity
  let maxLength = 0
  const pose = (mm: number, park = false) => {
    ride.state.shock = mm / metre
    const dt = park ? 0.125 : 0
    rig.clock = -dt
    rig.update(ride, 0, dt, park, true, false, 0)
    rig.root.updateMatrixWorld(true)
    const top = worldUpper.getWorldPosition(new T.Vector3())
    const bottom = worldLower.getWorldPosition(new T.Vector3())
    upperError = Math.max(
      upperError,
      top.distanceTo(rig.damper.getWorldPosition(new T.Vector3())),
    )
    lowerError = Math.max(
      lowerError,
      bottom.distanceTo(
        rig.damper.localToWorld(new T.Vector3(0, -nominalLength, 0)),
      ),
    )
    return bottom.distanceTo(top)
  }
  const damperShell = rig.damper.getObjectByName('damperShell')!
  const shellParent = damperShell.parent
  pose(68)
  rig.select()
  expect(damperShell.parent).toBe(shellParent)
  pose(0, true)
  expect(rig.stand.visible).toBe(true)
  // Match the rear-state clamp in Ride (front has a different range).
  for (let mm = -38; mm <= 68; mm++) {
    const length = pose(mm)
    expect(length).toBeLessThan(previousLength + 1e-9)
    previousLength = length
    maxLength = Math.max(maxLength, length)
    minLength = Math.min(minLength, length)
    for (const mount of [worldUpper, worldLower]) {
      const scale = mount.getWorldScale(new T.Vector3())
      expect(
        scale.toArray().every((component) => Math.abs(component - 1) < 0.0001),
      ).toBe(true)
    }
  }
  expect(maxLength - minLength).toBeGreaterThan(0.025)
  expect(upperError * metre).toBeLessThan(0.2)
  expect(lowerError * metre).toBeLessThan(0.2)
  if (process.env.AETHER_ATLAS_SHOCK_REPORT)
    console.log(
      JSON.stringify({
        rearRangeMm: [-38, 68],
        travelPoses: 107,
        parkedCheck: true,
        reselectCheck: true,
        facesMm,
        railIntersections,
        upperErrorMm: upperError * metre,
        lowerErrorMm: lowerError * metre,
        lengthMm: [minLength * metre, maxLength * metre],
      }),
    )
})
