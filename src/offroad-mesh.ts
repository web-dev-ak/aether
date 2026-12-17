import * as T from 'three'
import { random } from './config'
import { cap, OFFROAD_RADIUS, OFFROAD_STEP, OFFROAD_TILE, ramp, type OffroadTerrain } from './offroad-terrain'
export const art = [
  { ground: 0x778052, dry: 0xba9a5f, stone: 0x81786b, moss: 0x5f773e, path: 0x9f805a, green: 0x6d8046, straw: 0xbc9b5c, wind: 0.4 },
  { ground: 0x434349, dry: 0x755749, stone: 0x656373, moss: 0x748d38, path: 0x605c5a, green: 0x586d32, straw: 0x9a9461, wind: 0.2 },
  { ground: 0x95855c, dry: 0xc5ae7b, stone: 0x786e61, moss: 0x777749, path: 0xbe9d6e, green: 0x777b50, straw: 0xd2ae6c, wind: 0.74 },
  { ground: 0x967a54, dry: 0xc5a278, stone: 0x9b6650, moss: 0x7f8550, path: 0xbd9e77, green: 0x777745, straw: 0xb59b59, wind: 0.42 },
].map((p) => ({
  ...p, ground: new T.Color(p.ground), dry: new T.Color(p.dry), stone: new T.Color(p.stone),
  moss: new T.Color(p.moss), path: new T.Color(p.path), green: new T.Color(p.green), straw: new T.Color(p.straw),
}))
const segments = OFFROAD_TILE / OFFROAD_STEP
const stride = segments + 1
const groundIndex = new Uint16Array(segments * segments * 6)
for (let z = 0, i = 0; z < segments; z++)
  for (let x = 0; x < segments; x++) {
    const p = z * stride + x
    groundIndex.set([p, p + stride, p + 1, p + stride, p + stride + 1, p + 1], i)
    i += 6
  }

function groundColor(source: OffroadTerrain, out: T.Color, x: number, y: number, z: number, incline: number) {
  const a = art[source.region]
  const n = source.noise
  const patch = n(x * 0.011 + 11, z * 0.012 - 6)
  const grain = n(x * 0.061, z * 0.055 + 14)
  const high = y - source.levelAtSpawn
  if (source.region === 0) {
    const dry = ramp(-0.44, 0.53, patch + 0.28 * grain)
    const scree = ramp(0.23, 0.63, incline) * (0.62 + 0.38 * ramp(18, 74, high))
    out.copy(a.ground).lerp(a.dry, dry * 0.84).lerp(a.stone, scree * 0.85)
  } else if (source.region === 1) {
    const lava = n(x * 0.004 - 7, z * 0.006 + 2)
    const rhyolite = ramp(0.11, 0.61, lava + 0.4 * incline) * ramp(0.05, 0.51, incline + high * 0.007)
    const moss = ramp(0.15, 0.61, patch - 0.32 * grain - 0.33 * incline) * (1 - 0.7 * rhyolite)
    const layers = 0.57 + 0.22 * Math.sin(y * 0.38 + x * 0.011 + patch * 1.5)
    out.copy(a.ground).lerp(a.stone, 0.29 * ramp(0.03, 0.52, incline))
      .lerp(a.dry, rhyolite * layers).lerp(a.moss, moss * 0.91)
  } else if (source.region === 2) {
    const dust = ramp(-0.62, 0.54, patch + grain * 0.32)
    const shelf = ramp(0.2, 0.62, incline)
    out.copy(a.ground).lerp(a.dry, 0.31 + 0.65 * dust)
      .lerp(a.stone, shelf * (0.52 + 0.26 * Math.cos(y * 0.6 + patch))).lerp(a.moss, 0.12 * (1 - dust))
  } else {
    const strata = 0.55 + 0.32 * Math.sin(y * 0.54 + x * 0.034 + z * 0.009 + 0.7 * patch) +
      0.13 * Math.cos(y * 1.7 + patch)
    const shelf = ramp(0.12, 0.55, incline)
    const wash = (1 - ramp(0.07, 0.32, incline)) * ramp(0.17, 0.6, patch - high * 0.02)
    out.copy(a.ground).lerp(a.dry, 0.45 + 0.42 * ramp(-0.45, 0.61, patch))
      .lerp(a.stone, shelf * strata * 0.94).lerp(a.moss, 0.56 * wash)
  }
  return out.multiplyScalar(0.92 + 0.10 * grain + 0.15 * patch)
}

