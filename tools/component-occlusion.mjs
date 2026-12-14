// Offline hemispherical visibility. Bake only self-occlusion within a rigid group,
// so rotating a wheel cannot rotate a shadow from its brake caliper or fender.
// Input primitives are in assembly metres, before node offsets and quantization.
export function bakeVisibility(doc, primitives) {
  const surfaces = primitives.filter(
    (p) => !['shield', 'mirror', 'brake', 'amber', 'led'].includes(p.getMaterial().getName()),
  )
  if (!surfaces.length) return
  const total = surfaces.reduce((sum, p) => sum + p.getAttribute('POSITION').getCount(), 0)
  const indexCount = surfaces.reduce((sum, p) => sum + p.getIndices().getCount(), 0)
  const points = new Float32Array(total * 3),
    normals = new Float32Array(total * 3),
    projected = new Float32Array(total * 3)
  const indices = new Uint32Array(indexCount),
    open = new Float32Array(total),
    weight = new Float32Array(total)
  let base = 0,
    next = 0
  for (const p of surfaces) {
    points.set(p.getAttribute('POSITION').getArray(), base * 3)
    normals.set(p.getAttribute('NORMAL').getArray(), base * 3)
    for (const index of p.getIndices().getArray()) indices[next++] = 3 * (index + base)
    base += p.getAttribute('POSITION').getCount()
  }
  const size = 640,
    depth = new Float32Array(size * size)
  // Fibonacci sphere. +Z in the orthographic basis faces the environment.
  const samples = 64
  for (let j = 0; j < samples; j++) {
    const t = j * 2.39996323,
      a = Math.cos(t),
      b = Math.sin(t),
      h = ((j + 0.5) * 2) / samples - 1,
      r = Math.sqrt(1 - h * h)
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity
    for (let k = 0; k < points.length; k += 3) {
      const x = points[k],
        y = points[k + 1],
        z = points[k + 2],
        flat = x * a + z * b
      const u = (projected[k] = z * a - x * b),
        v = (projected[k + 1] = y * r - flat * h)
      projected[k + 2] = flat * r + y * h
      x0 = Math.min(x0, u)
      x1 = Math.max(x1, u)
      y0 = Math.min(y0, v)
      y1 = Math.max(y1, v)
    }
    const scale = (size - 4) / Math.max(x1 - x0, y1 - y0)
    for (let k = 0; k < points.length; k += 3) {
      projected[k] = (projected[k] - x0) * scale + 1
      projected[k + 1] = (projected[k + 1] - y0) * scale + 1
    }
    depth.fill(-Infinity)
    for (let k = 0; k < indices.length; k += 3) {
      const A = indices[k],
        B = indices[k + 1],
        C = indices[k + 2]
      const x = projected[A],
        y = projected[A + 1],
        z = projected[A + 2]
      const bx = projected[B] - x,
        by = projected[B + 1] - y,
        bz = projected[B + 2] - z
      const cx = projected[C] - x,
        cy = projected[C + 1] - y,
        cz = projected[C + 2] - z
      const den = bx * cy - by * cx
      if (Math.abs(den) < 0.001) continue
      const left = Math.ceil(x + Math.min(0, bx, cx)),
        right = Math.floor(x + Math.max(0, bx, cx))
      const top = Math.ceil(y + Math.min(0, by, cy)),
        bottom = Math.floor(y + Math.max(0, by, cy))
      for (let py = top; py <= bottom; py++)
        for (let px = left; px <= right; px++) {
          const u = ((px - x) * cy - (py - y) * cx) / den,
            v = ((py - y) * bx - (px - x) * by) / den
          if (u < 0 || v < 0 || u + v > 1) continue
          const id = py * size + px
          depth[id] = Math.max(depth[id], z + bz * u + cz * v)
        }
    }
    for (let i = 0; i < total; i++) {
      const k = i * 3
      const cos = (normals[k] * a + normals[k + 2] * b) * r + normals[k + 1] * h
      if (cos <= 0) continue
      const slot = Math.round(projected[k]) + Math.round(projected[k + 1]) * size
      const gap = depth[slot] - projected[k + 2]
      weight[i] += cos
      // Bias in texels to prevent self-shadow acne on grazing surfaces.
      if (gap * cos < 1.2 / scale) open[i] += cos
    }
  }
  base = 0
  for (const p of surfaces) {
    const count = p.getAttribute('POSITION').getCount()
    const data = new Uint8Array(count * 3)
    for (let i = 0; i < count; i++) {
      const k = base + i
      const visibility = weight[k] ? open[k] / weight[k] : 1
      const c = Math.round(255 * (0.27 + 0.73 * Math.min(1, visibility * 1.07)))
      data.fill(c, i * 3, i * 3 + 3)
    }
    p.setAttribute(
      'COLOR_0',
      doc
        .createAccessor()
        .setType('VEC3')
        .setArray(data)
        .setNormalized(true)
        .setBuffer(p.getAttribute('POSITION').getBuffer()),
    )
    base += count
  }
}
