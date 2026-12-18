import * as T from 'three'
import { CHUNK, originAt } from './road'
import { stoneScaleY } from './stone'
import { Obstacles } from './contact'
import type { Ride, State } from './physics'
import type { Data, GrassPlan, PackedGrass, TerrainTile } from './terrain'
import type { TerrainReply } from './terrain-jobs'
import type { Assets } from './assets'
import { MOOR, type Settings } from './config'
import { Materials } from './materials'
import { Canopy } from './canopy'
import { GroundShade } from './ground-shade'
import { turbine } from './turbine'
import { FirStand } from './fir'
import { sandstone } from './sandstone'
import { crag, cragBatches, cragCount, shoreline, surf } from './pacific'
import { waterLevel } from './ground'
import { viaductModel } from './viaduct-model'
import type { ArchTemplate } from './viaduct'
import { rearViewLayer } from './mirrors'
const attr = (a: Float32Array, n = 3) => new T.BufferAttribute(a, n)
function mesh(d: Data | PackedGrass, m: T.Material) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', attr(d.pos))
  g.setAttribute('color', new T.BufferAttribute(d.col, 3, d.col instanceof Uint16Array))
  g.setAttribute('uv', new T.BufferAttribute(d.uv, 2))
  if ('verge' in d && d.verge) g.setAttribute('verge', attr(d.verge, 2))
  g.setIndex(new T.BufferAttribute(d.idx, 1))
  if ('normal' in d && d.normal) g.setAttribute('normal', attr(d.normal))
  else if (!(m instanceof T.MeshBasicMaterial)) g.computeVertexNormals()
  const obj = new T.Mesh(g, m)
  obj.receiveShadow = true
  obj.userData.temporary = true
  return obj
}

// Keep all rows alongside the asphalt. Beyond the verge connect every fourth
// row with a triangle fan so the change of density leaves no open T-junctions.
// Neighbouring chunks always keep identical first and last rows.
export function rearTerrainIndex(columns: number, rows: number, centre: number) {
  const indices: number[] = []
  for (let j = 0; j < columns - 1; j++) {
    const a = Math.abs(j - centre) <= 8 ? 1 : 4
    const b = Math.abs(j + 1 - centre) <= 8 ? 1 : 4
    let left = 0,
      right = 0
    while (left < rows - 1 || right < rows - 1) {
      const u = left * columns + j,
        v = right * columns + j + 1
      if ((left + a <= right + b && left < rows - 1) || right === rows - 1) {
        left = Math.min(rows - 1, left + a)
        indices.push(u, v, left * columns + j)
      } else {
        right = Math.min(rows - 1, right + b)
        indices.push(u, v, right * columns + j + 1)
      }
    }
  }
  return new Uint16Array(indices)
}
// Only these settings affect the generated surface and its collision grid.
// Keep controls, time, camera, bike and audio live during a rebuild.
function terrainSettings(c: Settings) {
  const { seed, biome, width, bends, hills, peaks, density, surface, quality } = c
  return { seed, biome, width, bends, hills, peaks, density, surface, quality }
}

class TerrainRing {
  rearIndex?: Uint16Array
  chunks = new Map<number, T.Group>()
  obstacles = new Map<number, Obstacles>()
  grass = new Map<
    number,
    {
      strips: { first: number; end: number; blades: T.Mesh }[]
      starts: number[]
    }
  >()
  plans = new Map<number, GrassPlan>()
  constructor(public settings: ReturnType<typeof terrainSettings>) {}
  ready(i: number) {
    for (let j = i - 2; j <= i + 2; j++) {
      if (!this.chunks.has(j) || !this.obstacles.has(j)) return false
      if (Math.abs(i - j) <= 1 && !this.grass.has(j)) return false
    }
    return true
  }
}

