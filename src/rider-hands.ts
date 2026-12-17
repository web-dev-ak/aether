import * as T from 'three'
import { clamp } from './config'

const deg = Math.PI / 180

/**
 * Solve the short wrist-to-grip link on the same bent arm as the forearm.
 * Work in the chassis frame: the input palm rotation still belongs to the
 * actual handlebar and is never changed to make the elbow fit.
 */
export class GripWrist {
  private authored = new T.Vector3()
  private aim = new T.Vector3()
  private upperAxis = new T.Vector3()
  private elbowOffset = new T.Vector3()
  private distal = new T.Vector3()
  private lateral = new T.Vector3()
  private ideal = new T.Vector3()
  private fromShoulder = new T.Vector3()
  private correction = new T.Quaternion()
  private neutral = new T.Quaternion()

  solve(
    target: T.Vector3,
    wrist: T.Quaternion,
    shoulder: T.Vector3,
    grip: T.Vector3,
    pole: T.Vector3,
    upper: number,
    forearm: number,
    palm: T.Vector3,
    gripRotation: T.Quaternion,
    lock: number,
    side: number,
    minimumWristX = 0,
  ) {
    const length = palm.length()
    const authored = this.authored.copy(palm).applyQuaternion(gripRotation).normalize()
    const aim = this.aim.copy(authored)
    // Normal steering and braking split the bend between the cuff and palm.
    // Near the inside stop, allow more articulation, without the old abrupt
    // world-Y twist or an unconstrained deformation through the tank.
    const share = 0.56 + 0.10 * lock
    const limit = (36 + 10 * lock) * deg
    for (let i = 0; i < 4; i++) {
      target.copy(grip).addScaledVector(aim, -length)
      const axis = this.upperAxis.subVectors(target, shoulder)
      const dist = clamp(axis.length(), Math.abs(upper - forearm) + .0001, upper + forearm - .0001)
      axis.normalize()
      const along = (upper * upper + dist * dist - forearm * forearm) / (2 * dist)
      const ortho = this.lateral.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize()
      const elbow = this.elbowOffset.copy(axis).multiplyScalar(along)
        .addScaledVector(ortho, Math.sqrt(Math.max(0, upper * upper - along * along)))
      const tangent = this.distal.copy(axis).multiplyScalar(dist).sub(elbow).normalize()
      const swing = authored.angleTo(tangent)
      const fraction = Math.min(share, limit / Math.max(.001, swing))
      this.correction.setFromUnitVectors(authored, tangent).slerp(this.neutral, 1 - fraction)
      const ideal = this.ideal.copy(authored).applyQuaternion(this.correction)
      aim.lerp(ideal, i === 0 ? 1 : .64).normalize()
    }
    // Don't sacrifice contact on an outstretched arm. Restrict the wrist axis
    // to the reach cone of the two remaining segments, keeping its length.
    const reach = this.fromShoulder.subVectors(grip, shoulder)
    const d = reach.length()
    if (d > .001) {
      const extension = upper + forearm - .00018
      const minDot = clamp((d * d + length * length - extension * extension) / (2 * d * length), -1, 1)
      reach.multiplyScalar(1 / d)
      const dot = clamp(aim.dot(reach), -1, 1)
      if (dot < minDot) {
        const angle = Math.acos(dot)
        this.correction.setFromUnitVectors(aim, reach).slerp(this.neutral, Math.acos(minDot) / angle)
        aim.applyQuaternion(this.correction)
      }
    }
    // The wide sport tank is a solid limit, not a reason to bend the
    // glove off its grip. Keep the wrist outside its cuff envelope by
    // moving along the same spherical wrist-to-palm link.
    if (minimumWristX > 0) {
      const limitX = clamp((side * grip.x - minimumWristX) / length, -.997, .997)
      if (side * aim.x > limitX) {
        const r = Math.sqrt(1 - limitX * limitX) / Math.max(.0001, Math.hypot(aim.y, aim.z))
        aim.set(side * limitX, aim.y * r, aim.z * r)
      }
    }
    target.copy(grip).addScaledVector(aim, -length)
    wrist.setFromUnitVectors(authored, aim).multiply(gripRotation)
  }
}
