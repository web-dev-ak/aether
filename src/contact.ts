import RAPIER from '@dimforge/rapier3d-compat'
import type { Ride } from './physics'
import type { Tile } from './terrain'
import { CHUNK } from './road'
import { tunnel } from './config'
import { elevation, groundPoint, hasRail, offset, waterLevel } from './ground'

// Trunks, large boulders and buildings use small horizontal footprints.
// Index in absolute coordinates so an origin rebase cannot move a collider.
type Obstacle = { x: number; z: number; r: number }
export class Obstacles {
  private cells = new Map<number, Obstacle[]>()
  private key(x: number, z: number) {
    return Math.floor(z / 12) * 4096 + Math.floor(x / 12)
  }
  constructor(tile: Pick<Tile, 'index' | 'props'>) {
    for (const kind of ['trees', 'stones', 'chalet', 'lamp', 'chevron', 'windmill']) {
      for (const [x, , localZ, , size] of tile.props[kind] ?? []) {
        if (kind === 'stones' && size < 0.62) continue
        const z = localZ - tile.index * CHUNK
        const r =
          0.32 +
          (kind === 'trees'
            ? size * 0.015
            : kind === 'windmill'
              ? size * 2.3
              : kind === 'stones'
                ? 0.79 * size
                : kind === 'chalet'
                  ? 3.1
                  : 0.11)
        const obstacle = { x, z, r }
        const left = this.key(x - r, z - r),
          right = this.key(x + r, z - r)
        const top = this.key(x - r, z + r)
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
    }
  }
  resolve(ride: Ride) {
    const m = ride.state,
      p = ride.road.at(m.s)
    const q = groundPoint(p, m.d)
    const cell = this.cells.get(this.key(q.x, q.z))
    if (!cell) return
    for (const o of cell) {
      const x = q.x - o.x,
        z = q.z - o.z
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