export class Landscape extends Materials {
  readonly shelf = sandstone()
  private cliffs = Array.from({ length: cragCount }, (_, i) => crag(false, i))
  readonly cliff = this.cliffs[0]
  private farCliffs = Array.from({ length: cragCount }, (_, i) => crag(true, i))
  readonly seaLight = { value: 1 }
  readonly wash = surf(this.time, this.seaLight, this.coast, this.assets.textures.rock)
  private farShelf = sandstone(true)
  groundShade = new GroundShade()
  turbine = turbine(this.time)
  canopy: Canopy
  firs: FirStand
  deciduous: FirStand
  broad: T.MeshBasicMaterial
  private span: ReturnType<typeof viaductModel>['data']
  private active: TerrainRing
  private loading: TerrainRing
  // Three's default depth material is shared by skinned, instanced and
  // ordinary meshes. Keep a stable variant per scenery material when the
  // moving shadow frustum first intersects a new batch.
  private depths = new WeakMap<T.Material, T.MeshDepthMaterial>()
  get chunks() {
    return this.active.chunks
  }
  private get obstacles() {
    return this.active.obstacles
  }
  get rebuilding() {
    return this.active !== this.loading
  }
  get selected() {
    return { ...this.c, ...this.loading.settings }
  }
  stoneHeight(s: number, x: number, z: number, fx: number, fz: number) {
    const i = Math.floor(s / CHUNK)
    const local = s - i * CHUNK
    const sample = (j: number) => this.obstacles.get(j)?.stoneHeight(x, z, fx, fz) ?? 0
    const h = sample(i)
    if (local < 24) return Math.max(h, sample(i - 1))
    if (local > CHUNK - 24) return Math.max(h, sample(i + 1))
    return h
  }
  checkScenery(ride: Ride, previous: Pick<State, 's' | 'd'>) {
    if (!ride.offRoad) return
    const i = Math.floor(ride.state.s / CHUNK)
    this.obstacles.get(i)?.resolve(ride, previous)
    const local = ride.state.s - i * CHUNK
    if (local < 24) this.obstacles.get(i - 1)?.resolve(ride, previous)
    if (local > CHUNK - 24) this.obstacles.get(i + 1)?.resolve(ride, previous)
  }
  private station = 0
  private direction = 1
  private left = new T.Vector3()
  private right = new T.Vector3()
  private nearZ = 0
  private farZ = 0
  // The road is monotone in -Z. Project the horizontal view edges onto the
  // station axis and include the previous view during a camera sweep. The
  // predicted velocity dominates at speed, even when looking over a shoulder.
  private predict(m: State, camera: T.PerspectiveCamera) {
    const p = camera.projectionMatrix.elements
    const a = -this.left.set((p[8] - 1) / p[0], 0, -1).applyQuaternion(camera.quaternion).z
    const b = -this.right.set((p[8] + 1) / p[0], 0, -1).applyQuaternion(camera.quaternion).z
    const near = Math.min(0, a, b),
      far = Math.max(0, a, b)
    const sweep = Math.min(near, this.nearZ) + Math.max(far, this.farZ)
    this.nearZ = near
    this.farZ = far
    const heading = m.heading + 0.45 * m.yawRate
    const travel = m.v * Math.cos(heading) - m.side * Math.sin(heading)
    const bias = travel + 6 * Math.max(-1, Math.min(1, sweep))
    // Hysteresis keeps a sideways pan from churning the two outer tiles.
    if (Math.abs(bias) > 4) this.direction = Math.sign(bias)
  }
  private economical = false
  detail(reduced: boolean) {
    this.economical = reduced
    for (const [i, g] of this.chunks) this.lod(i, g)
  }
  pending = new Set<number>()
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  version = 0
  canopyVersion = 0
  ms = 0
  origin = 0
  last = NaN
  constructor(
    public scene: T.Scene,
    assets: Assets,
    public c: Settings,
    private container: T.Object3D = scene,
  ) {
    super(assets)
    this.active = this.loading = new TerrainRing(terrainSettings(c))
    this.broad = this.pine.clone()
    this.broad.map = assets.textures.island_tree_01
    this.broad.onBeforeCompile = this.pine.onBeforeCompile
    this.broad.customProgramCacheKey = () => 'broadleaf'
    this.canopy = new Canopy(assets)
    this.firs = new FirStand(
      assets.textures.fir,
      this.wind,
      this.time,
      this.snow,
      this.firReach,
      false,
      assets.textures.bark,
    )
    this.deciduous = new FirStand(
      assets.textures.island_tree_01,
      this.wind,
      this.time,
      this.snow,
      this.firReach,
      true,
      assets.textures.bark,
    )
    this.container.add(this.firs, this.deciduous)
    this.canopy.receive(this.deciduous.material, true)
    for (const surface of [this.road, this.side, this.land]) this.groundShade.receive(surface)
    this.canopy.receive(this.firs.material, true)
    for (const surface of [this.land, this.side, this.road, this.rock, this.blades, this.bark])
      this.canopy.receive(surface)
    this.canopy.receive(this.pine, true)
    this.canopy.receive(this.broad, true)
    const { template, data } = viaductModel(assets.models.viaduct)
    this.span = data
    if (template.pos.length)
      this.worker.postMessage({ template }, [template.pos.buffer, template.normal.buffer])
    this.worker.onmessage = (e: MessageEvent<TerrainReply>) => this.receive(e.data)
  }
  private receive(reply: TerrainReply) {
    const { i, version } = reply
    this.pending.delete(i)
    if (version === this.version && this.inRange(i, this.loading)) {
      this.ms = reply.ms
      if (reply.tile && !this.loading.chunks.has(i)) {
        // Terrain, all colliders and the current origin become visible together.
        this.build(reply.tile, reply.arch)
        this.loading.plans.set(i, reply.plan)
      } else if (reply.detail && this.loading.chunks.has(i)) {
        this.buildGrass(i, reply.detail.strips, reply.detail.grassStarts)
      }
    }
    this.schedule()
  }
  private get ahead() {
    return this.loading.settings.quality === 0 ? 3 : 5
  }
  private inRange(i: number, ring: TerrainRing) {
    const delta = (i - this.last) * this.direction
    const reach = ring === this.loading ? this.ahead : ring.settings.quality === 0 ? 3 : 5
    return delta >= -3 && delta <= reach
  }
  // Keep just one job in flight. A turn or settings change can then replace
  // all queued work without waiting for an old ring of distant terrain.
  private schedule() {
    if (this.pending.size || !Number.isFinite(this.last)) return
    const ground = (delta: number) => {
      const i = this.last + delta
      if (this.loading.chunks.has(i)) return false
      this.pending.add(i)
      this.worker.postMessage({ c: this.selected, i, version: this.version })
      return true
    }
    // Cover movement in either direction before expanding decorative geometry.
    for (const k of [0, -1, 1, -2]) if (ground(k)) return
    const expand = (delta: number) => {
      const i = this.last + delta
      const plan = this.loading.plans.get(i)
      if (!plan) return false
      this.pending.add(i)
      this.loading.plans.delete(i)
      this.worker.postMessage({ plan, i, version: this.version }, [plan.roots.buffer])
      return true
    }
    const lead = this.direction
    if (expand(0) || expand(lead) || expand(-lead)) return
    if (ground(2) || expand(2 * lead) || expand(-2 * lead)) return
    if (ground(3 * lead) || ground(-3 * lead)) return
    for (let k = 4; k <= this.ahead; k++) if (ground(k * lead)) return
  }
  nearDetailReady() {
    const { grass } = this.active
    return grass.has(this.last) && grass.has(this.last - 1) && grass.has(this.last + 1)
  }
  buildGrass(i: number, data: PackedGrass[], starts: number[]) {
    const group = this.loading.chunks.get(i)!
    const verge = new T.Group()
    verge.name = 'blades'
    group.add(verge)
    const strips = []
    for (const strip of data) {
      if (!strip.idx.length) continue
      const blades = mesh(strip, this.blades)
      blades.renderOrder = 3
      blades.name = 'blades'
      blades.visible = false
      verge.add(blades)
      strips.push({ first: strip.first, end: strip.end, blades })
    }
    // Empty chunks (snow, tunnels) must still count as complete.
    this.loading.grass.set(i, { strips, starts })
    if (!this.rebuilding) this.clipGrass(i)
    this.lod(i, group)
  }
  build(tile: TerrainTile, arch?: ArchTemplate) {
    const group = new T.Group()
    // Draw the pavement before the terrain underneath it. Depth rejection
    // avoids running the terrain lighting shader over the entire road.
    const land = mesh(tile.land, this.land)
    land.renderOrder = 1
    land.layers.enable(2)
    const road = mesh(tile.pavement, this.road),
      gravel = mesh(tile.gravel, this.side)
    road.layers.enable(rearViewLayer)
    gravel.layers.enable(rearViewLayer)
    group.add(land, road, gravel)
    if (arch) {
      const structure = mesh({ ...this.span, ...arch }, this.concrete)
      structure.name = 'viaduct'
      structure.castShadow = true
      structure.layers.enable(2)
      structure.layers.enable(4)
      structure.layers.enable(rearViewLayer)
      group.add(structure)
    }
    if (tile.hasCoast) {
      const foam = new T.Mesh(shoreline(tile, waterLevel(this.loading.settings)), this.wash)
      foam.userData.temporary = true
      foam.name = 'surf'
      group.add(foam)
    }
    if (tile.timber.idx.length) {
      const wood = mesh(tile.timber, this.bark)
      wood.name = 'timber'
      wood.userData.starts = tile.timberStarts
      group.userData.timber = wood
      group.add(wood)
    }
    if (this.loading.settings.quality > 0) {
      if (!this.loading.rearIndex) {
        const rows = tile.pavement.pos.length / 6
        const cols = tile.land.pos.length / (3 * rows)
        const x = (tile.pavement.pos[0] + tile.pavement.pos[3]) / 2
        let centre = 0
        for (let j = 1; j < cols; j++)
          if (Math.abs(tile.land.pos[3 * j] - x) < Math.abs(tile.land.pos[3 * centre] - x)) centre = j
        this.loading.rearIndex = rearTerrainIndex(cols, rows, centre)
      }
      // Share the vertex buffers and material. Only the element buffer changes.
      const g = new T.BufferGeometry()
      for (const [name, attr] of Object.entries(land.geometry.attributes)) g.setAttribute(name, attr)
      g.setIndex(new T.BufferAttribute(this.loading.rearIndex, 1))
      const rear = new T.Mesh(g, this.land)
      rear.layers.set(rearViewLayer)
      rear.userData.temporary = true
      rear.receiveShadow = true
      rear.renderOrder = land.renderOrder
      land.add(rear)
    }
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
      if (kind !== 'stones' && kind !== 'stud' && kind !== 'chips') inst.layers.enable(rearViewLayer)
      if (kind !== 'trees' && kind !== 'grove' && kind !== 'stud') {
        let depth = this.depths.get(material)
        if (!depth) {
          depth = new T.MeshDepthMaterial()
          this.depths.set(material, depth)
        }
        inst.customDepthMaterial = depth
      }
      inst.castShadow = kind !== 'stud'
      inst.receiveShadow = true
      rows.forEach(([x, y, z, yaw, a, b, p, r, shrub], i) => {
        dummy.position.set(x, y, z)
        dummy.rotation.set(p, yaw, r, 'YXZ')
        dummy.scale.set(a, 1, b)
        if (kind === 'windmill') dummy.scale.setScalar(a)
        if (kind === 'ledges') {
          dummy.scale.set(a, b, a * p)
          dummy.rotation.set(0, yaw, 0)
          inst.setColorAt(i, col.setHex(0xffad83).multiplyScalar(1.18 + 0.37 * r))
        }
        if (kind === 'crags') {
          dummy.scale.set(a, b, a * p)
          dummy.rotation.set(0, yaw, 0)
          inst.setColorAt(i, col.setHex(0xcac6bf).multiplyScalar(0.82 + 0.33 * r))
        }
        if (kind === 'chevron') material.side = T.DoubleSide
        if (kind === 'stones' || kind === 'chips') {
          dummy.scale.set(a, stoneScaleY(a, yaw), a * b)
          inst.setColorAt(
            i,
            col.setHex(p === 7 ? 0xffa175 : p === 1 ? 0xc8bdc1 : p === MOOR ? 0x9f978b : 0xd6d4cc),
          )
          dummy.rotation.set(0, yaw, 0, 'YXZ')
        }
        if (kind === 'trees' || kind === 'grove') {
          dummy.rotation.set(0, yaw, 0)
          const height = kind === 'grove' ? a * 0.69 : a
          const crown = 0.72 + 0.49 * p
          dummy.scale.set(height * crown, height, height * (1.19 - 0.33 * r))
          col
            .setHex(
              [
                0x92bc87, 0xb4ac95, 0x6dbd79, 0xb7c884, 0x9ab694, 0xff872d, 0xffafb9, 0xbf9667, 0xd2dde6,
                0x8d987b, 0x889176, 0xc8a856, 0xa2ad6f, 0x719565, 0x85875d,
              ][b],
            )
            .multiplyScalar((0.83 + r * 0.74) * 1.14)
          if (b === 5 || b === 6)
            col
              .setHex(
                b === 5
                  ? p < 0.26
                    ? 0xc5481e
                    : p < 0.61
                      ? 0xef8f22
                      : 0xc5a03e
                  : p < 0.52
                    ? 0xff9cb9
                    : 0xffdce6,
              )
              .multiplyScalar(b === 5 ? 1.65 : 2.4)
          if (b === 11)
            col
              .setHex(r < 0.22 ? 0xffb249 : r < 0.47 ? 0xffef81 : 0xacc285)
              .multiplyScalar(r < 0.47 ? 2.55 : 1.34)
          if (shrub) {
            dummy.scale.set(a * (1.7 + r * 0.62), a, a * (2.1 - p * 0.48))
            const dry = b === MOOR || b === 7
            const tints = dry
              ? [0xccad72, 0xb5ae83, 0xc99a51]
              : b === 5
                ? [0xd27a28, 0xa8a33c, 0xbc5721]
                : [0x9ea954, 0x7bac54, 0x749869]
            col.setHex(tints[Math.floor(p * 3)]).multiplyScalar(1.15 + r * 0.92)
          }
          inst.setColorAt(i, col)
        }
        dummy.updateMatrix()
        mat.copy(dummy.matrix)
        if (offset) mat.multiply(offset)
        inst.setMatrixAt(i, mat)
      })
      if (kind === 'trees' || kind === 'grove') {
        inst.renderOrder = 2
        inst.layers.enable(3)
        inst.layers.enable(2)
      }
      inst.name = kind
      group.add(inst)
    }
    for (const [name, rows] of Object.entries(tile.props)) {
      if (name === 'shrubs') continue
      if (name === 'trees') {
        for (const wide of [false, true]) {
          const subset = rows.filter(
            (row) =>
              ((row[5] === 11 && row[7] < 0.47) ||
                [2, 3, 4, 6, 12].includes(row[5]) ||
                (row[5] === 5 && row[7] > 0.13) ||
                (row[5] === 0 && row[7] < 0.19)) === wide,
          )
          if (wide && tile.props.shrubs) subset.push(...tile.props.shrubs)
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
          g.setAttribute('cardRank', new T.Float32BufferAttribute([0,0,0,0,1,1,1,1,2,2,2,2], 1))
          g.setAttribute('detailActive', new T.InstancedBufferAttribute(new Float32Array(subset.length), 1).setUsage(T.DynamicDrawUsage))
          batch(g, wide ? this.broad : this.pine, subset, undefined, wide ? 'grove' : name)
        }
      } else if (name === 'windmill')
        batch(this.turbine.geometry, this.turbine.material, rows, undefined, name)
      else if (name === 'stones') batch(this.stone, this.rock, rows, undefined, name)
      else if (name === 'riprap') batch(this.chip, this.rock, rows, undefined, 'stones')
      else if (name === 'chips') batch(this.chip, this.rock, rows, undefined, name)
      else if (name === 'ledges') batch(this.shelf, this.sediment, rows, undefined, name)
      else if (name === 'crags') {
        for (const { variant, instances } of cragBatches(this.loading.settings.seed, tile.index, rows))
          batch(this.cliffs[variant], this.granite, instances, undefined, name)
      } else if (name === 'stud') batch(this.stud, this.reflector, rows, undefined, name)
      else {
        const model = this.assets.models[name]
        model.updateMatrixWorld(true)
        model.traverse((obj) => {
          if (obj instanceof T.Mesh) batch(obj.geometry, obj.material, rows, obj.matrixWorld, name)
        })
      }
    }
    group.position.z = this.origin - tile.index * CHUNK
    this.groundShade.attach(group, tile)
    this.loading.obstacles.set(tile.index, new Obstacles(tile))
    this.loading.chunks.set(tile.index, group)
    if (!this.rebuilding) {
      if (Math.abs(tile.index - this.last) <= 1) this.canopyVersion++
      this.container.add(group)
    }
    this.lod(tile.index, group)
  }
  lod(i: number, g: T.Group) {
    const distance = Math.abs(i - this.last)
    // Retain prefetched data, skip distant draw calls in the reduced pass.
    g.visible = !this.economical || distance <= 2
    // Keep the terrain silhouette. Props four sections away are behind
    // at least 768 m of fog and can stay resident without a draw call.
    for (const o of g.children) {
      o.visible = o.name === 'blades' ? distance <= 1 : !o.name || distance <= 3
      if (o.name === 'timber') {
        o.visible = distance <= 1
        o.castShadow = o.visible && !this.economical
      }
      if (o instanceof T.InstancedMesh) {
        if (o.name === 'ledges')
          o.geometry = distance > 1 || this.economical ? this.farShelf : this.shelf
        if (o.name === 'crags') {
          const family = distance > 1 || this.economical ? this.farCliffs : this.cliffs
          o.geometry = family[o.geometry.userData.variant]
        }
        const foliage = o.name === 'trees' || o.name === 'grove'
        const small = o.name === 'stones' || o.name === 'stud' || o.name === 'chips'
        if (small) o.visible = distance <= 1
        if (this.economical && distance > 1 && !foliage) o.visible = false
        if (foliage)
          o.geometry.setDrawRange(
            0,
            this.economical && distance >= 2 ? 6 : distance >= 2 || this.economical ? 12 : 18,
          )
        o.castShadow =
          distance <= 1 &&
          o.name !== 'stud' &&
          o.name !== 'chips' &&
          (!this.economical || (o.name !== 'ledges' && o.name !== 'crags')) &&
          o.name !== 'windmill' &&
          !foliage &&
          (!this.economical || o.name !== 'stones')
      }
    }
  }
  private clipGrass(i: number) {
    const local = this.station - i * CHUNK
    const wood = this.active.chunks.get(i)?.userData.timber as T.Mesh | undefined
    if (wood) {
      const starts = wood.userData.starts as number[]
      const n = starts.length - 1,
        radius = this.economical ? 60 : 115
      const lo = starts[Math.min(n, Math.max(0, Math.floor(((local - radius) * n) / CHUNK)))]
      const hi = starts[Math.max(0, Math.min(n, Math.ceil(((local + radius) * n) / CHUNK)))]
      wood.geometry.setDrawRange(lo, Math.max(0, hi - lo))
    }
    const row = this.active.grass.get(i)
    if (!row) return
    const { strips, starts } = row
    const step = CHUNK / (starts.length - 1)
    const radius = this.economical ? 32 : this.c.quality === 0 ? 58 : 105
    const first = Math.max(0, Math.floor((local - radius) / step))
    const last = Math.min(starts.length - 1, Math.ceil((local + radius) / step))
    for (const strip of strips) {
      const lo = Math.max(first, strip.first)
      const hi = Math.min(last, strip.end)
      const count = lo < hi ? starts[hi] - starts[lo] : 0
      // Three uploads the entire buffer before it checks drawRange. Hide
      // inactive strips from traversal so untouched rows stay on the CPU.
      strip.blades.visible = count > 0
      if (count > 0) strip.blades.geometry.setDrawRange(starts[lo] - starts[strip.first], count)
    }
  }
  private remove(ring: TerrainRing, i: number) {
    ring.obstacles.delete(i)
    ring.plans.delete(i)
    ring.grass.delete(i)
    const g = ring.chunks.get(i)!
    g.traverse((m) => {
      if (m instanceof T.Mesh && (m.userData.temporary || m.name === 'trees' || m.name === 'grove'))
        m.geometry.dispose()
      if (m instanceof T.InstancedMesh) m.dispose()
    })
    g.removeFromParent()
    ring.chunks.delete(i)
  }
  private clear(ring: TerrainRing) {
    for (const k of ring.chunks.keys()) this.remove(ring, k)
  }
  // A saved trip can move to a different station immediately. In that case
  // keep the loading guard, never simulate on a different route's contacts.
  reset(next = this.c, relocate = false) {
    this.version++
    if (this.rebuilding) this.clear(this.loading)
    this.loading = new TerrainRing(terrainSettings(next))
    // Keep the existing worker request in flight. Its version is now stale.
    if (relocate || !this.coversRide(this.station)) {
      this.clear(this.active)
      this.active = this.loading
      Object.assign(this.c, this.active.settings)
      this.last = NaN
      this.canopyVersion++
      return
    }
    Object.assign(this.c, this.active.settings)
    this.schedule()
  }
  // Only called at a frame boundary, before the first physics tick. A reply
  // arriving in the middle of a turn must use the current floating origin.
  activate(s: number) {
    const i = Math.floor(s / CHUNK)
    if (!this.rebuilding || !this.loading.ready(i)) return false
    const outgoing = this.active
    this.active = this.loading
    Object.assign(this.c, this.active.settings)
    this.last = NaN
    this.stream(s, originAt(s))
    for (const g of this.chunks.values()) this.container.add(g)
    this.canopyVersion++
    this.clear(outgoing)
    return true
  }
  // A chunk and its contacts are installed together in build(). Keep the
  // previous draw tile, plus a margin for contacts (24 m) and the longest
  // allowed fixed-step catch-up before crossing either edge of this tile.
  coversRide(s: number) {
    const i = Math.floor(s / CHUNK)
    const local = s - i * CHUNK
    return (
      this.chunks.has(i) &&
      this.chunks.has(i - 1) &&
      (local <= CHUNK - 48 || this.chunks.has(i + 1)) &&
      (local >= 48 || this.chunks.has(i - 2))
    )
  }
  stream(s: number, origin: number, motion?: State, camera?: T.PerspectiveCamera) {
    const i = Math.floor(s / CHUNK)
    const direction = this.direction
    if (motion && camera) this.predict(motion, camera)
    this.station = s
    for (let j = i - 1; j <= i + 1; j++) this.clipGrass(j)
    if (i === this.last && direction === this.direction) return
    this.last = i
    this.origin = origin
    this.width.value = this.c.width * 0.5
    this.dirt.value = this.c.surface
    if (this.rebuilding) {
      for (const j of this.loading.chunks.keys())
        if (!this.inRange(j, this.loading)) this.remove(this.loading, j)
    }
    for (const [j, g] of this.chunks) {
      if (!this.inRange(j, this.active)) this.remove(this.active, j)
      else {
        g.position.z = origin - j * CHUNK
        this.lod(j, g)
      }
    }
    this.schedule()
  }
}
