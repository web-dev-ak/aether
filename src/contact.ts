import RAPIER from '@dimforge/rapier3d-compat'
import type { Ride } from './physics'
// Local contact frame moves along the road. Static boundaries and a dynamic
// capsule resolve the last half metre when the steering assist is disabled.
export async function contactSolver() {
  await RAPIER.init()
  const sim = new RAPIER.World({ x: 0, y: 0, z: 0 })
  sim.timestep = 1 / 120
  const body = sim.createRigidBody(RAPIER.RigidBodyDesc.dynamic().lockRotations())
  sim.createCollider(RAPIER.ColliderDesc.capsule(0.38, 0.24).setMass(265).setRestitution(0.2), body)
  const edges = [-1, 1].map(() => sim.createCollider(RAPIER.ColliderDesc.cuboid(0.2, 2, 2)))
  return (r: Ride) => {
    const m = r.state,
      w = r.c.width / 2
    if (Math.abs(m.d) < w + 0.21) return
    edges.forEach((edge, i) => edge.setTranslation({ x: (i ? 1 : -1) * (w + 0.65), y: 0, z: 0 }))
    body.setTranslation({ x: m.d, y: 0, z: 0 }, true)
    body.setLinvel({ x: m.v * Math.sin(m.heading), y: 0, z: 0 }, true)
    sim.step()
    if (Math.abs(body.linvel().x - m.v * Math.sin(m.heading)) > 0.05) {
      m.v *= 0.84
      m.heading = -Math.sign(m.d) * 0.078
      m.d = Math.sign(m.d) * (w + 0.18)
      r.collisions++
    }
  }
}
