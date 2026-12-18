import RAPIER from '@dimforge/rapier3d-compat'
import { geometry, rollingRadius, type Ride, type State } from './physics'
import { stoneProfile, tireHeight, type StoneProfile } from './stone'
import type { Tile } from './terrain'
import { CHUNK } from './road'
import { clamp, tunnel } from './config'
import { elevation, groundPoint, hasRail, offset, waterLevel } from './ground'

// Resolve velocity in the bike's own basis: preserve the tangent, remove the
// inward component, and absorb energy rather than pointing the bike along a
// different direction. A projected motion requiring reverse travel stops.
function absorbImpact(
  ride: Ride, forwardNormal: number, sideNormal: number, radius: number, friction: number, drag: number,
) {
  const m = ride.state
  const inward = (m.v - m.backSpeed) * forwardNormal + m.side * sideNormal
  if (inward >= -1e-6) return false
  if (m.backSpeed > 0) {
    // The rider plants their feet when the rear meets a solid obstacle.
    m.backSpeed = m.wheelF = m.wheelR = m.yawRate = 0
    return true
  }
  // The circular footprint's normal passes through its centre. Only friction
  // has a yaw arm. Work per unit mass, using the tire model's I / mass.
  const [front, rear] = geometry[ride.c.bike]
  const inertia = (front + rear) ** 2 * 0.253
  const tangent = m.side * forwardNormal - m.v * sideNormal
  const yaw = m.yawRate * 0.45
  const slip = tangent - radius * yaw
  // Cap the old surface drag by Coulomb friction and by the impulse that
  // would stop contact slip. An arbitrarily light brush costs almost nothing.
  const limit = Math.min(-inward * friction, Math.abs(tangent) * drag)
  const impulse = clamp(slip / (1 + radius ** 2 / inertia), -limit, limit)
  const forward = -(tangent - impulse) * sideNormal
  const side = (tangent - impulse) * forwardNormal
  // Walking steering is integrated in Ride, including at a blocked stop.
  m.v = forward > 0.01 ? forward : 0
  m.side = m.v > 0 ? side : 0
  m.wheelF = Math.min(m.wheelF, m.v)
  m.wheelR = Math.min(m.wheelR, m.v)
  m.yawRate = m.v > 0.75 ? clamp(yaw + radius * impulse / inertia, -1.45, 1.45) : yaw
  m.rollRate *= 0.45
  return true
}

