// @vitest-environment node
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { test, expect } from 'vitest'
import { NodeIO, Primitive, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { Box3, Matrix4, Triangle, Vector3 } from 'three'
import atlasCockpit from '../src/atlas-cockpit.json'
import { bikes } from '../src/config'
import { geometry, rollingRadius } from '../src/physics'
test('GLBs keep axle centres, moving hierarchies, materials, and metre scale', async () => {
  await MeshoptDecoder.ready
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  for (const [bikeIndex, bike] of bikes.entries()) {
    const path = 'public/assets/' + bike.id + '.glb'
    const d = await io.read(path)
    const root = d.getRoot()
    const nodes = root.listNodes()
    const node = (name: string) => {
      const matches = nodes.filter((n) => n.getName() === name)
      expect(matches, bike.id + ' ' + name).toHaveLength(1)
      return matches[0]
    }
    const scene = root.getDefaultScene() ?? root.listScenes()[0]
    const [front, rear] = geometry[bikeIndex]
    for (const [slot, z, parent] of [
      ['front', -front, 'slider'],
      ['rear', rear, 'swing'],
    ] as const) {
      const n = node(slot)
      const pos = n.getWorldTranslation(),
        box = getBounds(n)
      expect(n.getParentNode()).toBe(node(parent))
      expect(pos).toEqual([0, rollingRadius, z].map((x) => expect.closeTo(x, 4)))
      expect((box.max[2] + box.min[2]) * 0.5).toBeCloseTo(pos[2], 2)
      expect(Math.abs(box.min[1])).toBeLessThan(0.01)
    }
    for (const [slot, at, children] of [
      ['steer', [0, 0.907, -0.431], ['slider', 'frontLever', 'clutch']],
      ['swing', [0, 0.428, 0.136], ['rear']],
      ['damper', [0, 0.6828, 0.25265], []],
      ['stand', [-0.175, 0.353, 0.143], []],
    ] as const) {
      const moving = node(slot)
      expect(scene.listChildren()).toContain(moving)
      expect(moving.getWorldTranslation()).toEqual(at.map((x) => expect.closeTo(x, 4)))
      expect(moving.listChildren()).toEqual(expect.arrayContaining(children.map(node)))
    }
    const controlOffset = bike.id === 'atlas' ? atlasCockpit.controlOffsetMm / 1000 : 0
    for (const [side, slot] of [
      [1, 'frontLever'],
      [-1, 'clutch'],
    ] as const) {
      const lever = node(slot)
      expect(lever.getParentNode()).toBe(node('steer'))
      expect(lever.getWorldTranslation()).toEqual(
        [side * (0.176 + controlOffset), bike.bar, -0.41].map((x) => expect.closeTo(x, 4)),
      )
    }
    for (const slot of [
      'front',
      'rear',
      'steer',
      'slider',
      'swing',
      'damper',
      'stand',
      'clutch',
      'frontLever',
    ]) {
      // Machine animates these pivots; they cannot be empty or baked into a sibling.
      expect(node(slot + 'Shell').getParentNode()).toBe(node(slot))
      expect(
        node(slot + 'Shell')
          .getMesh()
          ?.listPrimitives().length,
      ).toBeGreaterThan(0)
    }
    const materials = root.listMaterials().map((m) => m.getName())
    for (const mat of ['paint', 'rubber', 'led', 'metal', 'brake', 'mirror'])
      expect(materials).toContain(mat)
    const primitives = root.listMeshes().flatMap((m) => m.listPrimitives())
    const indexedTriangles = primitives.map((p) => {
      expect(p.getMode(), bike.id).toBe(Primitive.Mode.TRIANGLES)
      const count = p.getIndices()?.getCount() ?? 0
      expect(count, bike.id).toBeGreaterThan(0)
      expect(count % 3, bike.id).toBe(0)
      return count / 3
    })
    // The fleet shares the same packed transfer and geometry limit. Preserve
    // the close-up silhouettes with better surfaces and placement, not excess polys.
    expect(
      indexedTriangles.reduce((a, b) => a + b, 0),
      bike.id,
    ).toBeLessThan(110_000)
    expect(readFileSync(path).byteLength, bike.id).toBeLessThan(2 * 1024 * 1024)
    const detailed = ['nomad', 'vortex', 'atlas'].includes(bike.id)
    for (const [slot, parent, at] of [
      ['throttle', 'steer', [0.269 + controlOffset, bike.bar - 0.013, -0.356]],
      ['rearPedal', null, [0.205, 0.356, 0.208]],
      ['shiftPedal', null, [-0.205, 0.356, 0.208]],
    ] as const) {
      if (!detailed && !nodes.some((n) => n.getName() === slot)) continue
      const moving = node(slot)
      expect(moving.getParentNode()).toBe(parent ? node(parent) : null)
      expect(moving.getWorldTranslation()).toEqual(at.map((x) => expect.closeTo(x, 4)))
      expect(node(slot + 'Shell').getParentNode()).toBe(moving)
    }
    if (detailed) {
      const holder = node(bike.id === 'vortex' ? 'bodyShell' : 'steerShell')
      expect(
        holder
          .getMesh()
          ?.listPrimitives()
          .some((p) => p.getMaterial()?.getName() === 'mirror'),
      ).toBe(true)
      expect(materials.includes('shield')).toBe(bike.id !== 'nomad')
      if (bike.id === 'atlas') {
        for (const sign of [-1, 1]) {
          const luggage = node(sign < 0 ? 'leftCase' : 'rightCase')
          expect(luggage.getWorldTranslation()).toEqual([sign * 0.25, 0.83, 0.732])
          const bounds = getBounds(luggage)
          expect(bounds.min[1]).toBeGreaterThan(0.55)
          expect(Math.abs(bounds.max[0] - bounds.min[0])).toBeLessThan(0.26)
          expect(Math.min(Math.abs(bounds.min[0]), Math.abs(bounds.max[0]))).toBeGreaterThan(0.22)
        }
        for (const wheel of ['front', 'rear']) {
          const bounds = getBounds(node(wheel))
          expect(Math.abs(bounds.min[1])).toBeLessThan(0.001)
          expect(Math.abs(bounds.max[1] - 0.628)).toBeLessThan(0.001)
        }
      }
      for (const p of primitives) {
        const slot = p.getMaterial()!.getName()
        if (['shield', 'mirror', 'brake', 'led', 'amber'].includes(slot)) continue
        const baked = p.getAttribute('COLOR_0')!
        expect(baked.getCount()).toBe(p.getAttribute('POSITION')!.getCount())
        expect(baked.getNormalized()).toBe(true)
      }
    }
  }
})

test('Atlas fork guards move with the slider and clear the nose through steering and dive', async () => {
  await MeshoptDecoder.ready
  const doc = await new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
    .read('public/assets/atlas.glb')
  const node = (key: string) =>
    doc
      .getRoot()
      .listNodes()
      .find((n) => n.getName() === key)!
  expect(node('sliderShell').getParentNode()).toBe(node('slider'))
  expect(node('slider').getParentNode()).toBe(node('steer'))
  const shell = (name: string, materials: string[]) => {
    const n = node(name)
    const bind = new Matrix4().fromArray(n.getWorldMatrix())
    return n
      .getMesh()!
      .listPrimitives()
      .filter((p) => materials.includes(p.getMaterial()!.getName()))
      .map((p) => {
        const pos = p.getAttribute('POSITION')!
        const vertices = Array.from({ length: pos.getCount() }, (_, i) =>
          new Vector3().fromArray(pos.getElement(i, [])).applyMatrix4(bind),
        )
        return { vertices, indices: p.getIndices()!.getArray()! }
      })
  }
  const moving = shell('sliderShell', ['paint']).flatMap((s) => s.vertices)
  for (const d of [-1, 1]) {
    // Low painted armour on each side, separate from the spinning wheel.
    expect(moving.some((v) => v.x * d > 0.12 && v.y < 0.4)).toBe(true)
  }
  const fixed: { triangle: Triangle; box: Box3 }[] = []
  for (const { vertices, indices } of shell('bodyShell', [
    'paint',
    'metal',
    'ceramic',
    'frame',
    'accent',
    'carbon',
    'alloy',
  ])) {
    for (let i = 0; i < indices.length; i += 3) {
      const triangle = new Triangle(
        vertices[indices[i]],
        vertices[indices[i + 1]],
        vertices[indices[i + 2]],
      )
      const box = new Box3()
        .setFromPoints([triangle.a, triangle.b, triangle.c])
        .expandByScalar(0.02)
      if (box.max.y > 0.44 && box.min.y < 0.81 && box.min.z < -0.38) fixed.push({ triangle, box })
    }
  }
  expect(fixed.length).toBeGreaterThan(0)
  // Sample guard and mudguard vertices, using the steering pivot and travel from Machine.
  const pivot = new Vector3(...node('steer').getWorldTranslation())
  const axis = new Vector3(0, Math.cos(0.44), Math.sin(0.44))
  const closest = new Vector3()
  for (let step = -6; step <= 6; step++) {
    for (const fork of [-0.043, 0, 0.039, 0.078]) {
      const travel = new Vector3(0, fork, 0.46 * fork)
      const points = moving
        .map((v) =>
          v
            .clone()
            .add(travel)
            .sub(pivot)
            .applyAxisAngle(axis, (step * 0.47) / 6)
            .add(pivot),
        )
        .filter((v) => v.y > 0.44)
      const bounds = new Box3().setFromPoints(points)
      for (const { triangle, box } of fixed) {
        if (!box.intersectsBox(bounds)) continue
        for (const point of points) {
          if (box.containsPoint(point))
            expect(triangle.closestPointToPoint(point, closest).distanceTo(point)).toBeGreaterThan(
              0.02,
            )
        }
      }
    }
  }
})

test('every declared asset matches its digest, and all standalone parts load at their mount', async () => {
  const manifest = JSON.parse(readFileSync('public/asset-manifest.json', 'utf8'))
  const pivots = JSON.parse(readFileSync('models/parts/pivots.json', 'utf8'))
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  await MeshoptDecoder.ready
  let parts = 0
  for (const entry of manifest) {
    if (entry.attribution)
      expect(readFileSync('public/' + entry.attribution).length).toBeGreaterThan(100)
    if (!entry.file) continue
    const path = 'public/' + entry.file
    expect(createHash('sha256').update(readFileSync(path)).digest('hex')).toBe(entry.sha256)
    if (!entry.file.startsWith('assets/parts/')) continue
    const d = await io.read(path)
    const mount = d.getRoot().listScenes()[0].listChildren()[0]
    expect(mount.getExtras().mountMetres).toEqual(pivots[mount.getName()])
    const joints =
      mount.getName() === 'handlebars'
        ? ['clutch', 'frontLever', 'throttle']
        : mount.getName() === 'frame'
          ? ['shiftPedal', 'rearPedal']
          : []
    if (joints.length) {
      const bike = (await io.read('public/assets/vortex.glb')).getRoot()
      for (const name of joints) {
        const joint = mount.listChildren().find((n) => n.getName() === name)!
        const at = joint.getTranslation().map((v, i) => v + pivots[mount.getName()][i])
        const reference = bike.listNodes().find((n) => n.getName() === name)!
        expect(at).toEqual(reference.getWorldTranslation().map((v) => expect.closeTo(v, 5)))
        expect(joint.listChildren().some((n) => n.getMesh())).toBe(true)
      }
    }
    const bounds = getBounds(mount)
    expect([...bounds.min, ...bounds.max].every(Number.isFinite)).toBe(true)
    expect(readFileSync(entry.source, 'utf8')).toContain('units("mm")')
    parts++
  }
  expect(parts).toBe(15)
})

test('portable rider has usable skin weights, bind matrices and idle channels', async () => {
  await MeshoptDecoder.ready
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  const root = (await io.read('public/assets/rider.glb')).getRoot()
  const skin = root.listSkins()[0]
  expect(skin.listJoints()).toHaveLength(31)
  expect(skin.getInverseBindMatrices()?.getCount()).toBe(31)
  for (const side of ['L', 'R'])
    for (const finger of ['Index', 'Middle']) {
      const knuckle = skin.listJoints().find((node) => node.getName() === finger + side)
      expect(knuckle?.listChildren()[0].getName()).toBe(finger + side + 'Tip')
    }
  const suit = root.listMeshes().find((mesh) => mesh.getName() === 'suit')!
  expect(suit.listPrimitives().length).toBeGreaterThan(6)
  for (const p of suit.listPrimitives()) {
    expect(p.getAttribute('TEXCOORD_0')?.getCount()).toEqual(p.getAttribute('POSITION')?.getCount())
  }
  expect(root.listAnimations()[0].listChannels()).toHaveLength(5)
  const influenced = new Set<number>()
  let maxError = 0
  for (const node of root.listNodes()) {
    if (!node.getMesh()) continue
    expect(node.getSkin()).toBe(skin)
    for (const p of node.getMesh()!.listPrimitives()) {
      if (p.getMaterial()?.getName().startsWith('Sleeve')) {
        // Include every repeated knuckle guard. Accidentally transforming a
        // shared accessor twice can place a single guard outside the hand.
        const pos = p.getAttribute('POSITION')!
        const [x, y, z] = pos.getMin([]),
          [X, Y, Z] = pos.getMax([])
        expect(x).toBeGreaterThan(-0.31)
        expect(X).toBeLessThan(0.31)
        expect(y).toBeGreaterThan(0.83)
        expect(Y).toBeLessThan(0.99)
        expect(z).toBeGreaterThan(-0.44)
        expect(Z).toBeLessThan(0)
      }
      const w = p.getAttribute('WEIGHTS_0')!,
        ids = p.getAttribute('JOINTS_0')!
      for (let i = 0; i < w.getCount(); i++) {
        const values = w.getElement(i, []),
          joints = ids.getElement(i, [])
        values.forEach((v, j) => {
          if (v > 0) influenced.add(joints[j])
        })
        maxError = Math.max(maxError, Math.abs(1 - values.reduce((a, b) => a + b, 0)))
      }
    }
  }
  expect(maxError).toBeLessThan(1e-5)
  expect([...influenced].sort((a, b) => a - b)).toEqual(skin.listJoints().map((_, i) => i))
})
