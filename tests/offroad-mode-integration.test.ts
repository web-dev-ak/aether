import { expect, test } from 'vitest'
import { Mesh, Raycaster, Vector3 } from 'three'
import { defaults } from '../src/config'
import {
  createFreeTerrain,
  OFFROAD_MAX_TILES,
  OFFROAD_TILE,
  OffroadWorld,
  offroadRegions,
  type OffroadRegion,
} from '../src/offroad-world'
import { geometry, idleInput, Ride } from '../src/physics'
import { Road } from '../src/road'

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value))
const angle = (value: number) => Math.atan2(Math.sin(value), Math.cos(value))
const seed = 9781
const bike = 2
function riding(region: OffroadRegion, trail = true) {
  const terrain = createFreeTerrain({ region, seed, trail })
  const ride = new Ride(
    new Road({ ...defaults, bike, offroad: region + 1, seed, trail }),
  )
  ride.freeTerrain = terrain
  ride.state.v = 7
  ride.state.d = terrain.trailX(0)
  ride.state.heading = terrain.trailHeading(0, 0)
  return { ride, terrain }
}
function steer(ride: Ride, east: number, north: number, gas: number) {
  const desired = Math.atan2(east - ride.state.d, north - ride.state.s)
  const turn = clamp(angle(desired - ride.state.heading) * 2.4, -1, 1)
  ride.tick({ ...idleInput, turn, gas }, 0, 0)
}

test.each(offroadRegions)(
  '$name trail can be left and rejoined with continuous steering',
  ({ id }) => {
    const { ride, terrain } = riding(id)
    const m = ride.state
    expect(ride.onTrail).toBe(true)
    const side = id % 2 ? -1 : 1
    const outward = terrain.trailX(-38) + side * 32
    for (let i = 0; i < 1600 && Math.abs(m.d - terrain.trailX(-m.s)) < 16; i++)
      steer(ride, outward, 38, 0.48)
    expect(ride.onTrail).toBe(false)
    expect(Math.abs(m.d - terrain.trailX(-m.s))).toBeGreaterThanOrEqual(16)
    const excursionNorth = m.s
    const north = m.s + 54
    const east = terrain.trailX(-north)
    for (let i = 0; i < 2500 && !ride.onTrail; i++)
      steer(ride, east, north, 0.4)
    expect(ride.onTrail).toBe(true)
    expect(m.s - excursionNorth).toBeGreaterThan(12)
    expect(m.v).toBeGreaterThan(0)
    expect(m.km).toBeGreaterThan(0.025)
    expect(ride.collisions).toBe(0)

    const hidden = riding(id, false)
    const target = hidden.terrain.trailX(-50)
    for (let i = 0; i < 320; i++) steer(hidden.ride, target, 50, 0.45)
    expect(hidden.ride.onTrail).toBe(false)
    expect(hidden.ride.state.km).toBeGreaterThan(0.01)
    expect(hidden.terrain.sample(target, -50).trail).toBe(0)
  },
)

test('the actual ride and bounded tile streamer agree crossing and rebasing on both axes', () => {
  const world = new OffroadWorld({ seed, region: 0, trail: false })
  const { ride } = riding(0, false)
  ride.freeTerrain = world.terrain
  const m = ride.state
  const origin = (at: number) => Math.floor(at / OFFROAD_TILE) * OFFROAD_TILE
  let maxTiles = 0
  let maxDressing = 0
  let crossings = 0
  let worst = 0
  const wheelFront = geometry[bike][0],
    wheelRear = geometry[bike][1]
  const ray = new Raycaster()
  try {
    for (const [east, north] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      Object.assign(m, {
        d: east * (OFFROAD_TILE * 2191 - 6),
        s: north * (OFFROAD_TILE * 2054 - 6),
        v: 10,
        heading: Math.atan2(east, north),
        lean: 0,
        side: 0,
      })
      const aimX = m.d + east * 90
      const aimNorth = m.s + north * 90
      let lastCell: string | undefined
      for (let step = 0; step <= 850; step++) {
        if (step % 30 === 0) {
          const x = m.d,
            z = -m.s
          const ox = origin(x),
            oz = origin(z)
          const ix = Math.floor(x / OFFROAD_TILE),
            iz = Math.floor(z / OFFROAD_TILE)
          const key = ix + ':' + iz
          world.stream(x, z, ox, oz)
          if (lastCell && lastCell !== key) crossings++
          lastCell = key
          maxTiles = Math.max(maxTiles, world.tileCount)
          maxDressing = Math.max(maxDressing, world.dressingCount)
          for (const wheel of [-wheelRear, 0, wheelFront]) {
            const wx = x + wheel * Math.sin(m.heading),
              wz = z - wheel * Math.cos(m.heading)
            expect(world.covers(wx, wz)).toBe(true)
            const ground = world.group.getObjectByName(
              'Offroad ground ' +
                Math.floor(wx / OFFROAD_TILE) +
                ':' +
                Math.floor(wz / OFFROAD_TILE),
            ) as Mesh
            ground.updateWorldMatrix(true, false)
            const sampled = world.terrain.height(wx, wz)
            ray.set(
              new Vector3(wx - ox, sampled + 2, wz - oz),
              new Vector3(0, -1, 0),
            )
            const hit = ray.intersectObject(ground, false)[0]
            expect(hit).toBeDefined()
            worst = Math.max(worst, Math.abs(hit.point.y - sampled))
          }
          const pose = ride.pose()
          expect(pose.x).toBe(x)
          expect(pose.z).toBe(z)
          expect([pose.y, pose.grade, pose.bank].every(Number.isFinite)).toBe(
            true,
          )
        }
        steer(ride, aimX, aimNorth, 0.52)
      }
      expect(east * m.d).toBeGreaterThan(OFFROAD_TILE * 2191)
      expect(north * m.s).toBeGreaterThan(OFFROAD_TILE * 2054)
    }
  } finally {
    world.dispose()
  }
  expect(maxTiles).toBeLessThanOrEqual(OFFROAD_MAX_TILES)
  expect(maxDressing).toBeLessThanOrEqual(9)
  expect(crossings).toBeGreaterThanOrEqual(4)
  expect(worst).toBeLessThan(0.0001)
  expect(world.group.children.length).toBe(0)
  if (process.env.AETHER_OFFROAD_REPORT)
    console.log(
      JSON.stringify({
        maxTiles,
        maxDressing,
        crossings,
        maxContactErrorMm: worst * 1000,
      }),
    )
}, 12000)
