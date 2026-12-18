// Vertical instance scaling shared with the renderer. Unit cap heights are
// the maxima of Materials' fractured stone and flattened chip geometries.
export const stoneScaleY = (size: number, yaw: number) => size * (0.63 + 0.23 * Math.cos(yaw * 2))

export function stoneProfile(
  x: number,
  z: number,
  yaw: number,
  size: number,
  stretch: number,
  burial: number,
  chip: boolean,
) {
  const top = stoneScaleY(size, yaw) * (chip ? 0.644579 : 0.836716)
  // The exposed cross section narrows as an ellipsoid sinks below grade.
  const exposed = Math.sqrt(Math.max(0, 1 - (burial / top) ** 2))
  return {
    x,
    z,
    cos: Math.cos(yaw),
    sin: Math.sin(yaw),
    height: top - burial,
    width: size * exposed,
    depth: size * stretch * (chip ? 0.73 : 1) * exposed,
  }
}
export type StoneProfile = ReturnType<typeof stoneProfile>

// Approximate the cap by an elliptical paraboloid. The rolling circle
// contacts the highest support under its arc, often ahead of the axle.
export function tireHeight(
  stone: StoneProfile,
  x: number,
  z: number,
  fx: number,
  fz: number,
  radius: number,
) {
  const { cos, sin, width, depth, height } = stone
  const dx = x - stone.x,
    dz = z - stone.z
  const u = (cos * dx - sin * dz) / width,
    v = (sin * dx + cos * dz) / depth
  const du = (cos * fx - sin * fz) / width,
    dv = (sin * fx + cos * fz) / depth
  // Maximize cap(t) - t²/(2R), then evaluate the exact circle sag there.
  const t = -(u * du + v * dv) / (du * du + dv * dv + 0.5 / (radius * height))
  if (Math.abs(t) >= radius) return 0
  const cap = height * (1 - (u + t * du) ** 2 - (v + t * dv) ** 2)
  return Math.max(0, cap + Math.sqrt(radius ** 2 - t ** 2) - radius)
}
