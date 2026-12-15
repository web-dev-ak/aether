import fs from 'node:fs'
import { loadSculta } from 'sculta-3d'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import {
  joinPrimitives,
  meshopt,
  prune,
  weld,
  dedup,
  transformPrimitive,
} from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const sc = await loadSculta()
const axle = [0, 0.314, -0.72],
  steering = [0, 0.907, -0.431],
  arm = [0, 0.428, 0.136]
const library = {
  frame: [arm, 'spar truss trellis subframe rearset footpeg pegGrip pivot pedal'],
  'engine-block': [
    [0, 0.382, -0.065],
    'crankcase case cover fasteners startMotor cylinders coolingFins cam radiator grille',
  ],
  exhaust: [[0, 0.61, -0.22], 'header collector silencer heatshield clamp endcap outlet'],
  'front-disc': [axle, 'floatingDisc rotor rotorWeb bobbins carrierNut', 'front'],
  'front-calipers': [axle, 'bremse piston hose'],
  'alloy-wheel': [axle, 'rim lip pinstripe rimFlash hub bearing forgedSpokes spokeFace', 'front'],
  tyre: [axle, 'tyre sipes bead', 'front'],
  'front-fork': [steering, 'stanchion yoke'],
  'fork-sliders': [axle, 'fork lower wheelSpindle axleCup axleSocket fenderStrut mudguard'],
  swingarm: [arm, 'swingarm inlay axleNut huggerMount hugger'],
  monoshock: [[0, 0.554, 0.31], 'monoshock spring'],
  handlebars: [
    steering,
    'bar grip lever leverPin leverTip switch line reservoir ignition cluster bracket',
  ],
  'mirror-pair': [steering, 'stalk housing reflection signal'],
  'fuel-tank': [[0, 0.815, -0.19], 'tank cap key spine'],
  fairing: [
    steering,
    'shroud duct intakeTrim louvre seam bellyWing fin vent stripe sidePanel slash trim rivet aero windscreen nose cheek socket daylight blade projector intake intakeRim belly',
  ],
}
const source = fs.readFileSync('models/vortex.pipe', 'utf8').split('\n')
// Retain independent controls when using just the rearset or the bars.
const moving = {
  clutch: [-0.176, 0.94, -0.41],
  frontLever: [0.176, 0.94, -0.41],
  throttle: [0.269, 0.927, -0.356],
  shiftPedal: [-0.205, 0.356, 0.208],
  rearPedal: [0.205, 0.356, 0.208],
}
for (const d of ['models/parts', 'previews/parts', 'public/assets/parts'])
  fs.mkdirSync(d, { recursive: true })
for (const [name, [pivot, list, group]] of Object.entries(library)) {
  const lines = source.filter((line) => {
    const [section, part] = line.split('__')
    return part && (!group || section === group) && list.split(' ').includes(part.split('_')[0])
  })
  for (const component of list.split(' ')) {
    if (!lines.some((line) => line.includes('__' + component + '_')))
      throw new Error(name + ' is missing ' + component)
  }
  const code = ['# Vortex R1000 | ' + name, 'units("mm")', ...lines, ''].join('\n')
  fs.writeFileSync('models/parts/' + name + '.pipe', code)
  const session = sc.createSession()
  session.eval(code)
  fs.writeFileSync('previews/parts/' + name + '.png', session.exportScenePngBytes(512, 'iso'))
  const d = await io.readBinary(session.exportSceneBytes('glb'))
  session.free()
  d.setLogger(new Logger(Logger.Verbosity.WARN))
  const scene = d.getRoot().listScenes()[0],
    groups = new Map()
  for (const n of scene.listChildren()) {
    const p = joinPrimitives(n.getMesh().listPrimitives())
    transformPrimitive(p, n.getWorldMatrix())
    const mat = p.getMaterial().getName()
    const id = n.getName().split('__')[0]
    const group = Object.hasOwn(moving, id) ? id : 'fixed'
    if (!groups.has(group)) groups.set(group, new Map())
    const bins = groups.get(group)
    if (!bins.has(mat)) bins.set(mat, [])
    bins.get(mat).push(p)
    scene.removeChild(n)
  }
  const root = d.createNode(name).setExtras({ mountMetres: pivot })
  for (const [id, bins] of groups) {
    const mesh = d.createMesh(id === 'fixed' ? name : id)
    for (const parts of bins.values()) mesh.addPrimitive(joinPrimitives(parts))
    const at = moving[id] ?? pivot
    const parent =
      id === 'fixed' ? root : d.createNode(id).setTranslation(at.map((x, i) => x - pivot[i]))
    if (parent !== root) root.addChild(parent)
    parent.addChild(
      d
        .createNode(id + 'Shell')
        .setTranslation(at.map((x) => -x))
        .setMesh(mesh),
    )
  }
  scene.addChild(root)
  await d.transform(
    prune(),
    dedup(),
    weld(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16 }),
  )
  await io.write('public/assets/parts/' + name + '.glb', d)
}
fs.writeFileSync(
  'models/parts/pivots.json',
  JSON.stringify(Object.fromEntries(Object.entries(library).map(([k, [p]]) => [k, p])), null, 2) +
    '\n',
)
