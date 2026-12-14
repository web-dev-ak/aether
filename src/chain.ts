import * as T from 'three'
import { geometry } from './physics'
// The 38-tooth rear sprocket advances one pitch per 1/38 revolution.
// Evenly distribute the links along the two outer tangents and wrap arcs.
const full = 2 * Math.PI,
  R = 0.095,
  r = 0.0475
const phases = 8
export class Chain {
  group = new T.Group()
  private batches: { meshes: T.InstancedMesh[]; bind: T.Matrix4 }[] = []
  private phase = -1
  constructor(link: T.Group) {
    link.updateMatrixWorld(true)
    link.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const meshes = Array.from({ length: phases }, () => {
        const mesh = new T.InstancedMesh(o.geometry, o.material, 144)
        mesh.frustumCulled = false
        mesh.visible = false
        mesh.matrixAutoUpdate = false
        this.group.add(mesh)
        return mesh
      })
      this.batches.push({ meshes, bind: o.matrixWorld.clone() })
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
      if (s < nose)
        return { z: 0.125 + r * Math.cos(top + s / r), y: 0.396 + r * Math.sin(top + s / r) }
      s -= nose
      return {
        z: 0.125 + r * Math.cos(bottom) - s * Math.sin(bottom),
        y: 0.396 + r * Math.sin(bottom) + s * Math.cos(bottom),
      }
    }
    // Every pitch repeats exactly. Bake all eight samples once per bike and
    // switch the visible set without rewriting any link transforms on a ride.
    const local = new T.Matrix4(),
      matrix = new T.Matrix4()
    const n = count * phases
    let a = sample(0)
    for (let j = 0; j < n; j++) {
      const b = sample((total * ((j + 1) % n)) / n)
      local.makeRotationX(-Math.atan2(b.y - a.y, b.z - a.z)).setPosition(-0.105, a.y, a.z)
      for (const { meshes, bind } of this.batches)
        meshes[j % phases].setMatrixAt(Math.floor(j / phases), matrix.multiplyMatrices(local, bind))
      a = b
    }
    for (const { meshes } of this.batches)
      for (const mesh of meshes) {
        mesh.count = count
        mesh.instanceMatrix.needsUpdate = true
      }
    this.update(0)
  }
  update(angle: number) {
    const next = (Math.floor((((angle * 38) / full) % 1) * phases) + phases) % phases
    if (this.phase === next) return
    for (const { meshes } of this.batches) {
      if (this.phase >= 0) meshes[this.phase].visible = false
      meshes[next].visible = true
    }
    this.phase = next
  }
}
