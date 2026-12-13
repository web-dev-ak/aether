import * as T from 'three'
import { clamp, colors, smooth } from './config'
import type { Ride } from './physics'

const V = T.Vector3,
  Q = T.Quaternion
const pivot = new V(0, 0.907, -0.431)
const v1 = new V(),
  v2 = new V(),
  v3 = new V(),
  v4 = new V()
const rotation = new Q(),
  inverse = new Q(),
  angles = new T.Euler()
const goal = new V(),
  pole = new V(),
  endRotation = new Q()

// All pose math is in the motorcycle frame. The floating world origin and
// parent roll therefore have no influence on limb lengths or grip placement.
class Joint {
  position = new V()
  attitude = new Q()
  rest: T.Vector3
  constructor(
    public bone: T.Bone,
    public parent?: Joint,
  ) {
    this.rest = bone.position.clone()
  }
  local(x = 0, y = 0, z = 0) {
    this.bone.rotation.set(x, y, z, 'YXZ')
    this.compute()
  }
  absolute(q: T.Quaternion) {
    this.bone.quaternion.copy(q)
    if (this.parent) this.bone.quaternion.premultiply(inverse.copy(this.parent.attitude).invert())
    this.compute()
  }
  compute() {
    const { bone, parent } = this
    this.position.copy(bone.position)
    this.attitude.copy(bone.quaternion)
    if (parent) {
      this.position.applyQuaternion(parent.attitude).add(parent.position)
      this.attitude.premultiply(parent.attitude)
    }
  }
}
function link(
  start: Joint,
  mid: Joint,
  end: Joint,
  target: T.Vector3,
  bend: T.Vector3,
  q: T.Quaternion,
) {
  const a = mid.rest.length(),
    b = end.rest.length()
  const dir = v1.subVectors(target, start.position)
  const dist = clamp(dir.length(), Math.abs(a - b) + 0.0001, a + b - 0.0001)
  dir.normalize()
  const along = (a * a + dist * dist - b * b) / (2 * dist)
  const ortho = v2.copy(bend).addScaledVector(dir, -dir.dot(bend)).normalize()
  const proximal = v3
    .copy(dir)
    .multiplyScalar(along)
    .addScaledVector(ortho, Math.sqrt(Math.max(0, a * a - along * along)))
  const distal = v4.copy(dir).multiplyScalar(dist).sub(proximal)
  start.absolute(rotation.setFromUnitVectors(v2.copy(mid.rest).normalize(), proximal.normalize()))
  mid.absolute(rotation.setFromUnitVectors(v2.copy(end.rest).normalize(), distal.normalize()))
  end.absolute(q)
  return end.position.distanceTo(target)
}

