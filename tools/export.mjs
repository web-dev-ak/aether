import fs from 'node:fs'
import atlasCockpit from '../src/atlas-cockpit.json' with { type: 'json' }
import { loadSculta } from 'sculta-3d'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import {
  transformPrimitive,
  joinPrimitives,
  meshopt,
  prune,
  weld,
  dedup,
} from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { bakeVisibility } from './component-occlusion.mjs'
import { flexLines, streetCircuit } from './atlas-lines.mjs'
import { monarchCircuit } from './monarch.mjs'
import { spectreCircuit } from './spectre.mjs'
import { upperShock, lowerShock, shockMetres } from './atlas-shock.mjs'
await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const sc = await loadSculta()
const log = new Logger(Logger.Verbosity.WARN)
async function pack(doc, id) {
  doc.setLogger(log)
  await doc.transform(
    prune({ keepLeaves: false }),
    dedup(),
    weld(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16 }),
  )
  const faces = doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((a, p) => a + p.getIndices().getCount() / 3, 0)
  const result = await io.writeBinary(doc)
  fs.writeFileSync('public/assets/' + id + '.glb', result)
  console.log(id, faces + ' triangles', Math.round(result.byteLength / 1024) + ' KiB')
}
const selection = process.argv.slice(2)
for (let file of fs.readdirSync('models').filter((f) => f.endsWith('.pipe'))) {
  if (selection.length && !selection.includes(file.slice(0, -5))) continue
  const id = file.split('.')[0],
    session = sc.createSession()
  session.eval(fs.readFileSync('models/' + file, 'utf8'))
  fs.writeFileSync('previews/' + id + '.png', session.exportScenePngBytes(850, 'iso'))
  if (codeHasWheels())
    fs.writeFileSync('previews/' + id + '-side.png', session.exportScenePngBytes(720, 'right'))
  function codeHasWheels() {
    return fs.readFileSync('models/' + file, 'utf8').includes('front__tyre')
  }
  const doc = await io.readBinary(session.exportSceneBytes('glb'))
  session.free()
  const root = doc.getRoot(),
    scene = root.listScenes()[0],
    buckets = {}
  for (const node of root.listNodes()) {
    const section = node.getName().split('__')[0]
    if (section === 'rest') {
      scene.removeChild(node)
      continue
    }
    // Sculta shares repeated parts even across the two wheels. Expand each
    // instance into its actual world pose before merging by material.
    const p = joinPrimitives(node.getMesh().listPrimitives())
    transformPrimitive(p, node.getWorldMatrix())
    const m = p.getMaterial().getName()
    const group = (buckets[section] ??= {})
    ;(group[m] ??= []).push(p)
    scene.removeChild(node)
  }
  // Use the tyre's centre, never the bounds of a brake or a fender.
  function wheelZ(name) {
    const tyre = buckets[name].rubber[0].getAttribute('POSITION')
    return (tyre.getMin([])[2] + tyre.getMax([])[2]) / 2
  }
  const pivots = { body: [0, 0, 0] }
  if (buckets.front) {
    const lever = buckets.frontLever.alloy[0].getAttribute('POSITION')
    const height = Math.round((lever.getMin([])[1] + lever.getMax([])[1] + 0.072) * 500) / 1000
    const offset = id === 'atlas' ? atlasCockpit.controlOffsetMm / 1000 : 0
    const leverX = 0.176 + offset
    Object.assign(pivots, {
      frontLever: [leverX, height, -0.41],
      clutch: [-leverX, height, -0.41],
      damper: [0, 0.6828, 0.25265],
      swing: [0, 0.428, 0.136],
      rear: [0, 0.314, wheelZ('rear')],
      steer: [0, 0.907, -0.431],
      slider: [0, 0.314, wheelZ('front')],
      front: [0, 0.314, wheelZ('front')],
      stand: [-0.175, 0.353, 0.143],
    })
    if (id === 'atlas' && buckets.shockUpper && buckets.shockLower) {
      pivots.damper = pivots.shockUpper = shockMetres(upperShock)
      pivots.shockLower = shockMetres(lowerShock)
    }
    if (buckets.shiftPedal) {
      pivots.rearPedal = [0.205, 0.356, 0.208]
      pivots.shiftPedal = [-0.205, 0.356, 0.208]
    }
    if (buckets.throttle) pivots.throttle = [0.269 + offset, height - 0.013, -0.356]
    if (buckets.leftCase && buckets.rightCase) {
      pivots.leftCase = [-0.25, 0.83, 0.732]
      pivots.rightCase = [0.25, 0.83, 0.732]
    }
  }
  const parents = {
    frontLever: 'steer',
    clutch: 'steer',
    throttle: 'steer',
    rear: 'swing',
    shockUpper: 'body',
    shockLower: 'swing',
    slider: 'steer',
    front: 'slider',
  }
  const nodes = {}
  const order = Object.entries(pivots).sort(([a], [b]) => +!!parents[a] - +!!parents[b])
  for (let [key, pivot] of order) {
    const parent = parents[key]
    const group = (nodes[key] = doc
      .createNode(key)
      .setTranslation(pivot.map((x, i) => x - (parent ? pivots[parent][i] : 0))))
    ;(parent ? nodes[parent] : scene).addChild(group)
    const mesh = doc.createMesh(key + 'Parts')
    for (let primitives of Object.values(buckets[key]))
      mesh.addPrimitive(joinPrimitives(primitives))
    if (buckets.throttle) bakeVisibility(doc, mesh.listPrimitives())
    group.addChild(
      doc
        .createNode(key + 'Shell')
        .setMesh(mesh)
        .setTranslation(pivot.map((v) => -v)),
    )
  }
  if (id === 'atlas') await flexLines(doc, nodes.steer)
  if (['vortex', 'nomad', 'phantom', 'monarch', 'spectre'].includes(id)) {
    const bars = Math.round(pivots.frontLever[1] * 1000)
    const axle = Math.round(-pivots.front[2] * 1000)
    const circuit =
      id === 'monarch'
        ? monarchCircuit(bars, axle)
        : id === 'spectre'
          ? spectreCircuit(streetCircuit, bars, axle)
          : streetCircuit(bars, axle, id !== 'vortex')
    await flexLines(doc, nodes.steer, circuit)
  }
  await pack(doc, id)
}
if (!selection.length) await import('./rig.mjs')
