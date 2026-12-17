import * as T from 'three'
import { random } from './config'
import { broadleafGeometry } from './broadleaf'
import { crownMotion, detailRadius, lodCoverage } from './foliage'

// A tapered trunk and successive whorls of bending shoots. UVs address
// the bark strip and two separate branch sprays in the Fir Tree 01 atlas.
export function firGeometry() {
  const rng = random(9418)
  const position: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const vertex = (x: number, y: number, z: number, u: number, v: number, light: number) => {
    position.push(x, y, z)
    uv.push(u, 1 - v)
    colors.push(light, light, light)
  }
  const ring = 7
  for (let j = 0; j <= 3; j++) {
    const y = [0, 0.2, 0.6, 0.985][j]
    const radius = [0.024, 0.012, 0.0052, 0.0013][j]
    for (let i = 0; i <= ring; i++) {
      const a = (i * Math.PI * 2) / ring
      vertex(
        Math.cos(a) * radius,
        y,
        Math.sin(a) * radius,
        0.01 + (0.108 * i) / ring,
        j % 2 ? 0.04 : 0.78,
        0.41 + 0.28 * Math.cos(a),
      )
      const k = j * (ring + 1) + i
      if (j < 3 && i < ring) indices.push(k, k + ring + 1, k + 1, k + 1, k + ring + 1, k + ring + 2)
    }
  }
  const shoot = (
    yaw: number,
    start: number,
    radius: number,
    length: number,
    drop: number,
    roll: number,
    shade: number,
  ) => {
    const s = Math.sin(yaw),
      c = Math.cos(yaw)
    const v = position.length / 3
    const [x0, x1, y0, y1] = rng() < 0.48 ? [0.286, 0.646, 0.395, 0.786] : [0.656, 0.95, 0.028, 0.386]
    for (const f of [0, 0.44, 1]) {
      for (const side of [-1, 1]) {
        const span = side * length * (f === 0 ? 0.21 : f === 1 ? 0.28 : 0.49)
        const along = radius + f * length
        const offset = span * Math.cos(roll)
        const y = start + f * drop + f * f * length * 0.164 + span * Math.sin(roll)
        vertex(
          s * along + c * offset,
          y,
          c * along - s * offset,
          side < 0 ? x0 : x1,
          y1 + (y0 - y1) * f,
          shade * (0.63 + 0.55 * f),
        )
      }
    }
    indices.push(v, v + 1, v + 2, v + 2, v + 1, v + 3, v + 2, v + 3, v + 4, v + 4, v + 3, v + 5)
  }
  for (let j = 0; j < 16; j++) {
    const y = 0.13 + j * 0.054
    const width = 0.224 * Math.pow(1 - y, 0.77) * (0.93 + rng() * 0.19)
    const phase = rng() * 6.28
    const count = j > 12 ? 4 : 7
    for (let i = 0; i < count; i++) {
      const yaw = phase + (i * 6.283) / count + 0.35 * rng()
      const length = width * (0.74 + 0.43 * rng())
      const start = y + 0.039 * rng()
      const fall = length * (0.36 * y - 0.44 + 0.15 * rng())
      const light = (0.71 + y * 0.95) * (0.68 + rng() * 0.54)
      shoot(yaw, start, 0, length, fall, (rng() - 0.5) * 1.2, light)
      for (const side of [-1, 1]) {
        shoot(
          yaw + side * 0.283,
          start + fall * 0.29,
          length * 0.18,
          length * 0.71,
          fall * 0.72,
          side * (0.79 + rng() * 0.55),
          light * 0.89,
        )
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  return geo
}

// Extra headroom for high density and overlapping groves at tile borders.
// Only the active prefix is uploaded.
const capacity = 768
export class FirStand extends T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial> {
  readonly sun = { value: new T.Vector3() }
  private eye = new T.Vector3(Infinity, 0, 0)
  private treeMatrix = new T.Matrix4()
  private treeColor = new T.Color()
  private version = -1
  private lastReach = 0
  private origin = NaN
  constructor(
    map: T.Texture,
    wind: T.IUniform,
    time: T.IUniform,
    snow: T.IUniform,
    reach: T.IUniform,
    private broad = false,
    bark: T.Texture = map,
  ) {
    super(
      broad ? broadleafGeometry() : firGeometry(),
      new T.MeshBasicMaterial({
        map,
        side: T.DoubleSide,
        alphaTest: 0.21,
        alphaToCoverage: true,
        vertexColors: true,
      }),
      capacity,
    )
    this.frustumCulled = false
    this.count = 0
    this.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.instanceColor = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
      T.DynamicDrawUsage,
    )
    this.material.customProgramCacheKey = () => (broad ? 'near-broadleaf' : 'near-fir')
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        breeze: wind,
        phase: time,
        frost: snow,
        firReach: reach,
        sunward: this.sun,
        barkMap: { value: bark },
      })
      shader.vertexShader =
        'uniform float breeze,phase,firReach;uniform vec3 sunward;varying float nearWeight;\n' +
        crownMotion +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       vec3 offset=mat3(instanceMatrix)*position;
       vec3 root=instanceMatrix[3].xyz;
       nearWeight=closeTree(root,firReach);
       // Raise the lower branches on mature trees. Anchor the variation
       // to X so the trunk cannot change shape during an origin shift.
       float age=fract(abs(instanceMatrix[3].x)*.717);
       ${
         broad
           ? `
       // Vary the habit from a spreading low fork to an upright crown.
       float spread=smoothstep(.12,.6,position.y);
       transformed.xz*=1.+(.37-.72*age)*spread;
       transformed.y+=spread*(age-.55)*.14;
       transformed.z+=(age-.42)*position.y*.16;
       `
           : `
       float crown=step(.14,uv.x);
       transformed.y+=crown*(.035+.32*age*age)*(1.-position.y);
       transformed.xz*=1.+crown*(.13-.36*age+.18*sin(age*9.)*position.y);
       `
       }
       transformed.x+=position.y*position.y*(age-.5)*.082;
       transformed.xz*=.85+.15*nearWeight;
       transformed.xz+=sway(root,position.y,phase,breeze);
       if(nearWeight<.005)transformed=vec3(0.);
       float lit=dot(normalize(offset.xz+vec2(.00001)),sunward.xz);
       vColor.rgb*=mix(vec3(1.22,1.31,1.52),vec3(2.92,2.47,1.67),clamp(.58+.63*lit,0.,1.));
      `,
        )
      shader.fragmentShader =
        'uniform float frost;uniform sampler2D barkMap;varying float nearWeight;\n' + lodCoverage +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        ${
          broad
            ? `
          bool bark=vMapUv.x<0.;
          vec4 treeTexel=texture2D(map,abs(vMapUv));
          float luma=dot(treeTexel.rgb,vec3(.24,.66,.1));
          // Bark keeps its own hue even under a red autumn canopy.
          if(bark)diffuseColor.rgb*=texture2D(barkMap,abs(vMapUv)*vec2(39.,12.)).rgb*vec3(1.21,.93,.78)*dot(vColor.rgb,vec3(.34,.52,.14))/max(vColor.rgb,vec3(.002));
          else diffuseColor.rgb*=mix(treeTexel.rgb,vec3(luma),.62)*1.48;
          diffuseColor.a*=bark?1.:treeTexel.a;
        `
            : `
        #include <map_fragment>
        float twig=step(.14,vMapUv.x);
        diffuseColor.a*=1.+.46*twig;
        diffuseColor.rgb*=mix(vec3(2.38,2.07,1.83),vec3(1.36,1.04,1.34),twig);
        float luminanceFir=dot(diffuseColor.rgb,vec3(.24,.67,.09));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(luminanceFir)*vec3(.82,.93,1.04),.34*twig);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*vec3(.42,.51,.62),frost*twig*.79);
        if(twig<.5){
          vec2 coord=vMapUv*vec2(27.,5.7);
          vec3 grain=texture2D(barkMap,coord).rgb;
          float light=dot(vColor.rgb,vec3(.29,.55,.16));
          diffuseColor.rgb=grain*vec3(1.57,1.16,.84)*(.31+light*1.29);
        }
        `
        }
        // Match the darker atlas at the seam without changing the fully near crown.
        diffuseColor.rgb*=mix(${broad ? '.68' : '.58'},1.,smoothstep(.31,.995,nearWeight));
      `,
        )
      shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `
        #include <alphatest_fragment>
        if(nearWeight<.999&&treeThreshold()>=nearWeight)discard;
      `)
    }
  }
  private detailSlots = new Map<T.InstancedBufferAttribute, number[]>()
  private clearSlots() {
    for (const [attribute, indices] of this.detailSlots) {
      for (const index of indices) attribute.setX(index, 0)
      attribute.needsUpdate = true
    }
    this.detailSlots.clear()
  }
  update(chunks: Map<number, T.Group>, origin: number, version: number, cam: T.Vector3, reach: number) {
    this.visible = reach > 0
    if (!this.visible) {
      this.version = -1
      this.clearSlots()
      return
    }
    if (
      this.version === version &&
      this.origin === origin &&
      reach <= this.lastReach + 1 &&
      cam.distanceToSquared(this.eye) < 16
    )
      return
    this.lastReach = reach
    this.eye.copy(cam)
    this.origin = origin
    this.version = version
    this.count = 0
    this.clearSlots()
    const matrix = this.treeMatrix,
      color = this.treeColor
    for (const group of chunks.values()) {
      if (Math.abs(group.position.z - cam.z - 128) > 128 + reach + 6) continue
      const trees = group.getObjectByName(this.broad ? 'grove' : 'trees')
      if (!(trees instanceof T.InstancedMesh)) continue
      const m = trees.instanceMatrix.array
      const active = trees.geometry.getAttribute('detailActive') as T.InstancedBufferAttribute | undefined
      const indices: number[] = []
      for (let i = 0; i < trees.count && this.count < capacity; i++) {
        const x = m[i * 16 + 12] - cam.x,
          z = m[i * 16 + 14] + group.position.z - cam.z
        if (x * x + z * z > (detailRadius(m[i * 16 + 5], reach) + 5) ** 2) continue
        trees.getMatrixAt(i, matrix)
        trees.getColorAt(i, color)
        matrix.elements[14] += group.position.z
        this.setMatrixAt(this.count, matrix)
        this.setColorAt(this.count++, color)
        if (active) {
          indices.push(i)
          active.setX(i, 1)
        }
      }
      if (active && indices.length) {
        this.detailSlots.set(active, indices)
        active.needsUpdate = true
      }
    }
    for (const buffer of [this.instanceMatrix, this.instanceColor!]) {
      buffer.clearUpdateRanges()
      if (this.count) {
        buffer.addUpdateRange(0, this.count * buffer.itemSize)
        buffer.needsUpdate = true
      }
    }
  }
}
