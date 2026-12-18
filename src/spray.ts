import * as T from 'three'
import { clamp, random, tunnelCover } from './config'
import { geometry, type Ride } from './physics'
import type { Atmosphere } from './atmosphere'

// Two moving contact patches share one point buffer. Particle age is a function
// of the simulation clock so pausing and orbiting a photo preserves the trail.
export class Spray {
  readonly uniforms = {
    phase: { value: 0 },
    speed: { value: 0 },
    frontFlow: { value: 0 },
    axles: { value: new T.Vector2() },
    slip: { value: 0 },
    strength: { value: 0 },
    light: { value: 0 },
    dust: { value: new T.Vector2() },
  }
  particles: T.Points
  constructor() {
    const rng = random(8812),
      seeds = new Float32Array(3 * 680)
    for (let i = 0; i < seeds.length; i++) seeds[i] = rng()
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(seeds, 3))
    const material = new T.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float phase,speed,slip,strength,frontFlow;
      uniform vec2 axles,dust;
      varying float alpha;
      varying float dustTint;
      void main(){
        float rear=step(.27,position.y);
        float t=fract(position.x+phase*(2.7+1.15*position.z));
        float age=t*.32;
        float side=position.z*2.-1.;
        float vertical=(1.6+fract(position.y*12.45)*2.1)*min(1.,speed/19.);
        vec3 p=vec3(side*(.05+age*(1.6+slip)),.045+max(0.,vertical*age-4.905*age*age),mix(-axles.x,axles.y,rear));
        p.z+=age*speed*(.29+position.y*.22);
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((4.+26.*t+position.z*8.)/max(.35,-view.z),1.,42.);
        alpha=mix(.06*frontFlow,.35*strength,rear)*(1.-t)*(1.-smoothstep(-1.,-.33,view.z));
        dustTint=mix(dust.x,dust.y,rear);
      }`,
      fragmentShader: `
      varying float alpha,dustTint;
      uniform float light;
      void main(){
        vec2 r=gl_PointCoord-.5;
        float fade=1.-smoothstep(.025,.49,length(r));
        vec3 tint=mix(vec3(.55,.65,.72),vec3(.44,.27,.136),dustTint);
        gl_FragColor=vec4(tint*light,alpha*fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    })
    this.particles = new T.Points(g, material)
    this.particles.frustumCulled = false
  }
  update(ride: Ride, atm: Atmosphere, park: boolean) {
    const { state: m, c } = ride,
      u = this.uniforms
    const [front, rear] = geometry[c.bike]
    const free = c.offroad > 0
    const roadSurface = free ? 0 : c.surface
    // Free terrain has no puddle layer; wet soil raises less dust, not spray.
    const dry = free ? 1 - atm.wet : 1
    const dirtF = Math.max(roadSurface, m.looseF) * dry,
      dirtR = Math.max(roadSurface, m.looseR) * dry
    const wetF = m.waterF * (1 - atm.snow),
      wetR = m.waterR * (1 - atm.snow)
    const speed = Math.max(m.v, m.burnout * m.wheelR)
    const exposed = free ? 1 : 1 - tunnelCover(m.s, m.d, c.width)
    u.strength.value =
      clamp((speed - 4) / 19) * Math.max(wetR, Math.max(dirtR * 0.73, atm.snow * 0.47) * exposed)
    u.frontFlow.value =
      clamp((m.v - 4) / 19) * Math.max(wetF, Math.max(dirtF * 0.73, atm.snow * 0.47) * exposed)
    this.particles.visible = !park && m.lift <= 0 && Math.max(u.strength.value, u.frontFlow.value) > 0.028
    if (!this.particles.visible) return
    u.phase.value = m.clock
    u.speed.value = speed
    u.slip.value = clamp(Math.abs(m.slipR) * 2)
    u.axles.value.set(front, rear)
    u.dust.value.set(dirtF * (1 - wetF) * (1 - atm.snow), dirtR * (1 - wetR) * (1 - atm.snow))
    u.light.value = 0.08 + atm.u.daylight.value * 0.77
  }
}
