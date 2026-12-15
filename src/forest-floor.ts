import { bridge, random, tunnel, WOODS, type Settings } from './config'
import { CHUNK } from './road'
import type { MeshData } from './terrain'

type Point = { x: number; y: number; z: number }
type Sample = (station: number, offset: number) => Point
type Ring = Point & { radius: number }

// Sweep irregular rings around a path. Use physical length for the bark
// grain so a long log has the same texture density as a short root.
function limb(g: MeshData, path: Ring[], sides: number, phase: number, broken = false) {
  const start = g.pos.length / 3
  const stride = sides + 1
  const end = path.length - 1
  let v = phase
  const wraps = path[0].radius > 0.21 ? 2 : 1
  for (let i = 0; i <= end; i++) {
    const p = path[i],
      a = path[Math.max(i - 1, 0)],
      b = path[Math.min(i + 1, end)]
    const dx = b.x - a.x,
      dz = b.z - a.z,
      dy = b.y - a.y
    if (i) v += Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z) * 1.37
    const length = Math.hypot(dx, dy, dz) || 1
    const horizontal = Math.hypot(dx, dz) || 1
    const nx = dz / horizontal,
      nz = -dx / horizontal
    const split = broken && (i === 0 || i === end)
    for (let k = 0; k <= sides; k++) {
      const angle = ((k % sides) * Math.PI * 2) / sides
      const r = p.radius * (1 + 0.09 * Math.sin(3 * angle + phase) + 0.046 * Math.sin(5 * angle + i))
      const along = split ? (0.25 * Math.cos(4 * angle + phase) + 0.19 * Math.sin(3 * angle)) * r : 0
      const up = Math.sin(angle),
        w = r * Math.cos(angle)
      const forward = (along - (r * up * dy) / horizontal) / length
      // Radial normals match at the UV seam. Calculate them here so
      // terrain uploads never rebuild the bark normals on the main thread.
      const tilt = (-up * dy) / (length * horizontal)
      g.norm.push(
        nx * Math.cos(angle) + tilt * dx,
        (up * horizontal) / length,
        nz * Math.cos(angle) + tilt * dz,
      )
      const light = 0.74 + 0.36 * up + 0.11 * Math.sin(3 * angle + phase)
      const moss = Math.max(0, up) * (0.55 + 0.45 * Math.cos(phase + i * 1.8 + angle))
      g.vertex(
        p.x + nx * w + forward * dx,
        p.y + (r * up * horizontal + along * dy) / length,
        p.z + nz * w + forward * dz,
        (wraps * k) / sides,
        v + 0.07 * Math.sin(angle * 2 + i * 0.72),
        light * (1.25 - 0.37 * moss),
        light * (0.94 + 0.142 * moss),
        light * (0.78 - 0.28 * moss),
      )
      if (k < sides && i < end) g.quad(start + i * stride + k, stride)
    }
  }
  if (!broken) return
  for (const i of [0, end]) {
    const p = path[i],
      j = g.pos.length / 3
    const q0 = path[i ? end - 1 : 1]
    const scale = 1 / Math.hypot(p.x - q0.x, p.y - q0.y, p.z - q0.z)
    for (let k = 0; k < sides + 2; k++)
      g.norm.push((p.x - q0.x) * scale, (p.y - q0.y) * scale, (p.z - q0.z) * scale)
    g.vertex(p.x, p.y, p.z, 0.5, 0.5, 2.34, 1.44, 0.82)
    for (let k = 0; k <= sides; k++) {
      const q = 3 * (start + i * stride + k)
      const theta = (k * 6.283) / sides
      g.vertex(
        g.pos[q],
        g.pos[q + 1],
        g.pos[q + 2],
        0.5 + 0.32 * Math.cos(theta),
        0.5 + 0.32 * Math.sin(theta),
        1.28,
        0.84,
        0.54,
      )
      if (k) g.idx.push(j, j + k + (i ? 0 : 1), j + k + (i ? 1 : 0))
    }
  }
}

