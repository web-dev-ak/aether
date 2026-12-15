import * as T from 'three'
import type { TerrainTile } from './terrain'

import { random } from './config'

// Each chunk draws at most one batch per family. A new seed picks a
// different cut of each family without generating geometry while riding.
const families = [
  // width at the shoulder and crown, lean, crest dip, depth of joint
  [0.89, 0.71, -0.125, 0.16, 0.21], // broad slab
  [0.71, 0.42, 0.11, 0.16, 0.14], // tapered spur
  [0.86, 0.51, -0.08, 0.08, 0.36], // split buttress
]
export const cragCount = families.length * 4
export function cragBatches(seed: number, index: number, rows: number[][]) {
  const pick = random(seed ^ Math.imul(index, 0x645c91))
  const batches = families.map((_, i) => ({
    variant: i + families.length * Math.floor(pick() * 4),
    instances: [] as number[][],
  }))
  for (const row of rows) {
    // Give squat boulders broader crowns and tall spires a narrower top.
    const ratio = row[5] / row[4]
    const u = pick()
    const group = u < (ratio < 0.83 ? 0.58 : 0.21) ? 0 : u > (ratio > 1.14 ? 0.51 : 0.79) ? 1 : 2
    batches[group].instances.push(row)
  }
  return batches
}

// Build both resolutions from the same joints. The coarse mesh only
// removes intermediate rings, so it keeps the foot, ridges and summit.
export function crag(distant = false, variant = 0) {
  const [shoulder, crown, lean, dip, split] = families[variant % families.length]
  const rng = random(0x7258ac ^ Math.imul(variant, 0x8157b3))
  const angle = rng() * Math.PI * 2
  const notch = 0.23 + 0.31 * rng()
  const levels = [
    [-1.32, 1.17],
    [-0.21, 1.08],
    [0.09, 1],
    [notch, 0.94 - 0.13 * split],
    [notch + 0.085, 0.92],
    [0.69, shoulder],
    [0.93, crown],
  ]
  const sides = 14
  const rings = levels.map(() => [] as T.Vector3[])
  for (let i = 0; i < sides; i++) {
    const theta = ((i + 0.41 * (rng() - 0.5)) * 2 * Math.PI) / sides
    const x = Math.cos(theta),
      z = Math.sin(theta)
    // Intersect radial lines with two sets of joint planes. A pair of
    // deep recesses follows the same fracture from the toe to the crest.
    const plane = Math.max(Math.abs(Math.cos(theta + angle)), Math.abs(Math.sin(theta + angle)) * 1.07)
    const joint = i === 2 || i === 9 ? split : 0
    const width = Math.min(1.04, (0.79 + 0.13 * rng()) / plane) - joint
    const chip = (rng() - 0.5) * 0.2 - joint * 0.38
    for (let k = 0; k < levels.length; k++) {
      const [h, scale] = levels[k]
      const r = width * scale * (0.945 + rng() * 0.11)
      const y = h + Math.max(0, h) * (dip * Math.sin(theta + angle) + chip) + (rng() - 0.5) * 0.033
      rings[k].push(new T.Vector3(x * r + lean * h, y, z * r - h * 0.09))
    }
  }
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = []
  const summit = new T.Vector3(lean, 0.95, -0.09)
  const foot = new T.Vector3(-lean * 1.32, -1.34, 0.1188)
  const rows = distant ? [0, 2, 6] : levels.map((_, k) => k)
  function put(v: T.Vector3, k: number) {
    positions.push(v.x, v.y, v.z)
    const ao = k === 3 ? 0.74 : k === 0 ? 0.61 : k === 1 ? 0.83 : 1
    colors.push(ao, ao, ao)
    uv.push(v.x + v.z, v.y)
  }
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides
    for (let k = 1; k < rows.length; k++) {
      const a = rows[k - 1],
        b = rows[k]
      put(rings[a][i], a)
      put(rings[b][i], b)
      put(rings[b][j], b)
      put(rings[b][j], b)
      put(rings[a][j], a)
      put(rings[a][i], a)
    }
    put(rings[6][j], 6)
    put(rings[6][i], 6)
    put(summit, 7)
    // Close the underside where an outcrop overhangs a steep slope.
    put(rings[0][i], 0)
    put(rings[0][j], 0)
    put(foot, 0)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  g.userData.variant = variant
  return g
}