// Trunks, large boulders and buildings use small horizontal footprints.
// Index in absolute coordinates so an origin rebase cannot move a collider.
type Obstacle = { x: number; z: number; r: number; dx: number; dz: number }
export class Obstacles {
  private stones = new Map<number, StoneProfile[]>()
  stoneHeight(x: number, z: number, fx: number, fz: number) {
    const cell = this.stones.get(this.key(x, z))
    if (!cell) return 0
    let height = 0
    for (const stone of cell)
      height = Math.max(height, tireHeight(stone, x, z, fx, fz, rollingRadius))
    return height
  }
  private cells = new Map<number, Obstacle[]>()
  private key(x: number, z: number) {
    return Math.floor(z / 12) * 4096 + Math.floor(x / 12)
  }
  constructor(tile: Pick<Tile, 'index' | 'props'> & Partial<Pick<Tile, 'falls'>>) {
    for (const kind of [
      'trees',
      'stones',
      'riprap',
      'chips',
      'ledges',
      'crags',
      'chalet',
      'lamp',
      'chevron',
      'windmill',
    ]) {
      for (const [x, , localZ, yaw, size, stretch, aspect, , burial] of tile.props[kind] ?? []) {
        const z = localZ - tile.index * CHUNK
        if (kind === 'chips' || kind === 'stones' || kind === 'riprap') {
          // Quality-dependent scatter has no burial field and stays decorative.
          if (burial === undefined && kind === 'chips') continue
          // Legacy rows use the standard scatter placement depth.
          const depth = burial ?? (kind === 'stones' ? 0.28 : 0.21 * size)
          const stone = stoneProfile(x, z, yaw, size, stretch ?? 1, depth, kind !== 'stones')
          if (stone.height <= 0) continue
          if (stone.height < rollingRadius) {
            const reach = Math.max(stone.width, stone.depth) + rollingRadius
            this.index(this.stones, stone, x, z, reach)
            continue
          }
        }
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
    // Index the contact skin and up to one tick at the 90 m/s governor
    // (including lateral slip) so an end point in the next cell still sees it.
    const reach = r + 0.025 + (dx || dz ? 0 : 0.85)
    this.index(this.cells, obstacle, x, z, reach, dx, dz)
  }
  private index<T>(cells: Map<number, T[]>, item: T, x: number, z: number, reach: number, dx = 0, dz = 0) {
    const minX = Math.min(x, x + dx) - reach,
      minZ = Math.min(z, z + dz) - reach
    const left = this.key(minX, minZ),
      right = this.key(Math.max(x, x + dx) + reach, minZ)
    const top = this.key(minX, Math.max(z, z + dz) + reach)
    for (let row = left; row <= top; row += 4096) {
      for (let key = row; key <= row + right - left; key++) {
        let cell = cells.get(key)
        if (!cell) {
          cell = []
          cells.set(key, cell)
        }
        cell.push(item)
      }
    }
  }
  resolve(ride: Ride, previous?: Pick<State, 's' | 'd'>) {
    const m = ride.state,
      p = ride.road.at(m.s)
    const q = groundPoint(p, m.d)
    const cell = this.cells.get(this.key(q.x, q.z))
    if (!cell) return
    const start = previous ? groundPoint(ride.road.at(previous.s), previous.d) : q
    const vx = q.x - start.x, vz = q.z - start.z
    const travel2 = vx * vx + vz * vz
    for (const o of cell) {
      const radius = o.r + 0.025
      let retreat = 0
      let x = q.x - o.x,
        z = q.z - o.z
      // Closest point on the trunk or rock, including rounded ends.
      if (o.dx || o.dz) {
        const t = Math.max(0, Math.min(1, (x * o.dx + z * o.dz) / (o.dx * o.dx + o.dz * o.dz)))
        x -= t * o.dx
        z -= t * o.dz
      } else if (travel2 > 0.025 ** 2) {
        // Below skin thickness keep the resting pivot and separation gap.
        // Earliest segment/disk intersection. Sampling just the end point
        // can miss a trunk or use its far (separating) face as the normal.
        const sx = start.x - o.x, sz = start.z - o.z
        const c = sx * sx + sz * sz - radius * radius
        const b = sx * vx + sz * vz
        const discriminant = b * b - travel2 * c
        if (c >= -1e-9 && b < 0 && discriminant >= 0) {
          const t = Math.max(0, (-b - Math.sqrt(discriminant)) / travel2)
          if (t <= 1) {
            retreat = 1 - t
            x -= retreat * vx
            z -= retreat * vz
          }
        }
      }

      // The thin contact skin keeps throttle from repeatedly accelerating
      // through the small separation gap at a resting contact.
      if (x * x + z * z > radius * radius + 1e-8) continue
      const length = Math.hypot(x, z)
      const yaw = p.yaw + m.heading
      const normal = length > 0.0001 ? Math.atan2(x, -z) : yaw + Math.PI
      if (retreat || length < o.r) {
        // Keep residual travel along the contact plane so a glancing hit
        // at t=0 cannot pin a steering rider to the same spot.
        const depth = retreat ? -retreat * (vx * x + vz * z) / length : radius - length
        const push = offset(p, m.d, Math.cos(normal - p.yaw) * depth, Math.sin(normal - p.yaw) * depth)
        m.s = push.s
        m.d = push.d
        // Express the same world heading in the corrected road frame. This
        // compensates for a curved-road coordinate change, not a chassis turn.
        const frameShift = ride.road.at(push.s).yaw - p.yaw
        m.heading -= Math.atan2(Math.sin(frameShift), Math.cos(frameShift))
      }
      const relativeNormal = normal - yaw
      if (absorbImpact(ride, Math.cos(relativeNormal), Math.sin(relativeNormal), 0.32, 0.3, 0.22))
        ride.collisions++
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
    // Keep a planted rear wheel against the 1 cm separation skin. Otherwise
    // held reverse accelerates repeatedly into the gap after every stop.
    const rearRest = m.backSpeed > 0 && Math.abs(before) <= 0.360001
    if (!rearRest && !bike.intersectsShape(pos, rotation, wall, center, rotation)) return
    m.d = boundary + direction * 0.36
    if (absorbImpact(r, direction * Math.sin(m.heading), direction * Math.cos(m.heading), 0.25, 0.16, 0.12))
      r.collisions++
  }
}
