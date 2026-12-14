import { expect, test } from 'vitest'
import { NodeIO, type Accessor } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { Matrix4, Vector3 } from 'three'
import { flexHydraulics } from '../src/machine'

test('packed Atlas lines keep their fittings, length and bend through steering and fork travel', async () => {
  await MeshoptDecoder.ready
  const doc = await new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
    .read('public/assets/atlas.glb')
  const node = doc
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === 'hydraulics')!
  expect(node.getParentNode()!.getName()).toBe('steer')
  const bind = new Matrix4().fromArray(node.getWorldMatrix())
  const mesh = node.getMesh()!
  expect(mesh.getExtras().targetNames).toEqual([
    'left',
    'leftHalf',
    'right',
    'rightHalf',
    'dive',
    'diveHalf',
    'extend',
    'extendHalf',
  ])
  const p = mesh.listPrimitives()[0]
  expect(p.getMaterial()!.getNormalTexture()!.getImage()!.length).toBeGreaterThan(0)
  const uv = p.getAttribute('TEXCOORD_0')!
  const pos = p.getAttribute('POSITION')!
  const deltas = p.listTargets().map((t) => t.getAttribute('POSITION')!)
  const vec = (a: Accessor, i: number) => new Vector3().fromArray(a.getElement(i, []))
  // Meshopt reorders the vertices. Recover the four runs by connectivity,
  // then use the axial UV to average each cross-section without its UV seam.
  const links = Array.from({ length: pos.getCount() }, () => new Set<number>())
  const idx = p.getIndices()!.getArray()!
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i],
      b = idx[i + 1],
      c = idx[i + 2]
    links[a].add(b).add(c)
    links[b].add(a).add(c)
    links[c].add(a).add(b)
  }
  const seen = new Set<number>()
  const weights = Array(8).fill(0)
  const pivot = new Vector3(0, 0.907, -0.431)
  const axis = new Vector3(0, Math.cos(0.44), Math.sin(0.44))
  let runs = 0,
    gap = 0,
    stretch = 0,
    turn = 0
  for (let i = 0; i < links.length; i++) {
    if (seen.has(i)) continue
    const component = new Set([i])
    const groups = new Map<number, number[]>()
    for (const j of component) {
      seen.add(j)
      for (const k of links[j]) component.add(k)
      const [u, v] = uv.getElement(j, [0, 0])
      if (u === 4) continue
      if (!groups.has(v)) groups.set(v, [])
      groups.get(v)!.push(j)
    }
    const rings = [...groups.entries()]
      .sort(([a], [b]) => a - b)
      .map(([, ids]) => {
        expect(ids).toHaveLength(8)
        return [pos, ...deltas].map((a) =>
          ids.reduce((sum, id) => sum.add(vec(a, id)), new Vector3()).divideScalar(ids.length),
        )
      })
    runs++
    const origin = rings[0][0].clone().applyMatrix4(bind)
    const d = Math.sign(origin.x),
      bottom = origin.y < 0.8
    for (let step = 0; step <= 120; step++) {
      const angle = ((step - 60) * 0.47) / 60
      const fork = -0.043 + (step * 0.121) / 120
      flexHydraulics(weights, angle, fork)
      const steer = (v: Vector3) => v.sub(pivot).applyAxisAngle(axis, angle).add(pivot)
      const path = rings.map(([start, ...offsets]) => {
        const v = start.clone()
        offsets.forEach((delta, j) => v.addScaledVector(delta, weights[j]))
        return steer(v.applyMatrix4(bind))
      })
      const a = steer(
        bottom
          ? new Vector3(d * 0.127, 0.435 + fork, -0.629 + fork * 0.46)
          : new Vector3(d * 0.139, 1.154, -0.46),
      )
      const b = bottom
        ? steer(new Vector3(d * 0.153, 0.704, -0.541))
        : new Vector3(d * 0.032, 0.941, -0.492)
      gap = Math.max(gap, a.distanceTo(path[0]), b.distanceTo(path.at(-1)!))
      const segments = path.slice(1).map((p, j) => p.clone().sub(path[j]))
      const length = segments.reduce((total, s) => total + s.length(), 0)
      stretch = Math.max(stretch, Math.abs(length / (bottom ? 0.35 : 0.321) - 1))
      for (let j = 1; j < segments.length; j++)
        turn = Math.max(turn, segments[j].angleTo(segments[j - 1]))
    }
  }
  if (process.env.RIDER_FIT_REPORT)
    console.log(JSON.stringify({ runs, gapMm: gap * 1000, stretch, turn }))
  expect(runs).toBe(4)
  expect(gap).toBeLessThan(0.0001)
  expect(stretch).toBeLessThan(0.005)
  expect(turn).toBeLessThan(0.65)
})
