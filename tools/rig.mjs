// Bind the licensed crouch mesh in metres to the same frame as the Sculta motorcycles.
// Source axes are +Z forward. Joint landmarks below are in source model space.
import fs from 'node:fs'
import { garments, fabricModes } from './garments.mjs'
import { loadSculta } from 'sculta-3d'
import { NodeIO, Logger } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import {
  prune,
  simplify,
  weld,
  transformPrimitive,
  joinPrimitives,
} from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read('models/rider-source.glb')
doc.setLogger(new Logger(Logger.Verbosity.WARN))
await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.32, error: 0.002 }))
const root = doc.getRoot(),
  scene = root.listScenes()[0],
  buf = root.listBuffers()[0]
function data(name, type, array) {
  return doc.createAccessor(name, buf).setType(type).setArray(array)
}
const world = {},
  nodes = {},
  index = {},
  matrices = []
const skin = doc.createSkin('AetherRider')
function joint(name, parent, x, y, z) {
  const pivot = (world[name] = [-1.09 * x, y + 0.389, 0.247 - z])
  const local = pivot.map((v, i) => v - (world[parent]?.[i] ?? 0))
  const node = (nodes[name] = doc.createNode(name).setTranslation(local))
  ;(nodes[parent] ?? scene).addChild(node)
  index[name] = matrices.length / 16
  skin.addJoint(node)
  matrices.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...pivot.map((x) => -x), 1)
}
joint('Pelvis', '', 0, 0.53, -0.033)
joint('Lumbar', 'Pelvis', 0, 0.61, 0.071)
joint('Thorax', 'Lumbar', 0, 0.711, 0.206)
joint('Neck', 'Thorax', 0, 0.813, 0.355)
joint('Head', 'Neck', 0, 0.876, 0.434)
for (const [s, i] of [
  ['L', 1],
  ['R', -1],
]) {
  joint('Clavicle' + s, 'Thorax', i * 0.068, 0.776, 0.29)
  joint('Arm' + s, 'Clavicle' + s, i * 0.192, 0.785, 0.329)
  joint('Elbow' + s, 'Arm' + s, i * 0.213, 0.515, 0.327)
  joint('Wrist' + s, 'Elbow' + s, i * 0.195, 0.52, 0.551)
  joint('Palm' + s, 'Wrist' + s, i * 0.181, 0.526, 0.635)
  for (const [finger, offset] of [
    ['Index', 0.034],
    ['Middle', 0.0115],
  ]) {
    const x = i * (0.181 - offset / 1.09)
    joint(finger + s, 'Palm' + s, x, 0.56, 0.651)
    joint(finger + s + 'Tip', finger + s, x, 0.56, 0.697)
  }
  joint('Thigh' + s, 'Pelvis', i * 0.098, 0.536, -0.052)
  joint('Knee' + s, 'Thigh' + s, i * 0.244, 0.512, 0.293)
  joint('Ankle' + s, 'Knee' + s, i * 0.206, 0.199, 0.024)
  joint('Toe' + s, 'Ankle' + s, i * 0.229, 0.067, 0.095)
}
skin
  .setSkeleton(nodes.Pelvis)
  .setInverseBindMatrices(data('Rest transforms', 'MAT4', new Float32Array(matrices)))
const blend = (v, a, b) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const names = { 4: 'Leathers', 5: 'Boot', 6: 'Sole' }
function weights(part, X, y, z) {
  const x = Math.abs(X),
    s = X >= 0 ? 'L' : 'R',
    w = {}
  function put(name, t) {
    if (t > 0) w[name] = (w[name] || 0) + t
  }
  const limb = (name, t) => put(name + s, t)
  if (part >= 5) {
    const cuff = blend(y, 0.2, 0.303) * blend(z, 0.03, 0.11)
    const toe = blend(y, 0.115, 0.035) * blend(z, 0.034, 0.093)
    limb('Knee', cuff)
    limb('Ankle', 1 - cuff - toe)
    limb('Toe', toe)
  } else {
    const hip = blend(x + 0.53 * z, 0.075, 0.211) * blend(y, 0.661, 0.545)
    const knee = blend(z, 0.176, 0.32) * blend(y, 0.594, 0.438)
    const calf = blend(y, 0.503, 0.359)
    const shin = hip * (calf + (1 - calf) * knee * 0.68)
    put('Pelvis', 1 - hip)
    limb('Thigh', hip - shin)
    limb('Knee', shin)
  }
  return w
}
const primitives = root.listMeshes().flatMap((m) => m.listPrimitives())
for (const node of root.listNodes())
  if (node.getMesh()) node.setSkin(skin).setTranslation([0, 0, 0])
