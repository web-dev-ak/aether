import * as T from 'three'
import { clamp, random, tunnel } from './config'
import { geometry, type Ride } from './physics'
import { groundPoint, elevation, offset } from './ground'
import type { Atmosphere } from './atmosphere'

const capacity = 104,
  grains = 144
// Keep tyre contacts in absolute road coordinates. Both the marks and
// suspended dust stay behind when the bike turns or the local origin moves.
export class Trail {
  private marks = new T.BufferGeometry()
  private trail = new T.BufferAttribute(new Float32Array(capacity * 6), 3)
  private uv = new T.BufferAttribute(new Float32Array(capacity * 4), 2)
  private distance = new T.BufferAttribute(new Float32Array(capacity * 2), 1)
  private clouds = new T.BufferGeometry()
  private centers = new T.BufferAttribute(new Float32Array(grains * 3), 3)
  private age = new T.BufferAttribute(new Float32Array(grains), 1)
  private dust = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { strength: { value: 0 }, pixels: { value: 1 }, day: { value: 1 } },
    vertexShader: `
    attribute float age;
    uniform float pixels;
    varying float life;
    void main(){
      vec4 pos=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*pos;
      gl_PointSize=clamp((.43+age*2.4)*pixels/max(.5,-pos.z),1.,236.);
      life=age;
    }`,
    fragmentShader: `
    varying float life;
    uniform float strength,day;
    void main(){
      vec2 v=gl_PointCoord*2.-1.;
      float r=dot(v,v);
      float plume=1.-smoothstep(.03,.98,r);
      float alpha=strength*(1.-life)*plume*min(1.,life*42.);
      gl_FragColor=vec4(vec3(.63,.358,.165)*day,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
  private tread = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: T.DoubleSide,
    vertexShader: `varying vec2 st;attribute float treadPhase;varying float along;
    void main(){st=uv;along=treadPhase;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st;varying float along;
    void main(){
       float edge=1.-smoothstep(.55,1.,abs(st.x));
       float grooves=smoothstep(.25,.4,fract(along*4.+abs(st.x)*.39));
       gl_FragColor=vec4(.06,.033,.019,edge*(.24+.16*grooves)*(1.-smoothstep(.58,1.,st.y)));
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
    }`,
  })
  private ribbon = new T.Mesh(this.marks, this.tread)
  private cloud = new T.Points(this.clouds, this.dust)
  private contacts = Array.from({ length: capacity }, () => ({
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    bank: 0,
    time: 0,
  }))
  private dustSeeds = new Float32Array(grains * 2)
  private count = 0
  private head = 0
  private last = 0
  private lastD = 0
  private oldTime = 0
  constructor(scene: T.Scene) {
    const indices: number[] = [],
      rnd = random(18422)
    for (let i = 0; i < capacity - 1; i++) {
      const j = i * 2
      indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
    }
    this.marks.setIndex(indices)
    this.marks.setAttribute('position', this.trail.setUsage(T.DynamicDrawUsage))
    this.marks.setAttribute('uv', this.uv)
    this.marks.setAttribute('treadPhase', this.distance.setUsage(T.DynamicDrawUsage))
    for (let i = 0; i < capacity; i++) {
      this.uv.setXY(i * 2, -1, i / capacity)
      this.uv.setXY(i * 2 + 1, 1, i / capacity)
    }
    for (let i = 0; i < this.dustSeeds.length; i++) this.dustSeeds[i] = rnd()
    this.clouds.setAttribute('position', this.centers.setUsage(T.DynamicDrawUsage))
    this.clouds.setAttribute('age', this.age.setUsage(T.DynamicDrawUsage))
    this.ribbon.frustumCulled = this.cloud.frustumCulled = false
    this.ribbon.renderOrder = 2
    this.cloud.renderOrder = 3
    scene.add(this.ribbon, this.cloud)
  }
  reset() {
    this.count = this.head = 0
  }
  update(ride: Ride, atm: Atmosphere, origin: number, height: number, park: boolean) {
    const m = ride.state
    this.ribbon.visible = this.cloud.visible = false
    if (park || ride.dirt < 0.2 || tunnel(m.s)) {
      this.reset()
      return
    }
    if (Math.hypot(m.s - this.last, m.d - this.lastD) > 8 || m.clock < this.oldTime) this.reset()
    this.oldTime = m.clock
    if (!this.count || Math.hypot(m.s - this.last, m.d - this.lastD) > 0.32) {
      const rear = geometry[ride.c.bike][1]
      const p = ride.road.at(m.s)
      const patch = offset(p, m.d, -Math.cos(m.heading) * rear, -Math.sin(m.heading) * rear)
      const q = groundPoint(ride.road.at(patch.s), patch.d)
      const at = this.contacts[this.head]
      at.x = q.x
      at.y = elevation(ride.road, patch.s, patch.d) + 0.009
      at.z = q.z
      at.bank = ride.pose(p).bank
      at.yaw = p.yaw + m.heading
      at.time = m.clock
      this.head = (this.head + 1) % capacity
      this.count = Math.min(capacity, this.count + 1)
      this.last = m.s
      this.lastD = m.d
    }
    if (this.count < 2) return
    this.ribbon.visible = true
    let n = 0
    for (let i = 0; i < this.count; i++) {
      const id = (this.head - 1 - i + capacity) % capacity,
        p = this.contacts[id]
      const w = 0.129
      for (let k = 0; k < 2; k++) {
        const dx = (k * 2 - 1) * w
        this.distance.setX(i * 2 + k, p.z)
        this.trail.setXYZ(
          i * 2 + k,
          p.x + dx * Math.cos(p.yaw),
          p.y + dx * p.bank,
          p.z + origin + dx * Math.sin(p.yaw),
        )
      }
      const t = (m.clock - p.time) / 1.12
      if (t >= 1 || n >= grains) continue
      const r = this.dustSeeds[2 * id],
        h = this.dustSeeds[2 * id + 1]
      this.centers.setXYZ(
        n,
        p.x + (r - 0.5) * (0.4 + 2.7 * t) + atm.wind * t * 0.45,
        p.y + 0.138 + t * (0.86 + h * 1.34),
        p.z + origin,
      )
      this.age.setX(n++, t)
    }
    this.marks.setDrawRange(0, (this.count - 1) * 6)
    this.distance.needsUpdate =
      this.trail.needsUpdate =
      this.centers.needsUpdate =
      this.age.needsUpdate =
        true
    this.clouds.setDrawRange(0, n)
    this.cloud.visible = n > 0 && atm.wet < 0.95
    this.dust.uniforms.strength.value =
      (0.45 + clamp(Math.abs(m.slipR)) * 0.37) * clamp(m.v / 16) * (1 - atm.wet) * (1 - atm.snow)
    this.dust.uniforms.pixels.value = height
    this.dust.uniforms.day.value = 0.07 + atm.u.daylight.value * 0.74
  }
}