// All input positions are in road coordinates. Each path samples the
// rendered triangles and remains local to its own 256 m section.
export function forestFloor(c: Settings, base: number, at: Sample, timber: MeshData) {
  const rand = random(c.seed ^ (base + 0x56d82))
  const falls: number[][] = []
  const width = c.width * 0.5
  // Resolve tree clearance after all rows have been planted. Keep the
  // station order for draw ranges, even when a candidate is rejected.
  const commands: ((trees: number[][]) => void)[] = []
  const starts: number[] = []
  const row = () => commands.push(() => starts.push(timber.idx.length))
  function finish(trees: number[][]) {
    for (const build of commands) build(trees)
    return starts
  }
  function roots(s: number, d: number, h: number, biome: number) {
    if (
      !c.quality ||
      h < 10 ||
      Math.abs(d) > width + 11 ||
      s < 3 ||
      s > CHUNK - 3 ||
      ![WOODS, 0, 2, 5, 6, 4].includes(biome)
    )
      return
    const scale = Math.min(1.15, h * 0.045)
    const phase = rand() * 6.28
    const count = 5
    for (let i = 0; i < count; i++) {
      const angle = phase + (6.28 * i) / count + 0.6 * rand()
      const reach = (0.84 + rand() * 1.41) * scale
      const bend = (rand() - 0.5) * 1.28
      const girth = 0.82 + 0.17 * Math.cos(angle * 2 + phase)
      const knots = [0, 0.19, 0.39, 0.67, 0.84, 1].map((t, k) => {
        const theta = angle + t * bend + 0.14 * Math.sin(phase + 8 * t)
        const p = at(s + reach * t * Math.cos(theta), d + reach * t * Math.sin(theta))
        const radius = scale * girth * [0.32, 0.32, 0.225, 0.134, 0.085, 0.03][k]
        p.y += scale * girth * [1.15, 0.44, 0.081, 0.016, -0.035, -0.19][k]
        return { ...p, radius }
      })
      const grain = rand() * 6.28
      if (c.quality === 1 && i % 2) continue
      commands.push(() => limb(timber, knots, 6, grain))
      if (i % 2 === 0 && c.quality > 1) {
        const fork = [0.52, 0.68, 0.89].map((t, j) => {
          const p = at(
            s + reach * t * Math.cos(angle + 0.52 * t),
            d + reach * t * Math.sin(angle + 0.52 * t),
          )
          p.y += 0.024 - 0.047 * j
          return { ...p, radius: scale * (0.101 - 0.041 * j) }
        })
        commands.push(() => limb(timber, [{ ...knots[2], radius: 0.11 * scale }, ...fork], 4, angle))
      }
    }
  }
  function windfall(s: number, biome: number, shelter: number) {
    if (
      !c.quality ||
      s % 8 ||
      s > CHUNK - 8 ||
      Math.abs(base + s) < 65 ||
      ![WOODS, 0, 2, 5].includes(biome) ||
      shelter < -0.42 ||
      rand() > c.density * (biome === WOODS ? 0.55 : biome === 0 ? 0.125 : 0.28)
    )
      return
    const side = rand() < 0.5 ? -1 : 1
    const start = s + rand() * 1.6
    const d = width + 2 + rand() * 4.6
    const length = 2.7 + rand() * 3.35,
      angle = 0.08 + rand() * 0.95
    const radius = 0.16 + rand() * 0.19
    const path: Ring[] = []
    for (let j = 0; j <= 6; j++) {
      const t = j / 6,
        station = start + length * Math.cos(angle) * t
      if (tunnel(base + station) || bridge(base + station)) return
      const p = at(station, side * (d + length * Math.sin(angle) * t))
      const r = radius * (1 - 0.36 * t)
      p.y += r * 0.66
      path.push({ ...p, radius: r })
    }
    // Avoid logs bent around a crest, water and implausibly steep banks.
    const a = path[0],
      b = path[6]
    if (
      Math.abs(a.y - b.y) > length * 0.52 ||
      path.some((p, i) => p.y < -31 || Math.abs(p.y - a.y - ((b.y - a.y) * i) / 6) > 0.22)
    )
      return
    const grain = rand() * 6.28
    const branches: { path: Ring[]; phase: number }[] = []
    for (let i = 1; i < 6; i++) {
      if (rand() < 0.34) continue
      const p = path[i],
        rise = p.radius * (1.35 + rand() * 1.7)
      const x = (rand() - 0.5) * 1.1,
        z = rand() * 0.54
      branches.push({
        path: [
          { ...p, radius: p.radius * 0.34 },
          { x: p.x + x * 0.59, y: p.y + rise * 0.62, z: p.z + z * 0.34, radius: p.radius * 0.24 },
          { x: p.x + x, y: p.y + rise, z: p.z + z, radius: p.radius * 0.12 },
        ],
        phase: rand() * 6.28,
      })
    }
    commands.push((trees) => {
      const dx = b.x - a.x,
        dz = b.z - a.z
      for (const tree of trees) {
        const x = tree[0] - a.x,
          z = tree[2] - a.z
        if (Math.abs(x) > Math.abs(dx) + 2 || Math.abs(z) > Math.abs(dz) + 2) continue
        const t = Math.max(0, Math.min(1, (x * dx + z * dz) / (dx * dx + dz * dz)))
        if (Math.hypot(x - dx * t, z - dz * t) < radius + tree[4] * 0.033 + 0.13) return
      }
      limb(timber, path, 11, grain, true)
      for (const branch of branches) limb(timber, branch.path, 5, branch.phase, true)
      falls.push([a.x, a.y, a.z, b.x, b.y, b.z, radius])
    })
  }
  return { roots, windfall, falls, finish, row }
}
