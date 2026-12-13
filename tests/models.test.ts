// @vitest-environment node
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { test, expect } from 'vitest'
import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { bikes } from '../src/config'
test('GLBs keep axle centres, moving hierarchies, materials, and metre scale', async () => {
  await MeshoptDecoder.ready
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  for (const bike of bikes) {
    const d = await io.read('public/assets/' + bike.id + '.glb')
    const root = d.getRoot()
    for (const slot of ['front', 'rear']) {
      const n = root.listNodes().find((n) => n.getName() === slot)!
      const pos = n.getWorldTranslation(),
        box = getBounds(n)
      expect(n.getParentNode()?.getName()).toBe(slot === 'front' ? 'slider' : 'swing')
      expect(pos[1]).toBeCloseTo(0.314, 3)
      expect((box.max[2] + box.min[2]) * 0.5).toBeCloseTo(pos[2], 2)
      expect(Math.abs(box.min[1])).toBeLessThan(0.01)
    }
    for (const slot of ['frontLever', 'clutch']) {
      const lever = root.listNodes().find((n) => n.getName() === slot)!
      expect(lever.getParentNode()?.getName()).toBe('steer')
      expect(lever.getWorldTranslation()[1]).toBeCloseTo(bike.bar, 3)
    }
    const damper = root.listNodes().find((n) => n.getName() === 'damper')!
    expect(damper.getWorldTranslation()[1]).toBeCloseTo(0.6828, 3)
    const materials = root.listMaterials().map((m) => m.getName())
    for (const mat of ['paint', 'rubber', 'led', 'metal', 'brake']) expect(materials).toContain(mat)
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
  expect(skin.listJoints()).toHaveLength(23)
  expect(skin.getInverseBindMatrices()?.getCount()).toBe(23)
  expect(root.listAnimations()[0].listChannels()).toHaveLength(5)
  const influenced = new Set<number>()
  let maxError = 0
  for (const node of root.listNodes()) {
    if (!node.getMesh()) continue
    expect(node.getSkin()).toBe(skin)
    for (const p of node.getMesh()!.listPrimitives()) {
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
