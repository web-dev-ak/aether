import atlasCockpit from './atlas-cockpit.json'
import * as T from 'three'
import { clamp, colors, smooth } from './config'
import type { Ride } from './physics'
import { gear } from './rider-materials'
import { RiderCloth } from './rider-cloth'
import { GripWrist } from './rider-hands'
import { rearViewLayer } from './mirrors'

const V = T.Vector3,
  Q = T.Quaternion
const pivot = new V(0, 0.907, -0.431)
// Offset the nominal seat by the crown height measured on each saddle.
// The supporting leg takes over part of this lift at a stop.
const seatCrown = [0.017, 0.031, 0.018, 0.017, 0.031, 0.031]
const v1 = new V(),
  v2 = new V(),
  v3 = new V(),
  v4 = new V()
const rotation = new Q(),
  inverse = new Q(),
  angles = new T.Euler()
const goal = new V(),
  gripCenter = new V(),
  pole = new V(),
  wristRotation = new Q(),
  insideStopRotation = new Q(),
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

// Work in the grip frame. The lever follows the same hinge as the bike.
// Intersect its outer section with each finger plane, then curl the distal
// segment tangent to the lever, leaving space for the reinforced fingertip.
const startLever = new V(),
  endLever = new V(),
  gripOffset = new V(-0.093, 0.013, -0.054)