/** Exact mesh triangles queried by OffroadTerrain.height, with stitched normals at all four edges. */
export function offroadTileGeometry(source: OffroadTerrain, tileX: number, tileZ: number) {
  const size = stride * stride * 3
  const pos = new Float32Array(size)
  const col = new Float32Array(size)
  const normal = new Float32Array(size)
  const baseX = tileX * OFFROAD_TILE, baseZ = tileZ * OFFROAD_TILE
  const padded = stride + 2
  const values = new Float32Array(padded * padded)
  for (let z = -1; z <= stride; z++)
    for (let x = -1; x <= stride; x++)
      values[(z + 1) * padded + x + 1] = source.vertexHeight(baseX + x * OFFROAD_STEP, baseZ + z * OFFROAD_STEP)
  const tint = new T.Color()
  for (let z = 0, i = 0; z < stride; z++)
    for (let x = 0; x < stride; x++, i += 3) {
      const j = (z + 1) * padded + x + 1
      const y = values[j], localX = x * OFFROAD_STEP, localZ = z * OFFROAD_STEP
      const dx = (values[j + 1] - values[j - 1]) / (2 * OFFROAD_STEP)
      const dz = (values[j + padded] - values[j - padded]) / (2 * OFFROAD_STEP)
      const len = Math.hypot(dx, 1, dz)
      pos[i] = localX; pos[i + 1] = y; pos[i + 2] = localZ
      normal[i] = -dx / len; normal[i + 1] = 1 / len; normal[i + 2] = -dz / len
      const c = groundColor(source, tint, baseX + localX, y, baseZ + localZ, Math.hypot(dx, dz))
      col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.BufferAttribute(normal, 3))
  g.setAttribute('color', new T.BufferAttribute(col, 3))
  g.setIndex(new T.BufferAttribute(groundIndex, 1))
  g.computeBoundingSphere()
  return g
}

/** The first outline exactly follows the 3 m edge of the active square.
 * Outside it, silhouettes progressively widen to the camera's far plane.
 */
export const OFFROAD_HORIZON = 6144
const outerRing = (OFFROAD_RADIUS + 0.5) * OFFROAD_TILE
const radii = [outerRing, 384, 480, 672, 960, 1536, 2304, 3456, 4800, OFFROAD_HORIZON]
const along = (2 * OFFROAD_RADIUS + 1) * segments
const around = 4 * along
const horizonIndices = new Uint16Array((radii.length - 1) * around * 6)
for (let row = 0, n = 0; row < radii.length - 1; row++)
  for (let i = 0; i < around; i++) {
    const a = row * around + i, b = row * around + ((i + 1) % around)
    horizonIndices.set([a, b, a + around, b, b + around, a + around], n)
    n += 6
  }
