import * as T from 'three'

// A column broken along vertical joints and undercut beneath two harder
// beds. Keep separate vertices at the corners to preserve planes of fracture.
export function sandstone(distant = false) {
  const outline = [
    [-0.92, -0.26],
    [-0.63, -0.81],
    [-0.19, -0.9],
    [0.09, -0.79],
    [0.37, -0.88],
    [0.82, -0.47],
    [0.94, 0.18],
    [0.77, 0.27],
    [0.76, 0.49],
    [0.29, 0.89],
    [-0.2, 0.97],
    [-0.71, 0.7],
    [-0.96, 0.35],
  ]
  const strata = [
    [-2.7, 1.42],
    [-1.73, 1.28],
    [-1.28, 1.11],
    [-1.16, 1.24],
    [-0.87, 1.22],
    [-0.68, 1.09],
    [-0.61, 1.18],
    [-0.34, 1.12],
    [-0.17, 0.98],
    [-0.12, 1.08],
    [0.1, 1.02],
    [0.29, 0.96],
    [0.39, 1],
    [0.51, 0.96],
    [0.65, 0.82],
    [0.76, 0.77],
    [0.83, 0.8],
    [0.93, 0.71],
    [1, 0.6],
  ]
  const pos: number[] = [],
    uv: number[] = [],
    color: number[] = []
  const count = outline.length
  function vertex(i: number, j: number) {
    const [x, z] = outline[i % count],
      [y, r] = strata[j]
    const erosion = 0.11 * Math.sin((i % count) * 53 + j * 0.61) + 0.055 * Math.cos(j * 7 + x * 5)
    pos.push(
      x * (r + erosion) + 0.11 * y,
      y + 0.093 * x + 0.062 * z + 0.09 * Math.sin((i % count) * 7),
      z * (r + erosion),
    )
    uv.push((i / count) * 4, y * 1.61)
    const light = [
      0.62, 0.91, 0.69, 0.99, 0.87, 0.72, 0.96, 0.93, 0.75, 0.91, 0.97, 0.76, 1.1, 1.17, 1.09, 0.79, 1,
      1.16, 1.23,
    ][j]
    color.push(light, light, light)
  }
  const levels = distant ? [0, 4, 10, 14, 18] : strata.map((_, i) => i)
  for (let i = 0; i < count; i++) {
    for (let k = 1; k < levels.length; k++) {
      const j = levels[k],
        last = levels[k - 1]
      vertex(i, last)
      vertex(i, j)
      vertex(i + 1, j)
      vertex(i + 1, j)
      vertex(i + 1, last)
      vertex(i, last)
    }
    vertex(i + 1, strata.length - 1)
    vertex(i, strata.length - 1)
    pos.push(0, 1.026, 0)
    uv.push(((i + 0.5) / count) * 4, 2)
    color.push(1.16, 1.16, 1.16)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}
