import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { resolve, join } from 'node:path'
import { NodeIO, Primitive, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { fleet } from './catalog.mjs'

const source = resolve(process.argv[2] ?? 'public/assets')
const compare = process.env.AETHER_FLEET_BASELINE && resolve(process.env.AETHER_FLEET_BASELINE)
const chosen = (process.argv[3] ?? Object.keys(fleet).join(',')).split(',')
assert.ok(
  chosen.every((id) => Object.hasOwn(fleet, id)),
  'Unknown motorcycle ID',
)
const manifestPath =
  process.env.AETHER_ASSET_MANIFEST ??
  (source === resolve('public/assets') ? 'public/asset-manifest.json' : '')
const manifest = manifestPath ? JSON.parse(await readFile(manifestPath, 'utf8')) : undefined
await MeshoptDecoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const anchors = [
  'body',
  'steer',
  'slider',
  'front',
  'rear',
  'swing',
  'damper',
  'stand',
  'frontLever',
  'clutch',
  'throttle',
  'rearPedal',
  'shiftPedal',
  'leftCase',
  'rightCase',
]
const referenceOf = {
  slider: 'steer',
  front: 'slider',
  rear: 'swing',
  frontLever: 'steer',
  clutch: 'steer',
  throttle: 'steer',
}
const rounded = (values) => values.map((x) => Math.round(x * 1e6) / 1e6)
const difference = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])))
const failures = [],
  reviews = []