// Bind-space panels stay attached when the mesh bends. Thin reflective tape,
// dyed leather panels and a coated shell use distinct physical responses.
function gear(material: string, paint: T.Color) {
  const helmet = material === 'Helmet',
    visor = material === 'Visor'
  const m = new T.MeshPhysicalMaterial({
    name: material,
    color:
      material.endsWith('metal') || material === 'Fastener'
        ? 0x959bab
        : material === 'Gasket'
          ? 0x0a0a0c
          : visor
            ? 0x426576
            : helmet
              ? 0x202632
              : material === 'Jacket'
                ? 0x252830
                : material === 'Sole'
                  ? 0x17171a
                  : 0x1a1d24,
    roughness: visor ? 0.095 : helmet ? 0.23 : material === 'Jacket' ? 0.49 : 0.62,
    metalness: visor ? 0.81 : helmet ? 0.31 : 0.02,
    clearcoat: helmet || visor ? 1 : 0.08,
    clearcoatRoughness: helmet ? 0.115 : 0.38,
    sheen: helmet || visor ? 0 : 0.24,
    sheenColor: 0x414953,
    sheenRoughness: 0.71,
  })
  const panel = helmet
    ? `
   float band=abs(p.y-1.377-.28*p.z-.3*abs(p.x));
   float line=abs(abs(p.x)-.048);
   float rim=abs(p.y-1.259+.22*(p.z+.18));
   float stripe=max(1.-smoothstep(.012,.014,band),1.-smoothstep(.007,.009,line));
   diffuseColor.rgb=mix(diffuseColor.rgb,kitColor,stripe);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67),1.-smoothstep(.001,.002,abs(band-.021)));
   diffuseColor.rgb*=.35+.65*smoothstep(.002,.006,rim);
 `
    : material === 'Jacket'
      ? `
   float y=p.y-.71*p.z;
   float chevron=abs(y-1.027-.69*abs(p.x));
   float seam=abs(abs(p.x)-.117+.046*cos(y*14.));
   float arm=smoothstep(.14,.185,abs(p.x));
   float piping=max(1.-smoothstep(.001,.003,seam),1.-smoothstep(.002,.004,abs(chevron-.042)));
   float panel=max(1.-smoothstep(.019,.022,chevron),arm*smoothstep(.97,1.10,p.y)*.8);
   diffuseColor.rgb=mix(diffuseColor.rgb,kitColor*.64,panel);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57),piping);
   diffuseColor.rgb*=1.-.29*(1.-smoothstep(.0007,.0014,abs(seam-.008)));
   diffuseColor.rgb*=.74+.26*smoothstep(.004,.009,abs(fract(y*48.)-.5)*.025+smoothstep(.72,.9,y));
 `
      : material.startsWith('Glove')
        ? `
   float band=abs(p.z+.353);
   diffuseColor.rgb=mix(diffuseColor.rgb,kitColor*.62,1.-smoothstep(.006,.008,band));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.47),1.-smoothstep(.001,.002,abs(band-.014)));
 `
        : material === 'Boot' || material === 'Leathers'
          ? `
   float seam=abs(abs(p.x)-.274+.02*cos(p.y*13.));
   diffuseColor.rgb=mix(diffuseColor.rgb,kitColor*.45,1.-smoothstep(.002,.005,seam));
 `
          : ''
  // Reuse the same program for materials with identical shader features.
  m.customProgramCacheKey = () => (helmet ? 'shell' : visor ? 'visor' : panel || 'fabric')
  m.onBeforeCompile = (s) => {
    s.uniforms.kitColor = { value: paint }
    s.vertexShader =
      'varying vec3 kitPosition;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  kitPosition=position;`,
      )
    s.fragmentShader =
      'varying vec3 kitPosition; uniform vec3 kitColor;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  vec3 p=kitPosition;
  ${panel}
  ${
    helmet || visor
      ? ''
      : `float grain=sin(dot(p,vec3(1173.,1364.,713.)))*sin(dot(p,vec3(-1532.,641.,-964.)));
  diffuseColor.rgb*=1.+.12*grain*(1.-smoothstep(.35,1.8,length(vViewPosition)));`
  }
  `,
      )
  }
  return m
}
export class Rider {
  joints: Record<string, Joint> = {}
  paint = new T.Color()
  parts: T.SkinnedMesh[] = []
  gripError = 0
  pegError = 0
  constructor(public model: T.Group) {
    model.traverse((o) => {
      if (o instanceof T.Bone) this.joints[o.name] = new Joint(o, this.joints[o.parent!.name])
      if (o instanceof T.SkinnedMesh) {
        o.frustumCulled = false
        o.material = gear(o.material.name, this.paint)
        this.parts.push(o)
      }
    })
  }
  update(ride: Ride, steer: T.Quaternion, look: number, onboard: boolean) {
    const m = ride.state,
      b = ride.bike,
      j = this.joints
    this.paint.set(colors[ride.c.paint])
    for (const part of this.parts)
      part.visible =
        !onboard ||
        (part.material as T.Material).name.startsWith('Glove') ||
        (part.material as T.Material).name.startsWith('Sleeve')
    const plant = 1 - smooth((m.v - 0.18) / 2.1)
    const stop = plant * 0.058,
      turn = clamp(m.lean * 1.48, -1, 1),
      brake = clamp(-m.acc / 9)
    const run = smooth((m.v - 9) / 36),
      tuck = run * (1 - brake) * (0.64 + 0.36 * m.gas)
    const breathe = Math.sin(m.clock * 1.63) * 0.009
    const reach = [0.04, 0.081, 0.28, 0.196, 0.14, 0.3][ride.c.bike]
    const pitch =
      reach - 0.18 * tuck + 0.075 * brake + 0.08 * plant + breathe + 0.022 * clamp(m.forkRate, -0.8, 0.8)
    const shift = clamp(ride.shiftDelay / 0.16)
    const pelvis = j.Pelvis
    pelvis.bone.position.set(
      0.046 * turn - stop,
      b.seat + 0.127 - plant * 0.044 + 0.008 * Math.abs(turn),
      0.264 + 0.016 * tuck - 0.019 * brake,
    )
    pelvis.local(0.14 * pitch, -turn * 0.049, 0.08 * plant - 0.043 * turn)
    j.Lumbar.local(0.45 * pitch, -turn * 0.052, -0.079 * turn)
    j.Thorax.local(0.41 * pitch, -turn * 0.061, -0.067 * turn)
    j.Neck.local(-0.29 * pitch, 0.23 * look - 0.104 * turn, m.lean * 0.24)
    j.Head.absolute(
      endRotation.setFromEuler(
        angles.set(
          0.027 + 0.042 * tuck - 0.035 * brake + 0.007 * Math.sin(m.clock * 2.36),
          0.77 * look - 0.39 * turn,
          m.lean * 0.74,
          'YXZ',
        ),
      ),
    )
    this.gripError = this.pegError = 0
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'L' : 'R'
      const upper = j['Arm' + side],
        elbow = j['Elbow' + side],
        hand = j['Wrist' + side]
      const shoulder = j['Clavicle' + side]
      shoulder.local(-0.09 * brake, s * 0.078 * run, s * 0.058 * brake)
      upper.compute()
      goal
        .set(s * 0.269, b.bar - 0.013, -0.356)
        .sub(pivot)
        .applyQuaternion(steer)
        .add(pivot)
      const palm = j['Palm' + side]
      endRotation
        .setFromEuler(
          angles.set(
            s > 0 ? -0.21 * m.gas + 0.08 * m.frontBrake : 0.09 * shift,
            -s * 0.23,
            -s * 0.077,
            'YXZ',
          ),
        )
        .premultiply(steer)
      goal.sub(v1.copy(palm.rest).applyQuaternion(endRotation))
      pole.set(s * (0.49 + 0.42 * brake + 0.21 * turn * s), -0.89, 0.66)
      this.gripError = Math.max(this.gripError, link(upper, elbow, hand, goal, pole, endRotation))
      palm.local(-0.22 + (s < 0 ? 0.12 * shift : 0.06 * m.gas + 0.12 * m.frontBrake), 0, 0)
      const down = s < 0 ? plant : 0
      const thigh = j['Thigh' + side],
        knee = j['Knee' + side],
        boot = j['Ankle' + side]
      thigh.compute()
      const shifting = s < 0 ? shift : 0
      const ankle = 1.083 - 0.096 * (s === 1 ? m.rearBrake : 0) + 0.105 * shifting - 0.31 * down
      endRotation.setFromEuler(angles.set(ankle, s * (0.341 - 0.23 * down), 0, 'YXZ'))
      goal.set(s * (0.236 + 0.071 * down), (s < 0 ? 0.424 : 0.436) - 0.314 * down, 0.295 - 0.066 * down)
      pole.set(s * (0.32 + Math.max(0, s * turn) * 0.47 + 0.82 * down), -0.1, -1)
      const error = link(thigh, knee, boot, goal, pole, endRotation)
      if (!down) this.pegError = Math.max(this.pegError, error)
      j['Toe' + side].local(0.075 * down - (s > 0 ? 0.069 * m.rearBrake : 0), 0, 0)
    }
  }
}
