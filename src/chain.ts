import * as T from 'three'
import { geometry } from './physics'
// The 38-tooth rear sprocket advances one pitch per 1/38 revolution.
// Evenly distribute the links along the two outer tangents and wrap arcs.
const full = 2 * Math.PI,
  R = 0.095,
  r = 0.0475
const local = new T.Matrix4()
export class Chain {
  group = new T.Group()
  batches: { mesh: T.InstancedMesh; bind: T.Matrix4 }[] = []
  path: { z: number; y: number }[] = []
  constructor(link: T.Group) {
    link.updateMatrixWorld(true)
    link.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const mesh = new T.InstancedMesh(o.geometry, o.material, 144)
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      this.batches.push({ mesh, bind: o.matrixWorld.clone() })
      this.group.add(mesh)
    })
  }
  select(bike: number, swing: T.Object3D) {
    swing.add(this.group)
    this.group.position.copy(swing.position).negate()
    const z = geometry[bike][1],
      distance = Math.hypot(z - 0.125, 0.082)
    const tangent = Math.sqrt(distance * distance - (R - r) ** 2)
    const aim = Math.atan2(0.082, 0.125 - z),
      arc = Math.acos((R - r) / distance)
    const top = aim - arc,
      bottom = aim + arc
    const back = R * (full - arc * 2),
      nose = 2 * arc * r,
      total = back + nose + 2 * tangent
    const count = Math.round(total / ((full * R) / 38))
    const sample = (s: number) => {
      if (s < back)
        return { z: z + R * Math.cos(bottom + s / R), y: 0.314 + R * Math.sin(bottom + s / R) }
      s -= back
      if (s < tangent)
        return {
          z: z + R * Math.cos(top) - s * Math.sin(top),
          y: 0.314 + R * Math.sin(top) + s * Math.cos(top),
        }
      s -= tangent
      if (s < nose) return { z: 0.125 + r * Math.cos(top + s / r), y: 0.396 + r * Math.sin(top + s / r) }
      s -= nose
      return {
        z: 0.125 + r * Math.cos(bottom) - s * Math.sin(bottom),
        y: 0.396 + r * Math.sin(bottom) + s * Math.cos(bottom),
      }
    }
    this.path = Array.from({ length: count * 8 }, (_, i) => sample((total * i) / (count * 8)))
    for (const { mesh } of this.batches) mesh.count = count
    this.update(0)
  }
  update(angle: number) {
    const n = this.path.length,
      offset = Math.floor((((angle * 38) / full) % 1) * 8)
    for (let k = 0; k < n; k += 8) {
      const j = k + offset,
        a = this.path[j],
        b = this.path[(j + 1) % n]
      const pitch = Math.atan2(b.y - a.y, b.z - a.z)
      local.makeRotationX(-pitch).setPosition(-0.105, a.y, a.z)
      for (const { mesh, bind } of this.batches)
        mesh.setMatrixAt(k / 8, meshMatrix.multiplyMatrices(local, bind))
    }
    for (const { mesh } of this.batches) mesh.instanceMatrix.needsUpdate = true
  }
}
const meshMatrix = new T.Matrix4()
