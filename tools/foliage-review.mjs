export const foliageViews = [
  ['fir', 605, 16.9],
  ['wood', 655, 12],
  ['bend', 742, 16.4],
  ['opening', 880, 16.8],
  ['autumn', 3420, 15.7],
  ['frost', 5040, 14],
  ['sakura', 5780, 14],
  ['ghats', 7370, 16],
]

// Run synchronously inside the benchmark page. A projection offset moves
// every surface by the same fraction of a pixel without changing parallax,
// wind, exposure, animation, world position or shadow map contents.
export function measureEdges(area) {
  const { view, film, world, atm, renderer, bike } = window.aether
  const cam = view.camera.clone(),
    gl = renderer.getContext()
  const w = gl.drawingBufferWidth,
    h = gl.drawingBufferHeight,
    b = Math.floor((area?.height ?? 0.44) * h)
  if (!film.available || !film.buffer || w !== 1600 || h !== 900) throw Error('Expected 1600x900 HDR')
  const sample = (offset) => {
    cam.setViewOffset(w, h, offset, 0, w, h)
    film.draw(world.scene, cam, atm, 0, 10, 0, 0, bike.root.quaternion, world.origin)
    const raw = new Uint8Array(w * b * 4)
    gl.readPixels(0, area?.bottom ?? h - b, w, b, gl.RGBA, gl.UNSIGNED_BYTE, raw)
    const luma = new Float32Array(w * b)
    for (let i = 0; i < luma.length; i++)
      luma[i] = 0.213 * raw[4 * i] + 0.715 * raw[4 * i + 1] + 0.072 * raw[4 * i + 2]
    return luma
  }
  const ref = sample(0)
  let squared = 0,
    outliers = 0,
    n = 0,
    contrast = 0,
    mean = 0
  for (const fraction of [0.25, 0.5, 0.75, 1]) {
    const next = sample(fraction)
    for (let y = 4; y < b - 4; y++)
      for (let x = area?.left ?? 4; x < (area?.right ?? w - 4); x++) {
        const i = y * w + x
        const error = next[i] - (ref[i] + (ref[i + 1] - ref[i]) * fraction)
        squared += error * error
        if (Math.abs(error) > 24) outliers++
        n++
        contrast += Math.abs(ref[i + 1] - ref[i])
        mean += ref[i]
      }
  }
  if (!(contrast / n > 0.1 && mean / n > 5)) throw Error('Empty edge sample')
  return { rms: Math.sqrt(squared / n), outliers, n, contrast: contrast / n, mean: mean / n }
}

// Track a fixed point on the forest bend in the canopy depth map. The
// frustum may translate by whole texels as it follows the player.
export async function rideBend(boundary = 768) {
  const { ride, world } = window.aether
  const start = performance.now()
  const point = world.scene.position.clone()
  const target = ride.road.at(boundary)
  let previous,
    origin = world.origin,
    rebases = 0,
    missing = 0,
    overflow = 0,
    maxTexelShift = 0,
    peakTrees = 0,
    samples = 0
  while (ride.state.s < boundary + 69 && performance.now() - start < 24000) {
    await new Promise(requestAnimationFrame)
    if (origin !== world.origin) rebases++
    origin = world.origin
    if (!world.coversRide(ride.state.s)) missing++
    for (const stand of [world.firs, world.deciduous]) {
      if (stand.count >= stand.instanceMatrix.count) overflow++
      peakTrees = Math.max(peakTrees, stand.count)
    }
    point.set(target.x, target.y, origin - boundary).applyMatrix4(world.canopy.matrix.value)
    const texel = [point.x, point.y].map((v) => v * 0.5 * world.canopy.buffer.width)
    if (previous)
      for (let i = 0; i < 2; i++) {
        const d = texel[i] - previous[i]
        maxTexelShift = Math.max(maxTexelShift, Math.abs(d - Math.round(d)))
      }
    previous = texel
    samples++
  }
  return {
    end: ride.state.s,
    samples,
    missing,
    collisions: ride.collisions,
    rebases,
    maxTexelShift,
    peakTrees,
    overflow,
  }
}
