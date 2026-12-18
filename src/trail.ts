import * as T from 'three'
import { clamp, random, smooth, tunnelShade } from './config'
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
  private opacity = new T.BufferAttribute(new Float32Array(grains), 1)
  private rubber = new T.BufferAttribute(new Float32Array(capacity * 2), 1)
  private dust = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { pixels: { value: 1 }, day: { value: 1 } },
    vertexShader: `
    attribute float age,opacity;
    uniform float pixels;
    varying float life,amount;
    void main(){
      vec4 pos=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*pos;
      gl_PointSize=clamp((.32+age*2.2)*pixels/max(.5,-pos.z),1.,280.);
      life=age;
      amount=opacity;
    }`,
    fragmentShader: `
    varying float life,amount;
    uniform float day;
    void main(){
      vec2 v=gl_PointCoord*2.-1.;
      float r=dot(v,v);
      float ripple=sin(v.x*9.+life*10.)*cos(v.y*7.-life*5.);
      float plume=1.-smoothstep(.01,.98,r*(1.+.18*ripple));
      float alpha=abs(amount)*(1.-life)*plume*min(1.,life*42.);
      vec3 color=amount<0.?vec3(.76,.79,.85):vec3(.63,.358,.165);
      gl_FragColor=vec4(color*day,alpha);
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
    vertexShader: `varying vec2 st;attribute float treadPhase,rubber;varying float along,ink;
    void main(){st=uv;along=treadPhase;ink=rubber;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st;varying float along,ink;
    void main(){
       float edge=1.-smoothstep(.55,1.,abs(st.x));
       float grooves=smoothstep(.25,.4,fract(along*4.+abs(st.x)*.39));
       vec3 tint=mix(vec3(.06,.033,.019),vec3(.018,.019,.022),step(0.,ink));
       gl_FragColor=vec4(tint,abs(ink)*edge*(.48+.22*grooves)*(1.-smoothstep(.58,1.,st.y)));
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
    ink: 0,
    plume: 0,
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
    this.marks.setAttribute('rubber', this.rubber.setUsage(T.DynamicDrawUsage))
    for (let i = 0; i < capacity; i++) {
      this.uv.setXY(i * 2, -1, i / capacity)
      this.uv.setXY(i * 2 + 1, 1, i / capacity)
    }
    for (let i = 0; i < this.dustSeeds.length; i++) this.dustSeeds[i] = rnd()
    this.clouds.setAttribute('position', this.centers.setUsage(T.DynamicDrawUsage))
    this.clouds.setAttribute('age', this.age.setUsage(T.DynamicDrawUsage))
    this.clouds.setAttribute('opacity', this.opacity.setUsage(T.DynamicDrawUsage))
    this.ribbon.frustumCulled = this.cloud.frustumCulled = false
    this.ribbon.renderOrder = 2
    this.cloud.renderOrder = 3
    scene.add(this.ribbon, this.cloud)
  }
  reset() {
    this.count = this.head = 0
  }
  update(ride: Ride, atm: Atmosphere, origin: number, height: number, park: boolean, originX = 0) {
    const m = ride.state
    this.ribbon.visible = this.cloud.visible = false
    if (park) {
      this.reset()
      return
    }
    if (m.clock < this.oldTime) this.reset()
    this.oldTime = m.clock
    const spin = smooth((m.wheelR - m.v - 2.5) / 9)
    const scrub = Math.abs(m.drift) * smooth(Math.abs(m.side) / 2)
    const grounded = m.lift <= 0
    const heat = grounded ? Math.max(spin, scrub, smooth((-m.slipR - 0.24) / 0.5) * smooth(m.v / 7)) : 0
    const loose = grounded && ride.dirt > 0.2
    const dry = (1 - atm.wet) * (1 - atm.snow)
    const active = loose || heat > 0.03
    if (!active && !this.count) return
    const latest = this.contacts[(this.head - 1 + capacity) % capacity]
    if (this.count && m.clock - latest.time > 5) {
      this.reset()
      if (!active) return
    }
    const moved = Math.hypot(m.s - this.last, m.d - this.lastD)
    // Sample by distance while riding and by time while spinning in place.
    // A zero-opacity section ends each skid without joining separate slides.
    if (
      !this.count ||
      ((active || latest.ink !== 0) &&
        (moved > 0.32 || (heat > 0.03 && m.clock - latest.time >= 1 / 40)))
    ) {
      const rear = geometry[ride.c.bike][1]
      const p = ride.frame(m.s)
      const patch = offset(p, m.d, -Math.cos(m.heading) * rear, -Math.sin(m.heading) * rear)
      const q = groundPoint(ride.frame(patch.s), patch.d)
      const at = this.contacts[this.head]
      at.x = q.x
      at.y = (ride.freeTerrain ? ride.freeTerrain.height(q.x, q.z) : elevation(ride.road, patch.s, patch.d)) + 0.009
      at.z = q.z
      at.bank = ride.pose(p).bank
      at.yaw = p.yaw + m.heading
      at.time = m.clock
      at.ink = loose ? -0.54 : heat * dry * 0.94
      const power = Math.max(clamp(m.v / 16), spin)
      at.plume =
        (grounded ? dry : 0) *
        (loose
          ? (0.45 + clamp(Math.abs(m.slipR)) * 0.37) * power
          : -heat * (0.17 + 0.1 * spin) * (1 - 0.32 * m.burnout))
      if (this.count && moved > 1.8) {
        latest.ink = 0
        at.ink = 0
      }
      this.head = (this.head + 1) % capacity
      this.count = Math.min(capacity, this.count + 1)
      this.last = m.s
      this.lastD = m.d
    }
    this.ribbon.visible = this.count > 1
    let n = 0
    for (let i = 0; i < this.count; i++) {
      const id = (this.head - 1 - i + capacity) % capacity,
        p = this.contacts[id]
      const w = p.ink < 0 ? 0.129 : 0.083
      for (let k = 0; k < 2; k++) {
        const dx = (k * 2 - 1) * w
        this.distance.setX(i * 2 + k, p.z)
        this.rubber.setX(i * 2 + k, p.ink * (1 - smooth((m.clock - p.time - 3) / 2)))
        this.trail.setXYZ(
          i * 2 + k,
          p.x - originX + dx * Math.cos(p.yaw),
          p.y + dx * p.bank,
          p.z + origin + dx * Math.sin(p.yaw),
        )
      }
      const smoke = p.plume < 0
      const t = (m.clock - p.time) / (smoke ? 1.55 : 1.12)
      if (t >= 1 || !p.plume || n >= grains) continue
      const r = this.dustSeeds[2 * id],
        h = this.dustSeeds[2 * id + 1]
      this.centers.setXYZ(
        n,
        p.x - originX +
          (r - 0.5) * (0.28 + (smoke ? 3.6 : 2.2) * t) +
          atm.wind * t * 0.45 -
          Math.sin(p.yaw) * t,
        p.y + 0.08 + t * (0.86 + h * (smoke ? 0.76 : 1.34)),
        p.z + origin + Math.cos(p.yaw) * t + (h - 0.5) * t,
      )
      this.opacity.setX(n, p.plume)
      this.age.setX(n++, t)
    }
    this.marks.setDrawRange(0, (this.count - 1) * 6)
    this.rubber.needsUpdate =
      this.opacity.needsUpdate =
      this.distance.needsUpdate =
      this.trail.needsUpdate =
      this.centers.needsUpdate =
      this.age.needsUpdate =
        true
    this.clouds.setDrawRange(0, n)
    this.cloud.visible = n > 0
    this.dust.uniforms.pixels.value = height
    this.dust.uniforms.day.value =
      0.07 + atm.u.daylight.value * 0.74 * (1 - 0.68 * (ride.freeRoam ? 0 : tunnelShade(m.s, m.d, ride.c.width)))
  }
}