for (const [part, p] of primitives.entries()) {
  // Keep the fitted lower body and footwear of the scan. The new upper
  // garment replaces the joined chest, sleeves, hands and helmet surfaces.
  if (!(part in names)) {
    p.dispose()
    continue
  }
  const a = p.getAttribute('POSITION'),
    ids = new Uint8Array(a.getCount() * 4),
    w = new Float32Array(ids.length)
  for (let i = 0; i < a.getCount(); i++) {
    const pairs = Object.entries(weights(part, ...a.getElement(i, [])))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
    const sum = pairs.reduce((n, v) => n + v[1], 0)
    if (!sum) throw Error('Unbound vertex ' + i)
    pairs.forEach(([name, value], j) => {
      ids[i * 4 + j] = index[name]
      w[i * 4 + j] = value / sum
    })
  }
  transformPrimitive(p, [-1.09, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0.389, 0.247, 1])
  p.setAttribute('TEXCOORD_0', null)
  if (part === 4) {
    for (let i = 0; i < a.getCount(); i++) {
      const [x, y, z] = a.getElement(i, [])
      const seat = blend(z, 0.065, 0.245) * blend(y, 0.72, 0.936)
      a.setElement(i, [x * (1 - 0.16 * seat), y, z - 0.04 * seat])
    }
  }
  p.setAttribute('JOINTS_0', data('Bones', 'VEC4', ids)).setAttribute(
    'WEIGHTS_0',
    data('Weights', 'VEC4', w),
  )
  p.setMaterial(
    doc
      .createMaterial(names[part])
      .setBaseColorFactor([0.021, 0.024, 0.031, 1])
      .setRoughnessFactor(0.57),
  )
}
const sc = await loadSculta()
async function equipment(asset) {
  const session = sc.createSession()
  session.eval(fs.readFileSync('models/' + asset + '.pipe', 'utf8'))
  const raw = await io.readBinary(session.exportSceneBytes('glb'))
  session.free()
  const bins = {}
  for (const node of raw.getRoot().listNodes()) {
    const part = node.getName().split('__')[1].split('_')[0]
    const p = node.getMesh().listPrimitives()[0]
    const material = p.getMaterial().getName()
    const slot =
      asset === 'helmet'
        ? {
            glass: 'Visor',
            carbon: 'Helmet',
            rubber: 'Gasket',
            frame: 'Trim',
            metal: 'Fastener',
            saddle: 'Peak',
          }[material]
        : asset === 'cuffs'
          ? 'Sleeve' + material
          : 'Armour' + material
    const bin = (bins[slot] ??= { p: [], n: [], i: [], w: [], j: [] })
    const start = bin.p.length / 3
    // Sculta reuses geometry across repeated pads. A primitive clone still
    // aliases the accessors and would apply the earlier instance's pose twice.
    const copy = joinPrimitives([p])
    transformPrimitive(copy, node.getWorldMatrix())
    const pos = copy.getAttribute('POSITION'),
      normal = copy.getAttribute('NORMAL')
    for (let i = 0; i < pos.getCount(); i++) {
      const [x, y, z] = pos.getElement(i, [])
      bin.p.push(x, y, z)
      bin.n.push(...normal.getElement(i, []))
      let t = 0,
        from = 'Head',
        to = 'Head'
      const s = x < 0 ? 'L' : 'R'
      if (asset === 'cuffs') {
        from = 'Elbow' + s
        to = 'Wrist' + s
        t = blend(-z, 0.221, 0.325)
      }
      if (part === 'neck' || part === 'collar') {
        from = 'Thorax'
        to = 'Neck'
        t = blend(y, 1.17, 1.26)
      }
      if (part === 'knee' || part === 'slider') {
        from = 'Thigh' + s
        to = 'Knee' + s
        t = blend(y, 0.96, 0.78)
      }
      bin.w.push(1 - t, t, 0, 0)
      bin.j.push(index[from], index[to], 0, 0)
    }
    for (const i of copy.getIndices().getArray()) bin.i.push(i + start)
  }
  return bins
}
// A glTF mesh shares its weight vector across all its primitives. Keep the
// rigid pads, hardware and gloves out of the morph texture.
const fabric = doc
  .createMesh('fabric')
  .setWeights(fabricModes.map(() => 0))
  .setExtras({ targetNames: fabricModes })