export function offroadHorizonGeometry(source: OffroadTerrain, centerX: number, centerZ: number) {
  const pos = new Float32Array(radii.length * around * 3)
  const col = new Float32Array(pos.length), norm = new Float32Array(pos.length)
  const tint = new T.Color()
  for (let q = 0; q < radii.length; q++) {
    const r = radii[q], ds = q === 0 ? OFFROAD_STEP : Math.max(OFFROAD_STEP, r / 92)
    for (let j = 0; j < around; j++) {
      const t = (j % along) / along
      const alongSide = -r + 2 * r * t
      const side = Math.floor(j / along)
      // On the shared near ring multiply integer grid positions, not fractions.
      const mid = q === 0 ? -r + (j % along) * OFFROAD_STEP : alongSide
      const lx = side === 0 ? mid : side === 1 ? r : side === 2 ? -mid : -r
      const lz = side === 0 ? -r : side === 1 ? mid : side === 2 ? r : -mid
      const x = centerX + lx, z = centerZ + lz, y = source.vertexHeight(x, z)
      const dx = (source.vertexHeight(x + ds, z) - source.vertexHeight(x - ds, z)) / (2 * ds)
      const dz = (source.vertexHeight(x, z + ds) - source.vertexHeight(x, z - ds)) / (2 * ds)
      const k = (q * around + j) * 3
      const mag = Math.hypot(dx, 1, dz)
      pos[k] = lx; pos[k + 1] = y; pos[k + 2] = lz
      norm[k] = -dx / mag; norm[k + 1] = 1 / mag; norm[k + 2] = -dz / mag
      const c = groundColor(source, tint, x, y, z, Math.hypot(dx, dz))
      col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.BufferAttribute(norm, 3))
  g.setAttribute('color', new T.BufferAttribute(col, 3))
  g.setIndex(new T.BufferAttribute(horizonIndices, 1))
  g.computeBoundingSphere()
  return g
}

/** Low scrub/stone silhouettes are visual, not collision obstacles. */
export function dressing(source: OffroadTerrain, tileX: number, tileZ: number) {
  const r = random(source.seed ^ Math.imul(tileX, 0x27d4eb2d) ^ Math.imul(tileZ, 0x165667b1) ^ Math.imul(source.region + 1, 0x6c8e9cf5))
  const baseX = tileX * OFFROAD_TILE, baseZ = tileZ * OFFROAD_TILE
  const a = art[source.region]
  const p: number[] = [], col: number[] = [], indices: number[] = []
  const color = new T.Color()
  function vertex(x: number, y: number, z: number, brightness = 1) {
    p.push(x, y, z)
    col.push(color.r * brightness, color.g * brightness, color.b * brightness)
  }
  const n = source.noise
  const attempts = Math.floor(source.form.foliage * 2.25)
  for (let i = 0; i < attempts; i++) {
    const x = r() * OFFROAD_TILE, z = r() * OFFROAD_TILE, wx = baseX + x, wz = baseZ + z
    if ((source.trail && source.trailDistance(wx, wz) < source.form.width * 1.32) ||
        r() > 0.42 + 0.48 * n(wx * 0.024 + 9, wz * 0.026)) continue
    const y = source.height(wx, wz) - 0.038
    const straw = source.region === 1 ? 0.21 * r() : cap(0.38 + 0.72 * n(wx * 0.042, wz * 0.05 - 4))
    const size = (0.22 + 0.45 * r()) * (source.region === 1 ? 0.52 : source.region === 2 ? 0.75 : 1)
    const count = source.region === 1 ? 3 : 5
    const direction = r() * 2 * Math.PI
    color.copy(a.green).lerp(a.straw, straw).multiplyScalar(0.65 + 0.53 * r())
    for (let k = 0; k < count; k++) {
      const theta = direction + k * 2.39996
      const dx = Math.cos(theta), dz = Math.sin(theta)
      const spread = (0.09 + 0.28 * r()) * size
      const tilt = (0.35 + 0.65 * r()) * size
      const height = size * (0.53 + 0.46 * r())
      const width = size * (source.region === 1 || source.region === 2 ? 0.21 : 0.10) * (0.62 + 0.38 * r())
      const wind = a.wind * size * 0.48
      const q = p.length / 3, startX = x + dx * spread, startZ = z + dz * spread
      vertex(startX - dz * width, y, startZ + dx * width, 0.51)
      vertex(startX + dz * width, y, startZ - dx * width, 0.57)
      vertex(startX + dx * tilt * 0.3 - dz * width * 0.63 + wind * 0.36, y + height * 0.68, startZ + dz * tilt * 0.3 + dx * width * 0.63, 1.05)
      vertex(startX + dx * tilt * 0.3 + dz * width * 0.63 + wind * 0.36, y + height * 0.68, startZ + dz * tilt * 0.3 - dx * width * 0.63, 0.98)
      vertex(startX + dx * tilt + wind, y + height, startZ + dz * tilt - wind * 0.24, 1.14)
      indices.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 2, q + 3, q + 4)
    }
  }
  for (let i = 0; i < source.form.stones; i++) {
    const x = r() * OFFROAD_TILE, z = r() * OFFROAD_TILE, wx = baseX + x, wz = baseZ + z
    if (source.trail && source.trailDistance(wx, wz) < source.form.width * 1.45) continue
    const y = source.height(wx, wz) - 0.024
    const size = 0.07 + (source.region === 1 ? 0.68 : 0.46) * r() ** 2
    const h = size * (0.33 + 0.55 * r())
    const face = 5 + +(r() > 0.55)
    const phase = r() * 2 * Math.PI
    const q = p.length / 3
    color.copy(a.stone).lerp(a.dry, (source.region === 3 ? 0.66 : 0.25) * r()).multiplyScalar(0.78 + 0.43 * r())
    for (let j = 0; j < face; j++) {
      const theta = phase + j * 2 * Math.PI / face, ox = Math.cos(theta) * size, oz = Math.sin(theta) * size
      vertex(x + ox, y, z + oz * 0.75, 0.46 + 0.15 * r())
      vertex(x + ox * 0.64, y + h * (0.68 + 0.22 * r()), z + oz * 0.49, 0.79 + 0.31 * r())
    }
    vertex(x + size * 0.24, y + h, z - size * 0.13, 1.07)
    for (let j = 0; j < face; j++) {
      const k = q + j * 2, l = q + ((j + 1) % face) * 2
      indices.push(k, k + 1, l, k + 1, l + 1, l, k + 1, q + 2 * face, l + 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

export interface OffroadMeshData {
  position: Float32Array
  color: Float32Array
  normal: Float32Array
  /** Terrain and horizon reuse their static index patterns. */
  index?: Uint16Array | Uint32Array
}
export function packOffroadGeometry(g: T.BufferGeometry, keepIndex = false): OffroadMeshData {
  const data = {
    position: g.getAttribute('position').array as Float32Array,
    color: g.getAttribute('color').array as Float32Array,
    normal: g.getAttribute('normal').array as Float32Array,
    index: keepIndex ? (g.getIndex()?.array as Uint16Array | Uint32Array) : undefined,
  }
  g.dispose()
  return data
}
export function unpackOffroadGeometry(d: OffroadMeshData, type: 'land' | 'horizon' | 'dressing') {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(d.position, 3))
  g.setAttribute('color', new T.BufferAttribute(d.color, 3))
  g.setAttribute('normal', new T.BufferAttribute(d.normal, 3))
  g.setIndex(new T.BufferAttribute(type === 'land' ? groundIndex : type === 'horizon' ? horizonIndices : d.index!, 1))
  // Three computes the sphere only for a batch seen in the current camera.
  return g
}
