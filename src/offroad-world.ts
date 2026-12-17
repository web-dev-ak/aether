import * as T from 'three'
import {
  createFreeTerrain, OFFROAD_RADIUS, OFFROAD_TILE, trailFrequency,
  type OffroadOptions, type OffroadTerrain,
} from './offroad-terrain'
import { art, dressing, offroadHorizonGeometry, offroadTileGeometry, unpackOffroadGeometry } from './offroad-mesh'
import type { OffroadJob, OffroadReply } from './offroad-jobs'
export * from './offroad-terrain'
export { offroadTileGeometry, offroadHorizonGeometry, OFFROAD_HORIZON } from './offroad-mesh'
function terrainMaterial(source: OffroadTerrain) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 })
  const shifts = {
    offroadSoilOrigin: { value: new T.Vector2() },
    offroadCurvePhase: { value: new T.Vector3() },
    offroadCurveAmplitude: { value: new T.Vector3(...source.form.amplitude) },
    offroadCurveAnchor: { value: source.trailAnchor },
    offroadTrailWidth: { value: source.form.width },
    offroadTrailActive: { value: source.trail ? 1 : 0 },
    offroadTrailColor: { value: art[source.region].path },
  }
  // Shade fine-grained earth and tire tracks without an extra decal mesh, world
  // textures, or a separate collision grid. Stable phase survives X/Z rebases.
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shifts)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vOffroadGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOffroadGround = (modelMatrix * vec4(position, 1.0)).xz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec2 vOffroadGround;
      uniform vec2 offroadSoilOrigin;
      uniform vec3 offroadCurvePhase, offroadCurveAmplitude, offroadTrailColor;
      uniform float offroadCurveAnchor, offroadTrailWidth, offroadTrailActive;
      float offroadHash(vec2 p) {
        p = mod(p, 512.0);
        vec3 p3 = fract(vec3(p.xyx) * .1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float offroadNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(offroadHash(i), offroadHash(i + vec2(1,0)), f.x),
          mix(offroadHash(i + vec2(0,1)), offroadHash(i + vec2(1,1)), f.x), f.y);
      }
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 soilCoord = vOffroadGround + offroadSoilOrigin;
      float boulders = offroadNoise(soilCoord * .125);
      float crumbles = offroadNoise(soilCoord * .5);
      float grain = offroadNoise(soilCoord * 3.);
      float pixels = length(fwidth(soilCoord));
      float earth = .82 + .23 * boulders + .13 * crumbles + .15 * (grain - .5) * (1. - smoothstep(.12, .9, pixels));
      if (offroadTrailActive > .5) {
        vec3 rates = vec3(${trailFrequency.map((n) => n.toFixed(5)).join(', ')});
        vec3 theta = offroadCurvePhase + vOffroadGround.y * rates;
        float center = dot(sin(theta), offroadCurveAmplitude) - offroadCurveAnchor;
        float derivative = dot(cos(theta), offroadCurveAmplitude * rates);
        float d = abs(vOffroadGround.x - center) * inversesqrt(1. + derivative * derivative);
        float trail = 1. - smoothstep(.66 * offroadTrailWidth, 1.23 * offroadTrailWidth, d);
        float ruts = 1. - smoothstep(.14, .49, abs(d - .75));
        float verge = smoothstep(.22, .7, d);
        // Bare tire paths, thin tufted centre and crumbling soil outside.
        float track = trail * mix(.47, .91, max(ruts, .43 * verge));
        vec3 worn = offroadTrailColor * (.91 + .19 * crumbles - .11 * ruts);
        diffuseColor.rgb = mix(diffuseColor.rgb, worn, track);
      }
      diffuseColor.rgb *= earth;
    `)
  }
  material.customProgramCacheKey = () => 'aether-offroad-1'
  function rebase(x: number, z: number) {
    shifts.offroadSoilOrigin.value.set(x % 4096, z % 4096)
    shifts.offroadCurvePhase.value.set(
      (source.phase[0] + z * trailFrequency[0]) % (2 * Math.PI),
      (source.phase[1] + z * trailFrequency[1]) % (2 * Math.PI),
      (source.phase[2] + z * trailFrequency[2]) % (2 * Math.PI),
    )
    shifts.offroadCurveAnchor.value = source.trailAnchor + x
    shifts.offroadTrailActive.value = source.trail ? 1 : 0
  }
  rebase(0, 0)
  return { material, rebase }
}


type GroundTile = {
  ix: number; iz: number
  ground: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  plants?: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
}

const tileKey = (x: number, z: number) => x + ':' + z
const drawOrder: [number, number][] = []
for (let dz = -OFFROAD_RADIUS; dz <= OFFROAD_RADIUS; dz++)
  for (let dx = -OFFROAD_RADIUS; dx <= OFFROAD_RADIUS; dx++) drawOrder.push([dx, dz])
drawOrder.sort((a, b) => Math.hypot(...a) - Math.hypot(...b))

/** An independent X/Z streamer, with no paved-road tiles or invisible lane constraints. */
export class OffroadWorld {
  readonly group = new T.Group()
  readonly terrain: OffroadTerrain
  private readonly tiles = new Map<string, GroundTile>()
  private readonly shaders: ReturnType<typeof terrainMaterial>
  private readonly plantMaterial = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.99 })
  private horizon?: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  private ix = Number.NaN
  private iz = Number.NaN
  private ox = 0
  private oz = 0
  private closed = false
  private worker?: Worker
  private serial = 0
  private pending?: { ix: number; iz: number; serial: number; reply?: OffroadReply }
  constructor(options: OffroadOptions) {
    this.terrain = createFreeTerrain(options)
    this.shaders = terrainMaterial(this.terrain)
    this.group.name = 'OffroadWorld'
    if (typeof Worker !== 'undefined') {
      try {
        this.worker = new Worker(new URL('./offroad-worker.ts', import.meta.url), { type: 'module' })
        this.worker.onmessage = (event: MessageEvent<OffroadReply>) => {
          if (this.pending?.serial === event.data.serial) this.pending.reply = event.data
        }
        this.worker.onerror = () => {
          this.worker?.terminate()
          this.worker = undefined
          this.pending = undefined
        }
      } catch {
        // Workers can be blocked by a host. The synchronous path uses the same geometry.
      }
    }
  }
  get tileCount() { return this.tiles.size }
  get dressingCount() { return [...this.tiles.values()].filter((tile) => tile.plants).length }
  covers(x: number, z: number) {
    return !this.closed && this.tiles.has(tileKey(Math.floor(x / OFFROAD_TILE), Math.floor(z / OFFROAD_TILE)))
  }
  private remove(tile: GroundTile) {
    tile.ground.removeFromParent()
    tile.ground.geometry.dispose()
    if (tile.plants) {
      tile.plants.removeFromParent()
      tile.plants.geometry.dispose()
    }
  }
  private position(tile: GroundTile) {
    tile.ground.position.set(tile.ix * OFFROAD_TILE - this.ox, 0, tile.iz * OFFROAD_TILE - this.oz)
    if (tile.plants) tile.plants.position.copy(tile.ground.position)
  }
  private makeTile(ix: number, iz: number, geometry = offroadTileGeometry(this.terrain, ix, iz)): GroundTile {
    const ground = new T.Mesh(geometry, this.shaders.material)
    ground.name = 'Offroad ground ' + tileKey(ix, iz)
    ground.receiveShadow = true
    const tile = { ix, iz, ground }
    this.group.add(ground)
    this.tiles.set(tileKey(ix, iz), tile)
    return tile
  }
  private queue(ix: number, iz: number) {
    const land: OffroadJob['land'] = [], dressing: OffroadJob['dressing'] = []
    for (const [dx, dz] of drawOrder) {
      const tx = ix + dx, tz = iz + dz, tile = this.tiles.get(tileKey(tx, tz))
      if (!tile) land.push([tx, tz])
      if (!tile?.plants && Math.max(Math.abs(dx), Math.abs(dz)) <= 1) dressing.push([tx, tz])
    }
    const { seed, region, trail } = this.terrain
    this.pending = { ix, iz, serial: ++this.serial }
    const job: OffroadJob = { ix, iz, land, dressing, source: { seed, region, trail }, serial: this.serial }
    this.worker!.postMessage(job)
  }
  private install(ix: number, iz: number, ready?: OffroadReply) {
    this.ix = ix
    this.iz = iz
    for (const [key, tile] of this.tiles)
      if (Math.abs(tile.ix - ix) > OFFROAD_RADIUS || Math.abs(tile.iz - iz) > OFFROAD_RADIUS) {
        this.remove(tile)
        this.tiles.delete(key)
      }
    const land = ready && new Map(ready.land)
    const scrub = ready && new Map(ready.dressing)
    for (const [dx, dz] of drawOrder) {
      const tx = ix + dx, tz = iz + dz, key = tileKey(tx, tz)
      const groundData = land?.get(key)
      const tile = this.tiles.get(key) ?? this.makeTile(tx, tz, groundData && unpackOffroadGeometry(groundData, 'land'))
      const close = Math.max(Math.abs(dx), Math.abs(dz)) <= 1
      if (close && !tile.plants) {
        const plantData = scrub?.get(key)
        const bushes = plantData ? unpackOffroadGeometry(plantData, 'dressing') : dressing(this.terrain, tx, tz)
        tile.plants = new T.Mesh(bushes, this.plantMaterial)
        tile.plants.name = 'Offroad scrub ' + key
        this.group.add(tile.plants)
      } else if (!close && tile.plants) {
        tile.plants.removeFromParent()
        tile.plants.geometry.dispose()
        delete tile.plants
      }
      this.position(tile)
    }
    const geometry = ready ? unpackOffroadGeometry(ready.horizon, 'horizon')
      : offroadHorizonGeometry(this.terrain, (ix + 0.5) * OFFROAD_TILE, (iz + 0.5) * OFFROAD_TILE)
    if (this.horizon) {
      this.horizon.geometry.dispose()
      this.horizon.geometry = geometry
    } else {
      this.horizon = new T.Mesh(geometry, this.shaders.material)
      this.horizon.name = 'Offroad distant horizon'
      this.group.add(this.horizon)
    }
  }
  /** Absolute X/Z for coverage, absolute origin X/Z for the local scene. */
  stream(x: number, z: number, originX = 0, originZ = 0) {
    if (this.closed || ![x, z, originX, originZ].every(Number.isFinite)) return
    const ix = Math.floor(x / OFFROAD_TILE), iz = Math.floor(z / OFFROAD_TILE)
    const rebase = this.ox !== originX || this.oz !== originZ
    if (rebase) {
      this.ox = originX
      this.oz = originZ
      this.shaders.rebase(originX, originZ)
    }
    let installed = false
    if (ix !== this.ix || iz !== this.iz) {
      // Startup/initial placement and discontinuous teleports should be ready
      // immediately. A moving rider already has several surrounding tiles.
      if (!this.worker || !this.covers(x, z)) {
        this.pending = undefined
        this.install(ix, iz)
        installed = true
      } else {
        const p = this.pending
        if (p?.reply) {
          this.pending = undefined
          if (p.ix === ix && p.iz === iz) {
            this.install(ix, iz, p.reply)
            installed = true
          }
        }
        // One outstanding job at a time: fast reversals never flood the worker.
        if (!installed && !this.pending) this.queue(ix, iz)
      }
    } else if (this.pending?.reply) {
      this.pending = undefined
    }
    if (rebase && !installed)
      for (const tile of this.tiles.values()) this.position(tile)
    if (rebase || installed)
      this.horizon?.position.set((this.ix + 0.5) * OFFROAD_TILE - originX, 0, (this.iz + 0.5) * OFFROAD_TILE - originZ)
  }
  update(x: number, z: number, originX = 0, originZ = 0) {
    this.stream(x, z, originX, originZ)
  }
  dispose() {
    if (this.closed) return
    this.closed = true
    this.pending = undefined
    this.worker?.terminate()
    this.worker = undefined
    for (const tile of this.tiles.values()) this.remove(tile)
    this.tiles.clear()
    this.horizon?.geometry.dispose()
    this.horizon?.removeFromParent()
    this.shaders.material.dispose()
    this.plantMaterial.dispose()
    this.group.removeFromParent()
  }
}
