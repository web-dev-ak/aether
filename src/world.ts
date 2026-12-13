import * as T from 'three'
import { CHUNK } from './road'
import type { Data, Tile } from './terrain'
import type { Assets } from './assets'
import type { Settings } from './config'
import { Materials } from './materials'
const attr = (a: Float32Array, n = 3) => new T.BufferAttribute(a, n)
function mesh(d: Data, m: T.Material) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', attr(d.pos))
  g.setAttribute('color', attr(d.col))
  g.setAttribute('uv', attr(d.uv, 2))
  g.setIndex(new T.BufferAttribute(d.idx, 1))
  if (d.normal) g.setAttribute('normal', attr(d.normal))
  else if (!(m instanceof T.MeshBasicMaterial)) g.computeVertexNormals()
  const obj = new T.Mesh(g, m)
  obj.receiveShadow = true
  obj.userData.temporary = true
  return obj
}
export class Landscape extends Materials {
  broad: T.MeshBasicMaterial
  chunks = new Map<number, T.Group>()
  private grass = new Map<number, { geometry: T.BufferGeometry; starts: number[] }>()
  private station = 0
  private economical = false
  detail(reduced: boolean) {
    this.economical = reduced
    for (const [i, g] of this.chunks) this.lod(i, g)
  }
  pending = new Set<number>()
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  version = 0
  ms = 0
  origin = 0
  last = NaN
  constructor(
    public scene: T.Scene,
    assets: Assets,
    public c: Settings,
  ) {
    super(assets)
    this.broad = this.pine.clone()
    this.broad.map = assets.textures.island_tree_01
    this.broad.onBeforeCompile = this.pine.onBeforeCompile
    this.broad.customProgramCacheKey = () => 'broadleaf'
    this.worker.onmessage = (e) => {
      if (e.data.version !== this.version) return
      const tile = e.data.tile as Tile
      this.pending.delete(tile.index)
      if (Math.abs(tile.index - this.last) > 6 || this.chunks.has(tile.index)) return
      this.ms = tile.ms
      this.build(tile)
    }
  }
  build(tile: Tile) {
    const group = new T.Group()
    // Draw the pavement before the terrain underneath it. Depth rejection
    // avoids running the terrain lighting shader over the entire road.
    const land = mesh(tile.land, this.land)
    land.renderOrder = 1
    group.add(land, mesh(tile.pavement, this.road), mesh(tile.gravel, this.side))
    const blades = mesh(tile.grass, this.blades)
    blades.name = 'blades'
    group.add(blades)
    this.grass.set(tile.index, { geometry: blades.geometry, starts: tile.grassStarts })
    this.clipGrass(tile.index)
    const dummy = new T.Object3D(),
      mat = new T.Matrix4(),
      col = new T.Color()
    const batch = (
      geo: T.BufferGeometry,
      material: T.Material,
      rows: number[][],
      offset?: T.Matrix4,
      kind = '',
    ) => {
      if (!rows.length) return
      const inst = new T.InstancedMesh(geo, material, rows.length)
      inst.castShadow = kind !== 'stud'
      inst.receiveShadow = true
      rows.forEach(([x, y, z, yaw, a, b, p, r], i) => {
        dummy.position.set(x, y, z)
        dummy.rotation.set(p, yaw, r, 'YXZ')
        dummy.scale.set(a, 1, b)
        if (kind === 'chevron') material.side = T.DoubleSide
        if (kind === 'stones') dummy.scale.set(a, a * 0.73, a * b)
        if (kind === 'trees' || kind === 'grove') {
          dummy.rotation.set(0, yaw, 0)
          dummy.scale.setScalar(kind === 'grove' ? a * 0.69 : a)
          col
            .setHex(
              [
                0x92bc87, 0xb4ac95, 0x6dbd79, 0xb7c884, 0x9ab694, 0xff872d, 0xffafb9, 0xbf9667, 0xd2dde6,
                0x8d987b, 0x889176, 0xc8a856,
              ][b],
            )
            .multiplyScalar((0.83 + r * 0.74) * 1.14)
          if (b === 11)
            col
              .setHex(r < 0.22 ? 0xffb249 : r < 0.47 ? 0xffef81 : 0xacc285)
              .multiplyScalar(r < 0.47 ? 2.55 : 1.34)
          inst.setColorAt(i, col)
        }
        dummy.updateMatrix()
        mat.copy(dummy.matrix)
        if (offset) mat.multiply(offset)
        inst.setMatrixAt(i, mat)
      })
      inst.name = kind
      group.add(inst)
    }
    for (const [name, rows] of Object.entries(tile.props)) {
      if (name === 'trees') {
        for (const wide of [false, true]) {
          const subset = rows.filter(
            (row) =>
              ((row[5] === 11 && row[7] < 0.47) ||
                [2, 3, 4, 5, 6].includes(row[5]) ||
                (row[5] === 0 && row[7] < 0.055)) === wide,
          )
          if (!subset.length) continue
          const g = new T.BufferGeometry(),
            pos = [],
            uv = [],
            idx = [],
            crop = []
          for (let i = 0; i < 3; i++) {
            const radius = wide ? 0.49 : 0.202,
              x = Math.cos((i * Math.PI) / 3) * radius,
              z = Math.sin((i * Math.PI) / 3) * radius,
              j = i * 4
            pos.push(-x, 0, -z, x, 0, z, -x, 1, -z, x, 1, z)
            uv.push(0, 0.007, 1, 0.007, 0, 0.993, 1, 0.993)
            idx.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
          }
          for (const row of subset)
            crop.push(
              ...(wide
                ? [0, 1]
                : row[6] < 0.32
                  ? [0.002, 0.155]
                  : row[6] < 0.57
                    ? [0.777, 0.866]
                    : [0.869, 0.998]),
            )
          g.setAttribute('position', attr(new Float32Array(pos)))
          g.setAttribute('uv', attr(new Float32Array(uv), 2))
          g.setIndex(idx)
          g.setAttribute('crop', new T.InstancedBufferAttribute(new Float32Array(crop), 2))
          batch(g, wide ? this.broad : this.pine, subset, undefined, wide ? 'grove' : name)
        }
      } else if (name === 'stones') batch(this.stone, this.rock, rows, undefined, name)
      else if (name === 'stud') batch(this.stud, this.reflector, rows, undefined, name)
      else {
        const model = this.assets.models[name]
        model.updateMatrixWorld(true)
        model.traverse((obj) => {
          if (obj instanceof T.Mesh) batch(obj.geometry, obj.material, rows, obj.matrixWorld, name)
        })
      }
    }
    group.position.z = this.origin - tile.index * CHUNK
    this.chunks.set(tile.index, group)
    this.scene.add(group)
    this.lod(tile.index, group)
  }
  lod(i: number, g: T.Group) {
    const distance = Math.abs(i - this.last)
    // Retain prefetched data, skip distant draw calls in the reduced pass.
    g.visible = !this.economical || distance <= 3
    // Keep the terrain silhouette. Props four sections away are behind
    // at least 768 m of fog and can stay resident without a draw call.
    for (const o of g.children) {
      o.visible = o.name === 'blades' ? distance <= 1 : !o.name || distance <= 3
      if (o instanceof T.InstancedMesh) {
        const foliage = o.name === 'trees' || o.name === 'grove'
        const small = o.name === 'stones' || o.name === 'stud'
        if (small) o.visible = distance <= 1
        if (foliage) o.geometry.setDrawRange(0, distance >= 2 || this.economical ? 12 : 18)
        o.castShadow =
          distance <= 1 &&
          o.name !== 'stud' &&
          (!foliage || this.c.shadow > 1) &&
          (!this.economical || o.name !== 'stones')
      }
    }
  }
  private clipGrass(i: number) {
    const row = this.grass.get(i)
    if (!row) return
    const { geometry, starts } = row
    const step = CHUNK / (starts.length - 1)
    const local = this.station - i * CHUNK
    const radius = this.economical ? 44 : this.c.quality === 0 ? 58 : 105
    const first = Math.max(0, Math.floor((local - radius) / step))
    const last = Math.min(starts.length - 1, Math.ceil((local + radius) / step))
    if (first >= last) geometry.setDrawRange(0, 0)
    else geometry.setDrawRange(starts[first], starts[last] - starts[first])
  }
  remove(i: number) {
    this.grass.delete(i)
    const g = this.chunks.get(i)!
    g.traverse((m) => {
      if (m instanceof T.Mesh && (m.userData.temporary || m.name === 'trees' || m.name === 'grove'))
        m.geometry.dispose()
      if (m instanceof T.InstancedMesh) m.dispose()
    })
    g.removeFromParent()
    this.chunks.delete(i)
  }
  reset() {
    this.version++
    this.last = NaN
    this.pending.clear()
    for (const k of this.chunks.keys()) this.remove(k)
  }
  stream(s: number, origin: number) {
    const i = Math.floor(s / CHUNK)
    this.station = s
    for (let j = i - 1; j <= i + 1; j++) this.clipGrass(j)
    if (i === this.last) return
    this.last = i
    this.origin = origin
    this.width.value = this.c.width * 0.5
    this.dirt.value = this.c.surface
    const f = this.c.quality === 0 ? 3 : 5
    for (const [j, g] of this.chunks) {
      if (j < i - 3 || j > i + f) this.remove(j)
      else {
        g.position.z = origin - j * CHUNK
        this.lod(j, g)
      }
    }
    for (const k of [0, -1, 1, 2, -2, 3, -3, 4, 5]) {
      if (k > f || this.chunks.has(i + k) || this.pending.has(i + k)) continue
      this.pending.add(i + k)
      this.worker.postMessage({ c: this.c, i: i + k, version: this.version })
    }
  }
}
