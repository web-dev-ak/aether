import * as T from 'three'
import { clamp, random, tunnel } from './config'
import { geometry, type Ride } from './physics'
import type { Atmosphere } from './atmosphere'

// Two moving contact patches share one point buffer. Particle age is a function
// of the simulation clock so pausing and orbiting a photo preserves the trail.
export class Spray {
  readonly uniforms = {
    phase: { value: 0 },
    speed: { value: 0 },
    axles: { value: new T.Vector2() },
    slip: { value: 0 },
    strength: { value: 0 },
    light: { value: 0 },
    dust: { value: 0 },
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
      uniform float phase,speed,slip,strength;
      uniform vec2 axles;
      varying float alpha;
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
        alpha=strength*(.06+.29*rear)*(1.-t)*(1.-smoothstep(-1.,-.33,view.z));
      }`,
      fragmentShader: `
      varying float alpha;
      uniform float light,dust;
      void main(){
        vec2 r=gl_PointCoord-.5;
        float fade=1.-smoothstep(.025,.49,length(r));
        vec3 tint=mix(vec3(.55,.65,.72),vec3(.44,.27,.136),dust);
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
    const dirt = ride.dirt
    const wet = atm.wet * (1 - atm.snow)
    u.strength.value = clamp((m.v - 4) / 19) * Math.max(wet, dirt * 0.73, atm.snow * 0.47)
    this.particles.visible = !park && u.strength.value > 0.028 && !tunnel(m.s)
    if (!this.particles.visible) return
    u.phase.value = m.clock
    u.speed.value = m.v
    u.slip.value = clamp(Math.abs(m.slipR) * 2)
    u.axles.value.set(front, rear)
    u.dust.value = dirt * (1 - wet) * (1 - atm.snow)
    u.light.value = 0.08 + atm.u.daylight.value * 0.77
  }
}