async function read(blob) {
  const bytes = await readFile(blob)
  const hash = createHash('sha256').update(bytes).digest('hex')
  const original = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
  const doc = await io.readBinary(Uint8Array.from(bytes))
  const top = doc.getRoot()
  const scene = top.getDefaultScene() ?? top.listScenes()[0]
  const pivots = Object.fromEntries(
    top
      .listNodes()
      .filter((n) => anchors.includes(n.getName()))
      .map((n) => [
        n.getName(),
        {
          parent: n.getParentNode()?.getName() ?? 'root',
          t: n.getWorldTranslation(),
          q: n.getWorldRotation(),
          s: n.getWorldScale(),
        },
      ]),
  )
  const totals = {
    triangles: 0,
    vertices: 0,
    primitives: 0,
    normalsMissing: 0,
    colored: 0,
    invalid: 0,
    zeroArea: 0,
    zeroNormals: 0,
  }
  const materials = {}
  const vertices = [[], [], []]
  const u = [0, 0, 0],
    v = [0, 0, 0]
  const seen = new Map()
  scene.traverse((n) => {
    const name = n.getName()
    seen.set(name, (seen.get(name) ?? 0) + 1)
    const prims = n.getMesh()?.listPrimitives() ?? []
    for (const p of prims) {
      const i = p.getIndices(),
        pos = p.getAttribute('POSITION'),
        norm = p.getAttribute('NORMAL'),
        c = p.getAttribute('COLOR_0')
      const m = p.getMaterial()?.getName() || '(unnamed)'
      totals.primitives++
      if (!i || !pos || p.getMode() !== Primitive.Mode.TRIANGLES || i.getCount() % 3) {
        totals.invalid++
        continue
      }
      const ntris = i.getCount() / 3
      totals.triangles += ntris
      totals.vertices += pos.getCount()
      materials[m] = (materials[m] || 0) + ntris
      if (!norm || norm.getCount() !== pos.getCount()) totals.normalsMissing++
      if (c && c.getCount() === pos.getCount() && c.getNormalized()) totals.colored++
      const hasBadIndices = !i
        .getArray()
        .every((x) => Number.isInteger(x) && x >= 0 && x < pos.getCount())
      if (
        hasBadIndices ||
        !pos.getArray().every(Number.isFinite) ||
        !norm?.getArray().every(Number.isFinite)
      )
        totals.invalid++
      if (hasBadIndices) continue
      for (let vindex = 0; norm && vindex < norm.getCount(); vindex++) {
        norm.getElement(vindex, vertices[0])
        if (vertices[0].every((x) => x === 0)) totals.zeroNormals++
      }
      for (let face = 0; face < i.getCount(); face += 3) {
        for (let a = 0; a < 3; a++) pos.getElement(i.getScalar(face + a), vertices[a])
        for (let a = 0; a < 3; a++) {
          u[a] = vertices[1][a] - vertices[0][a]
          v[a] = vertices[2][a] - vertices[0][a]
        }
        const area2 =
          (u[1] * v[2] - u[2] * v[1]) ** 2 +
          (u[2] * v[0] - u[0] * v[2]) ** 2 +
          (u[0] * v[1] - u[1] * v[0]) ** 2
        if (!area2) totals.zeroArea++
      }
    }
  })
  const bounds = getBounds(scene)
  const wheels = Object.fromEntries(
    ['front', 'rear'].map((name) => {
      const n = top.listNodes().find((n) => n.getName() === name)
      return [name, n ? getBounds(n) : undefined]
    }),
  )
  return {
    bytes: bytes.length,
    hash,
    totals,
    materials,
    pivots,
    bounds,
    wheels,
    meshopt: original.extensionsUsed?.includes('EXT_meshopt_compression') ?? false,
    textures: top.listTextures().length,
    duplicateNames: Object.fromEntries([...seen].filter(([name, count]) => name && count > 1)),
  }
}
const report = {}
for (const bike of chosen) {
  const asset = await read(join(source, bike + '.glb'))
  const before = compare ? await read(join(compare, bike + '.glb')) : asset
  const fail = (reason) => failures.push(bike + ': ' + reason)
  const maxPrimitives = 116 // Atlas baseline 104; leave headroom for useful independently moving pieces
  if (asset.totals.triangles >= 110_000) fail('triangle budget exceeded')
  if (asset.bytes >= 2_097_152) fail('packed transfer budget exceeded')
  if (asset.totals.primitives > maxPrimitives)
    reviews.push(bike + ': primitive review threshold exceeded')
  if (!asset.meshopt) fail('missing Meshopt transport')
  if (asset.totals.invalid || asset.totals.normalsMissing || asset.totals.zeroNormals)
    fail('invalid positions, normals, or indices')
  if (asset.totals.zeroArea > before.totals.zeroArea)
    reviews.push(bike + ': new degenerate triangles')
  if (Object.keys(asset.duplicateNames).length) fail('duplicate named assembly nodes')
  for (const [name, p] of Object.entries(asset.pivots)) {
    if (referenceOf[name] && referenceOf[name] !== p.parent) fail(name + ' parent mis-bound')
    if (!(name in before.pivots)) continue
    const b = before.pivots[name]
    const delta = difference(p.t, b.t)
    if (
      delta > 0.0001 ||
      difference(p.q, b.q) > 0.0001 ||
      difference(p.s, b.s) > 0.0001 ||
      p.parent !== b.parent
    )
      fail(
        name + ' moved or re-parented (position delta ' + Math.round(delta * 1e6) / 1000 + ' mm)',
      )
  }
  for (const name of Object.keys(before.pivots))
    if (!(name in asset.pivots)) fail(name + ' removed')
  for (const name of ['front', 'rear']) {
    const w = asset.wheels[name]
    if (!w || Math.abs(w.min[1]) > 0.01 || Math.abs(w.max[1] - 0.628) > 0.01)
      fail(name + ' left expected ground radius')
  }
  if (manifest) {
    const items = manifest.filter((entry) => entry.file === 'assets/' + bike + '.glb')
    if (items.length !== 1 || items[0].bytes !== asset.bytes || items[0].sha256 !== asset.hash)
      fail('packed manifest entry does not describe current asset')
  }
  report[bike] = {
    hash: asset.hash,
    bytes: asset.bytes,
    primitives: asset.totals.primitives,
    triangles: asset.totals.triangles,
    vertices: asset.totals.vertices,
    triangleDelta: asset.totals.triangles - before.totals.triangles,
    byteDelta: asset.bytes - before.bytes,
    packedPrimitiveDelta: asset.totals.primitives - before.totals.primitives,
    normalizedColor: asset.totals.colored,
    degenerateTriangles: asset.totals.zeroArea,
    materials: asset.materials,
    pivotPositions: Object.fromEntries(
      Object.entries(asset.pivots).map(([key, { t, q, s, parent }]) => [
        key,
        { t: rounded(t), q: rounded(q), s: rounded(s), parent },
      ]),
    ),
    bounds: Object.fromEntries(Object.entries(asset.bounds).map(([k, v]) => [k, rounded(v)])),
  }
  console.log(
    bike,
    asset.totals.triangles,
    'tris /',
    asset.totals.primitives,
    'primitives /',
    asset.bytes,
    'B',
    '(degenerate:',
    asset.totals.zeroArea,
    '/',
    before.totals.zeroArea + ')',
  )
}
const results =
  JSON.stringify({ manifestVerified: !!manifest, failures, reviews, report }, null, 2) + '\n'
if (reviews.length) console.warn(reviews.join('\n'))
if (process.env.AETHER_REPORT_FILE)
  await writeFile(process.env.AETHER_REPORT_FILE, results, { flag: 'wx' })
assert.deepEqual(failures, [])