function coverLever(
  j: Record<string, Joint>,
  side: string,
  steer: T.Quaternion,
  angle: number,
  swept: boolean,
) {
  const s = side === 'R' ? 1 : -1
  const palm = j['Palm' + side]
  rotation.copy(palm.attitude).invert().multiply(steer)
  gripOffset.x = -s * 0.093
  endRotation.setFromEuler(angles.set(0, angle, 0))
  if (swept) {
    startLever.set(s * 0.087, -0.016, -0.034)
    endLever.set(s * 0.147, -0.032, 0.002)
  } else {
    startLever.set(s * 0.063, 0, -0.045)
    endLever.set(s * 0.173, -0.036, 0.019)
  }
  startLever.applyQuaternion(endRotation).add(gripOffset).applyQuaternion(rotation)
  endLever.applyQuaternion(endRotation).add(gripOffset).applyQuaternion(rotation)
  v1.subVectors(endLever, startLever)
  for (const finger of ['Index', 'Middle']) {
    const base = j[finger + side],
      tip = j[finger + side + 'Tip']
    const t = clamp((base.rest.x - startLever.x) / v1.x)
    const down = base.rest.y - startLever.y - v1.y * t
    const ahead = base.rest.z - startLever.z - v1.z * t
    const d = Math.max(0.001, Math.sqrt(down * down + ahead * ahead))
    // At full extension the swept lever meets the rolled fingertip seam.
    // Account for the extra pad without opening the grip when pulled in.
    const length = -tip.rest.z,
      radius = swept ? 0.0164 + 0.00165 * smooth((d - 0.066) / 0.008) : 0.0153
    const distal = clamp(0.78 * (d - length) + 0.014, 0.019, 0.042)
    const cos = (length * length + d * d - distal * distal - radius * radius) / (2 * length * d)
    const bend = Math.atan2(down, ahead) - Math.acos(clamp(cos, -1, 1))
    const curl =
      Math.atan2(down - length * Math.sin(bend), ahead - length * Math.cos(bend)) -
      Math.atan2(radius, distal)
    base.local(-bend)
    tip.local(-clamp(curl - bend, 0, 1.65))
  }
}
export class Rider {
  joints: Record<string, Joint> = {}
  paint = new T.Color()
  private touring = new T.Uniform(0)
  private cloth = new RiderCloth()
  private wristFit = new GripWrist()
  readonly weather = new T.Uniform(new T.Vector3())
  parts: T.SkinnedMesh[] = []
  readonly reflected: T.SkinnedMesh[] = []
  gripError = 0
  pegError = 0
  constructor(public model: T.Group) {
    const depth = new T.MeshDepthMaterial()
    model.traverse((o) => {
      if (o instanceof T.Bone) this.joints[o.name] = new Joint(o, this.joints[o.parent!.name])
      if (o instanceof T.SkinnedMesh) {
        o.customDepthMaterial = depth
        o.frustumCulled = false
        o.material = gear(o.material.name, this.paint, this.touring, this.weather)
        if (/^(Jacket|Bicep|Guard|Yoke|Sleeve|Armour)/.test(o.material.name)) {
          o.layers.enable(rearViewLayer)
          this.reflected.push(o)
        }
        this.parts.push(o)
      }
    })
  }
  update(ride: Ride, steer: T.Quaternion, look: number, onboard: boolean) {
    const m = ride.state,
      b = ride.bike,
      j = this.joints
    this.paint.set(colors[ride.c.paint])
    const plant = 1 - smooth((m.v - 0.18) / 2.1)
    const stop = plant * 0.058,
      turn = clamp(m.lean * 1.48, -1, 1),
      brake = clamp(-m.acc / 9)
    const run = smooth((m.v - 9) / 36),
      tuck = run * (1 - brake) * (0.64 + 0.36 * m.gas)
    const breathe = Math.sin(m.clock * 1.63) * 0.009
    const touring = b.id === 'atlas'
    // The Atlas cylinders and rearset flare sit wider than the reference bike.
    // Shift weight toward the supporting foot while slowly planting it.
    const atlasPlant = touring ? plant : 0
    this.cloth.update(m, ride.c.bike, ride.c.reducedMotion)
    for (const part of this.parts) {
      const name = (part.material as T.Material).name
      if (part.morphTargetInfluences?.length === 4)
        this.cloth.apply(part.morphTargetInfluences, ride.c.reducedMotion)
      part.visible = onboard
        ? name.startsWith('Glove') || name.startsWith('Sleeve')
        : touring || (name !== 'Peak' && name !== 'Hood')
    }
    this.touring.value = +touring
    const reach = [0.04, 0.081, 0.405, 0.224, 0.14, 0.3][ride.c.bike]
    const pitch =
      reach -
      (touring ? 0.115 : 0.18) * tuck +
      0.075 * brake +
      0.08 * plant +
      breathe +
      0.022 * clamp(m.forkRate, -0.8, 0.8)
    const shift = clamp(ride.shiftDelay / 0.16)
    const pelvis = j.Pelvis
    pelvis.bone.position.set(
      0.046 * turn - stop - 0.04 * atlasPlant,
      b.seat +
        0.127 +
        seatCrown[ride.c.bike] * (1 - plant) -
        plant * 0.044 -
        0.008 * atlasPlant +
        0.005 * Math.abs(turn),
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
    const gripX = 0.269 + (touring ? atlasCockpit.controlOffsetMm / 1000 : 0)
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'L' : 'R'
      const upper = j['Arm' + side],
        elbow = j['Elbow' + side],
        hand = j['Wrist' + side]
      const shoulder = j['Clavicle' + side]
      shoulder.local(
        -0.09 * brake,
        s * (0.078 * run + 0.12 * brake) - 0.17 * m.bar,
        s * (0.058 * brake - 0.038 * tuck),
      )
      upper.compute()
      gripCenter
        .set(s * gripX, b.bar - 0.013, -0.356)
        .sub(pivot)
        .applyQuaternion(steer)
        .add(pivot)
      const palm = j['Palm' + side]
      endRotation
        .setFromEuler(angles.set(s > 0 ? -0.21 * m.gas : 0, -s * 0.48433, -s * 0.10472, 'YZX'))
        .premultiply(steer)
      const lock = smooth((s * m.bar - 0.1) / 0.37)
      pole.set(s * (0.49 + 0.42 * brake + 0.21 * turn * s + 0.5 * lock), -0.89 + 0.29 * lock, 0.66)
      this.wristFit.solve(
        goal, wristRotation, upper.position, gripCenter, pole,
        elbow.rest.length(), hand.rest.length(), palm.rest, endRotation, lock, s,
        b.id === 'vortex' && lock > 0 ? 0.204 + 0.036 * lock : 0,
      )
      // At the Atlas's inside stop the grip comes back far enough that
      // chasing the forearm can fold the cuff the other way. Blend onto the
      // proven wide-bar turn pose only near lock; do not move the grip.
      const stopFit = touring ? smooth((lock - 0.55) / 0.45) : 0
      if (stopFit > 0) {
        insideStopRotation
          .setFromEuler(angles.set(-0.34 * lock, s * 0.99 * lock, 0, 'YXZ'))
          .multiply(endRotation)
        wristRotation.slerp(insideStopRotation, stopFit)
        goal.copy(gripCenter).sub(v1.copy(palm.rest).applyQuaternion(wristRotation))
      }
      this.gripError = Math.max(this.gripError, link(upper, elbow, hand, goal, pole, wristRotation))
      palm.absolute(endRotation)
      const lever = s > 0 ? -0.257 * m.frontBrake : 0.26 * clamp(ride.shiftDelay / 0.09)
      coverLever(j, side, steer, lever, ride.c.bike === 0 || touring || b.id === 'nomad')
      const down = s < 0 ? plant : 0
      const atlasDown = touring ? down : 0
      const thigh = j['Thigh' + side],
        knee = j['Knee' + side],
        boot = j['Ankle' + side]
      thigh.compute()
      const shifting = s < 0 ? shift : 0
      // Do not pitch the planted Atlas boot with the clutch/shift motion.
      // Extend its toe toward the ground instead and leave the rolling peg targets alone.
      const ankle =
        1.083 -
        0.096 * (s === 1 ? m.rearBrake : 0) +
        0.105 * shifting * (1 - atlasDown) -
        0.31 * down -
        0.25 * atlasDown
      endRotation.setFromEuler(angles.set(ankle, s * (0.341 - 0.23 * down), 0, 'YXZ'))
      goal.set(
        s * (0.236 + 0.071 * down + 0.08 * atlasDown),
        (s < 0 ? 0.424 : 0.436) - 0.314 * down,
        0.295 - 0.066 * down,
      )
      // Keep the knee pads outside the boxer heads with both boots on their pegs.
      // As the left boot plants, the braced right knee needs extra space.
      const kneeRoom = touring ? 0.4 + (s > 0 ? 0.22 : 0.04) * plant : 0
      pole.set(s * (0.32 + Math.max(0, s * turn) * 0.47 + 0.82 * down + kneeRoom), -0.1, -1)
      const error = link(thigh, knee, boot, goal, pole, endRotation)
      if (!down) this.pegError = Math.max(this.pegError, error)
      j['Toe' + side].local(0.075 * down - (s > 0 ? 0.069 * m.rearBrake : 0), 0, 0)
    }
  }
}