scene.addChild(doc.createNode('fabric').setMesh(fabric).setSkin(skin))
for (const asset of ['helmet', 'cuffs', 'armour', 'suit']) {
  const mesh = doc.createMesh(asset)
  scene.addChild(doc.createNode(asset).setMesh(mesh).setSkin(skin))
  const bins = asset === 'suit' ? garments(world, index) : await equipment(asset)
  for (const [slot, b] of Object.entries(bins)) {
    const p = doc.createPrimitive().setIndices(data('Faces', 'SCALAR', new Uint32Array(b.i)))
    p.setAttribute('POSITION', data('Position', 'VEC3', new Float32Array(b.p)))
    p.setAttribute('NORMAL', data('Normal', 'VEC3', new Float32Array(b.n)))
    if (b.uv) p.setAttribute('TEXCOORD_0', data('Pattern', 'VEC2', new Float32Array(b.uv)))
    p.setAttribute('JOINTS_0', data('Bones', 'VEC4', new Uint8Array(b.j)))
    p.setAttribute('WEIGHTS_0', data('Weights', 'VEC4', new Float32Array(b.w)))
    p.setMaterial(
      doc
        .createMaterial(slot)
        .setBaseColorFactor(slot === 'Visor' ? [0.035, 0.081, 0.12, 1] : [0.021, 0.024, 0.031, 1])
        .setMetallicFactor(asset === 'helmet' ? 0.49 : 0.09)
        .setRoughnessFactor(asset === 'helmet' ? 0.2 : 0.48),
    )
    if (b.targets) {
      for (const [i, target] of b.targets.entries()) {
        p.addTarget(
          doc
            .createPrimitiveTarget(fabricModes[i])
            .setAttribute('POSITION', data('Cloth delta', 'VEC3', new Float32Array(target.p)))
            .setAttribute('NORMAL', data('Cloth normal', 'VEC3', new Float32Array(target.n))),
        )
      }
      fabric.addPrimitive(p)
    } else mesh.addPrimitive(p)
  }
}
// A portable idle take for viewers. In game, solve the pose against live controls.
const clip = doc.createAnimation('Breathe')
const time = data('Seconds', 'SCALAR', new Float32Array([0, 1, 2, 3, 4]))
for (const [key, angle] of [
  ['Lumbar', 0.017],
  ['Thorax', 0.012],
  ['Head', -0.029],
  ['ArmL', -0.023],
  ['ArmR', -0.023],
]) {
  const values = [0, 0.5, 1, 0.5, 0].flatMap((t) => [
    Math.sin((angle * t) / 2),
    0,
    0,
    Math.cos((angle * t) / 2),
  ])
  const sampler = doc
    .createAnimationSampler()
    .setInput(time)
    .setOutput(data(key, 'VEC4', new Float32Array(values)))
  clip
    .addSampler(sampler)
    .addChannel(
      doc
        .createAnimationChannel()
        .setSampler(sampler)
        .setTargetNode(nodes[key])
        .setTargetPath('rotation'),
    )
}
// The Three.js clothing shaders consume pattern UVs without a glTF image map.
await doc.transform(prune({ keepAttributes: true }))
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
await io.write('public/assets/rider.glb', doc)
console.log(
  'Rider',
  skin.listJoints().length,
  'bones',
  root
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((n, p) => n + p.getIndices().getCount() / 3, 0),
  'triangles',
)
