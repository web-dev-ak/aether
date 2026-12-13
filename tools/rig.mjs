// Bind the licensed crouch mesh in metres to the same frame as the Sculta motorcycles.
// Source axes are +Z forward. Joint landmarks below are in source model space.
import fs from 'node:fs'
import { loadSculta } from 'sculta-3d'
import { NodeIO, Logger } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { prune, simplify, weld, transformPrimitive } from '@gltf-transform/functions'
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
const names = ['GloveL', 'GloveR', 'BaseLayer', 'Jacket', 'Leathers', 'Boot', 'Sole', 'Helmet', 'Visor']
function weights(part, X, y, z) {
  const x = Math.abs(X),
    s = X >= 0 ? 'L' : 'R',
    w = {}
  function put(name, t) {
    if (t > 0) w[name] = (w[name] || 0) + t
  }
  const limb = (name, t) => put(name + s, t)
  if (part >= 7) return { Head: 1 }
  if (part < 2) {
    const fingers = blend(z, 0.594, 0.677)
    limb('Wrist', 1 - fingers)
    limb('Palm', fingers)
  } else if (part >= 5) {
    const cuff = blend(y, 0.2, 0.303) * blend(z, 0.03, 0.11)
    const toe = blend(y, 0.115, 0.035) * blend(z, 0.034, 0.093)
    limb('Knee', cuff)
    limb('Ankle', 1 - cuff - toe)
    limb('Toe', toe)
  } else if (part === 4 || (part === 2 && y < 0.653)) {
    const hip = blend(x + 0.53 * z, 0.075, 0.211) * blend(y, 0.661, 0.545)
    const knee = blend(z, 0.176, 0.32) * blend(y, 0.594, 0.438)
    const calf = blend(y, 0.503, 0.359)
    const shin = hip * (calf + (1 - calf) * knee * 0.68)
    put('Pelvis', 1 - hip)
    limb('Thigh', hip - shin)
    limb('Knee', shin)
  } else {
    const head = blend(y, 0.735, 0.816) * blend(z, 0.32, 0.402) * blend(x, 0.11, 0.067)
    const arm = part === 2 ? 0 : blend(x, 0.121, 0.185) * blend(z, 0.135, 0.28) * blend(y, 0.9, 0.786)
    const wrist = blend(z, 0.468, 0.568) * blend(y, 0.69, 0.59)
    const elbow = blend(y, 0.632, 0.51) * blend(z, 0.282, 0.394)
    const clav = blend(y, 0.724, 0.84)
    limb('Wrist', arm * wrist)
    limb('Elbow', arm * (1 - wrist) * elbow)
    limb('Arm', arm * (1 - wrist) * (1 - elbow) * (1 - clav))
    limb('Clavicle', arm * (1 - wrist) * (1 - elbow) * clav)
    const chest = blend(z + y * 0.5, 0.376, 0.609),
      waist = blend(y + z * 0.5, 0.51, 0.66)
    put('Neck', head)
    const t = Math.max(0, 1 - arm - head)
    put('Thorax', t * chest)
    put('Lumbar', t * (1 - chest) * waist)
    put('Pelvis', t * (1 - chest) * (1 - waist))
  }
  return w
}
const primitives = root.listMeshes().flatMap((m) => m.listPrimitives())
for (const node of root.listNodes()) if (node.getMesh()) node.setSkin(skin).setTranslation([0, 0, 0])
for (const [part, p] of primitives.entries()) {
  if (part >= 7) {
    p.dispose()
    continue
  }
  if (part === 2) {
    // The source has welded forearms and knee panels. Detach the old sleeves
    // and close the contact region with the articulated knee protector.
    const indices = p.getIndices(),
      values = indices.getArray(),
      xyz = p.getAttribute('POSITION')
    const keep = []
    for (let t = 0; t < values.length; t += 3) {
      const tri = values.slice(t, t + 3)
      if (
        !tri.some((i) => {
          const [, y, z] = xyz.getElement(i, [])
          return (y < 0.67 && z > 0.336) || y > 0.69
        })
      )
        keep.push(...tri)
    }
    indices.setArray(new Uint32Array(keep))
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
  p.setAttribute('JOINTS_0', data('Bones', 'VEC4', ids)).setAttribute(
    'WEIGHTS_0',
    data('Weights', 'VEC4', w),
  )
  p.setMaterial(
    doc
      .createMaterial(names[part])
      .setBaseColorFactor(part === 8 ? [0.018, 0.04, 0.055, 1] : [0.021, 0.024, 0.031, 1])
      .setMetallicFactor(part >= 7 ? 0.55 : 0)
      .setRoughnessFactor(part >= 7 ? 0.18 : 0.57),
  )
}
const sc = await loadSculta()
for (const asset of ['helmet', 'cuffs', 'armour']) {
  const session = sc.createSession()
  session.eval(fs.readFileSync('models/' + asset + '.pipe', 'utf8'))
  const raw = await io.readBinary(session.exportSceneBytes('glb'))
  session.free()
  const mesh = doc.createMesh(asset)
  scene.addChild(doc.createNode(asset).setMesh(mesh).setSkin(skin))
  const bins = {}
  for (const node of raw.getRoot().listNodes()) {
    const part = node.getName().split('__')[1].split('_')[0]
    const p = node.getMesh().listPrimitives()[0]
    const material = p.getMaterial().getName()
    const slot =
      asset === 'helmet'
        ? { glass: 'Visor', carbon: 'Helmet', rubber: 'Gasket', frame: 'Trim', metal: 'Fastener' }[
            material
          ]
        : asset === 'cuffs'
          ? 'Sleeve' + material
          : 'Armour' + material
    const bin = (bins[slot] ??= { p: [], n: [], i: [], w: [], j: [] })
    const start = bin.p.length / 3
    const copy = p.clone()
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
      if (part === 'neck') {
        from = 'Thorax'
        to = 'Neck'
        t = blend(y, 1.17, 1.26)
      }
      if (part === 'kidney') {
        from = 'Pelvis'
        to = 'Lumbar'
        t = blend(y, 0.947, 1.04)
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
  for (const [slot, b] of Object.entries(bins)) {
    const p = doc.createPrimitive().setIndices(data('Faces', 'SCALAR', new Uint32Array(b.i)))
    p.setAttribute('POSITION', data('Position', 'VEC3', new Float32Array(b.p)))
    p.setAttribute('NORMAL', data('Normal', 'VEC3', new Float32Array(b.n)))
    p.setAttribute('JOINTS_0', data('Bones', 'VEC4', new Uint8Array(b.j)))
    p.setAttribute('WEIGHTS_0', data('Weights', 'VEC4', new Float32Array(b.w)))
    p.setMaterial(
      doc
        .createMaterial(slot)
        .setBaseColorFactor(slot === 'Visor' ? [0.035, 0.081, 0.12, 1] : [0.021, 0.024, 0.031, 1])
        .setMetallicFactor(asset === 'helmet' ? 0.49 : 0.09)
        .setRoughnessFactor(asset === 'helmet' ? 0.2 : 0.48),
    )
    mesh.addPrimitive(p)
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
await doc.transform(prune())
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
