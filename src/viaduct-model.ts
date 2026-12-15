import * as T from 'three'
import type { ArchTemplate } from './viaduct'

// Flatten Sculta's material groups once. Read normalized attributes through
// Three so Meshopt quantization and node scales are resolved before fitting.
export function viaductModel(model: T.Group) {
  const pos: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    col: number[] = [],
    idx: number[] = []
  const v = new T.Vector3(),
    n = new T.Vector3()
  model.updateMatrixWorld(true)
  model.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const g = o.geometry,
      off = pos.length / 3
    const matrix = new T.Matrix3().getNormalMatrix(o.matrixWorld)
    const m = o.material as T.MeshStandardMaterial
    const stone = m.name === 'stone'
    for (let i = 0; i < g.attributes.position.count; i++) {
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld)
      n.fromBufferAttribute(g.attributes.normal, i).applyNormalMatrix(matrix)
      pos.push(v.x, v.y, v.z)
      normal.push(n.x, n.y, n.z)
      const ao = stone ? (n.y < -0.65 ? 0.46 : v.y < -0.6 ? 0.82 : 1) : 1
      col.push(m.color.r * ao, m.color.g * ao, m.color.b * ao)
      // Project along the parapet and around the tower returns.
      uv.push(Math.abs(n.z) > 0.75 ? v.x : -v.z, Math.abs(n.y) > 0.75 ? v.x : v.y)
    }
    for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off)
  })
  const template: ArchTemplate = { pos: new Float32Array(pos), normal: new Float32Array(normal) }
  const data = { uv: new Float32Array(uv), col: new Float32Array(col), idx: new Uint32Array(idx) }
  return { template, data }
}
