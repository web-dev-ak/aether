import RAPIER from '@dimforge/rapier3d-compat'
import type { Ride } from './physics'
import type { Tile } from './terrain'
import { CHUNK } from './road'
import { tunnel } from './config'
import { elevation, groundPoint, hasRail, offset, waterLevel } from './ground'

// Trunks, large boulders and buildings use small horizontal footprints.
// Index in absolute coordinates so an origin rebase cannot move a collider.
type Obstacle = { x: number; z: number; r: number; dx: number; dz: number }
export class Obstacles {
  private cells = new Map<number, Obstacle[]>()
  private key(x: number, z: number) {
    return Math.floor(z / 12) * 4096 + Math.floor(x / 12)
  }
  constructor(tile: Pick<Tile, 'index' | 'props'> & Partial<Pick<Tile, 'falls'>>) {
    for (const kind of [
      'trees',
      'stones',
      'riprap',
      'ledges',
      'crags',
      'chalet',
      'lamp',
      'chevron',
      'windmill',
    ]) {
      for (const [x, , localZ, yaw, size, , aspect] of tile.props[kind] ?? []) {
        if (kind === 'stones' && size < 0.62) continue
        const z = localZ - tile.index * CHUNK
        if (kind === 'crags') {
          // Approximate the rotated foot of a slab with a capsule aligned
          // to its longer axis. Include the bike radius on the short axis.
          const across = size * 0.81
          const along = across * aspect
          const half = Math.abs(across - along)
          const dx = half * (across > along ? Math.cos(yaw) : Math.sin(yaw))
          const dz = half * (across > along ? -Math.sin(yaw) : Math.cos(yaw))
          this.add(x - dx, z - dz, Math.min(across, along) + 0.32, dx * 2, dz * 2)
          continue
        }
        const r =
          0.32 +
          (kind === 'trees'
            ? size * 0.015
            : kind === 'windmill'
              ? size * 2.3
              : kind === 'stones' || kind === 'ledges' || kind === 'riprap'
                ? 0.79 * size
                : kind === 'chalet'
                  ? 3.1
                  : 0.11)
        this.add(x, z, r)
      }
    }
    for (const [x, , z, bx, , bz, r] of tile.falls ?? []) {
      this.add(x, z - tile.index * CHUNK, 0.32 + r * 0.83, bx - x, bz - z)
    }
  }
  private add(x: number, z: number, r: number, dx = 0, dz = 0) {
    const obstacle = { x, z, r, dx, dz }
    const minX = Math.min(x, x + dx) - r,
      minZ = Math.min(z, z + dz) - r
    const left = this.key(minX, minZ),
      right = this.key(Math.max(x, x + dx) + r, minZ)
    const top = this.key(minX, Math.max(z, z + dz) + r)
    for (let row = left; row <= top; row += 4096) {
      for (let key = row; key <= row + right - left; key++) {
        let cell = this.cells.get(key)
        if (!cell) {
          cell = []
          this.cells.set(key, cell)
        }
        cell.push(obstacle)
      }
    }
  }
  resolve(ride: Ride) {
    const m = ride.state,
      p = ride.road.at(m.s)
    const q = groundPoint(p, m.d)
    const cell = this.cells.get(this.key(q.x, q.z))
    if (!cell) return
    for (const o of cell) {
      let x = q.x - o.x,
        z = q.z - o.z
      // Closest point on the trunk or rock, including rounded ends.
      if (o.dx || o.dz) {
        const t = Math.max(0, Math.min(1, (x * o.dx + z * o.dz) / (o.dx * o.dx + o.dz * o.dz)))
        x -= t * o.dx
        z -= t * o.dz
      }
      if (x * x + z * z >= o.r * o.r) continue
      const length = Math.hypot(x, z)
      const yaw = p.yaw + m.heading
      const normal = length > 0.0001 ? Math.atan2(x, -z) : yaw + Math.PI
      const depth = o.r - length + 0.025
      const push = offset(p, m.d, Math.cos(normal - p.yaw) * depth, Math.sin(normal - p.yaw) * depth)
      m.s = push.s
      m.d = push.d
      const incidence = Math.cos(normal - yaw)
      if (incidence < 0) {
        // Deflect along the nearest tangent with a small separation angle.
        const side = Math.sin(normal - yaw) > 0 ? 1 : -1
        m.heading += side * (Math.asin(-incidence) + 0.12)
        m.v *= 0.91 - 0.68 * incidence * incidence
        m.wheelF = m.wheelR = m.v
        m.side = m.yawRate = 0
        ride.collisions++
      }
      return
    }
  }
}

// Test the swept path of a capsule against the actual roadside structures.
// Retain the approach side so hitting a rail from the field cannot put the
// rider on the other side. The same query works when travelling backwards.
export async function contactSolver() {
  await RAPIER.init()
  const bike = new RAPIER.Capsule(0.38, 0.25)
  const wall = new RAPIER.Cuboid(0.1, 2, 2)
  const rotation = { x: 0, y: 0, z: 0, w: 1 }
  const center = { x: 0, y: 0, z: 0 }
  return (r: Ride, priorD: number) => {
    const m = r.state,
      c = r.c
    const side = Math.sign(m.d),
      w = c.width * 0.5
    if (Math.abs(m.d) < w && Math.abs(priorD) < w) return
    if (
      Math.abs(m.d) > w + 0.91 &&
      (Math.abs(m.d) > 1340 || elevation(r.road, m.s, m.d) < waterLevel(c) - 0.12)
    ) {
      r.recover()
      return true
    }
    const inTunnel = tunnel(m.s)
    if (!inTunnel && !hasRail(c, m.s, side)) return
    const boundary = side * (w + (inTunnel ? 1.2 : 0.65))
    const before = priorD - boundary,
      after = m.d - boundary
    const direction = Math.sign(before) || -side
    if (direction * after > 0.36 || (direction * after >= 0 && Math.abs(after) > Math.abs(before)))
      return
    const pos = { x: direction * Math.max(0, direction * after), y: 0, z: 0 }
    if (!bike.intersectsShape(pos, rotation, wall, center, rotation)) return
    m.d = boundary + direction * 0.36
    const along = Math.cos(m.heading)
    const glance = Math.atan2(direction * 0.085, along < 0 ? -1 : 1)
    m.heading += Math.atan2(Math.sin(glance - m.heading), Math.cos(glance - m.heading))
    m.side = m.yawRate = m.rollRate = 0
    m.lean *= 0.35
    m.v *= 0.88 * Math.max(0.26, Math.abs(along))
    m.wheelF = m.wheelR = m.v
    r.collisions++
  }
}