// Find crossings on the same edges as the rendered triangular ground.
// Pack both the linear wash and rings around individual rocks in one draw.
export function shoreline(tile: TerrainTile, water: number) {
  const rows = tile.pavement.pos.length / 6
  const p = tile.land.pos,
    cols = p.length / (rows * 3)
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  let last = -1
  function pair(x: number, z: number, dx: number, dz: number, prev: number) {
    const i = positions.length / 3
    positions.push(x, water, z, x + dx, water, z + dz)
    uv.push(0, 0, 1, 0)
    if (prev >= 0) indices.push(prev, prev + 1, i, i, i + 1, prev + 1)
    return i
  }
  for (let i = 0; i < rows; i++) {
    let current = -1
    for (let j = 0; j < cols - 1; j++) {
      const k = 3 * (i * cols + j)
      if (p[k] < tile.pavement.pos[i * 6 + 3]) continue
      if (p[k + 1] <= water || p[k + 4] > water) continue
      const t = (p[k + 1] - water) / (p[k + 1] - p[k + 4])
      const x = p[k] + t * (p[k + 3] - p[k])
      const z = p[k + 2] + t * (p[k + 5] - p[k + 2])
      if (last >= 0 && Math.abs(positions[last * 3] + 2 - x) > 18) last = -1
      current = pair(x - 2, z, 16, 0, last)
      break
    }
    last = current
  }
  for (const [x, y, z, yaw, r, h, aspect] of tile.props.crags) {
    if (y > water + r * 0.7 || y + h < water) continue
    const level = (water - y) / h
    const size = r * (1 - 0.58 * level)
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    let prev = -1
    for (let j = 0; j <= 14; j++) {
      const angle = (j * Math.PI) / 7
      const u = Math.cos(angle),
        v = Math.sin(angle) * aspect
      const dx = c * u + s * v,
        dz = c * v - s * u
      prev = pair(
        x + dx * size * 0.47,
        z + dz * size * 0.47,
        dx * (size * 0.76 + 9),
        dz * (size * 0.76 + 9),
        prev,
      )
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  return g
}

export function surf(time: T.IUniform, light: T.IUniform, coast: T.IUniform, noise: T.Texture) {
  return new T.ShaderMaterial({
    uniforms: { time, light, coast, noiseMap: { value: noise } },
    side: T.DoubleSide,
    forceSinglePass: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    vertexShader: `
      varying vec2 bed;
      varying float distanceOut,range;
      void main(){
        bed=position.xz;
        distanceOut=uv.x;
        vec4 view=modelViewMatrix*vec4(position,1.);
        range=length(view.xyz);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      uniform sampler2D noiseMap;
      uniform float time,light,coast;
      varying vec2 bed;
      varying float distanceOut,range;
      void main(){
        vec2 p=bed/16.;
        float flow=time*.22;
        float pool=texture2D(noiseMap,p*.5+vec2(.06*flow,0.)).g;
        float lace=texture2D(noiseMap,p*2.+pool*.6+flow*.073).r;
        float crest=.5+.5*cos(13.*distanceOut+flow*4.+pool*8.);
        float froth=smoothstep(.04,.31,.53*pool+lace+.15*crest);
        float shape=(1.-smoothstep(.23,.93,distanceOut+.14-.54*pool)) * smoothstep(0.,.14,distanceOut);
        float opacity=coast*shape*(.18+.64*froth)*(.47+.53*crest)*(1.-smoothstep(320.,720.,range));
        gl_FragColor=vec4(vec3(.76,.95,1.)*(light+.023),opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}
