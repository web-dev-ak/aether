import { test, expect } from 'vitest'
import * as T from 'three'
import { defaults } from '../src/config'
import { Range } from '../src/range'
import { FirStand } from '../src/fir'
import { Road, originAt } from '../src/road'
import { Ride, idleInput, step } from '../src/physics'
import { View, type Machine } from '../src/machine'
import { elevation, waterLevel } from '../src/ground'

test('a survey point stays in world space across positive and negative origin changes', () => {
  const peaks = new Range({}, defaults)
  const camera = new T.PerspectiveCamera()
  for (const s of [-32768, -1024, -256, 0, 256, 1024, 32768, 2560000]) {
    const before = originAt(s - 0.001),
      after = originAt(s)
    const sample = (origin: number) => {
      camera.position.z = origin - s
      peaks.update(origin, camera, false, 1, 0)
      const z = origin - s - 3200
      const tile = peaks.tiles.find(
        (m) =>
          m.visible && m.position.x === 2560 && Math.abs(m.position.z + peaks.position.z - z) <= 512,
      )
      expect(tile).toBeDefined()
      return new T.Vector2(
        peaks.centre.value.x + 2560 / 16384,
        peaks.centre.value.y + (z - peaks.northing.value) / 16384,
      )
    }
    const a = sample(before),
      b = sample(after)
    // Mirrored texture repeats every two domains.
    expect(Math.abs(a.y - b.y) % 2).toBeCloseTo(0, 6)
    expect(a.x).toEqual(b.x)
  }
})
test('the first inlet separates the navigable meadow from the wooded islands', () => {
  const r = new Road({ ...defaults })
  const level = waterLevel(r.c)
  let land = 0,
    water = 0
  for (let s = -500; s < 500; s += 16) {
    expect(elevation(r, s, 335)).toBeLessThan(level)
    if (elevation(r, s, 570) > level) land++
    else water++
    expect(elevation(r, s, 820)).toBeLessThan(level)
  }
  expect(land).toBeGreaterThan(2)
  expect(water).toBeGreaterThan(2)
})
test('off-road springs respond independently and return to static sag', () => {
  const ride = new Ride(new Road({ ...defaults, bends: 0, hills: 0 }))
  const m = ride.state
  Object.assign(m, { s: 233, d: -13, v: 13 })
  let maxDifference = 0
  for (let i = 0; i < 360; i++) {
    ride.tick({ ...idleInput, gas: 0.16 }, 0, 0)
    maxDifference = Math.max(maxDifference, Math.abs(m.frontRise - m.rearRise))
    expect(Math.abs(m.fork)).toBeLessThan(0.079)
    expect(Math.abs(m.shock)).toBeLessThan(0.069)
  }
  expect(maxDifference).toBeGreaterThan(0.2)
  m.wheelF = m.wheelR = m.v = 0
  for (let i = 0; i < 360; i++) ride.tick({ ...idleInput, brake: 1 }, 0, 0)
  expect(Math.abs(m.frontRise) + Math.abs(m.rearRise)).toBeLessThan(0.01)
  expect(Math.abs(m.fork) + Math.abs(m.shock)).toBeLessThan(0.007)
})
test('chase camera isolates vertical kicks on the meadow while keeping the axle path', () => {
  const size = [globalThis.innerWidth, globalThis.innerHeight]
  Object.assign(globalThis, { innerWidth: 1440, innerHeight: 900 })
  try {
    const ride = new Ride(new Road({ ...defaults, bends: 0, hills: 0 }))
    const view = new View(),
      bike = { root: new T.Group() } as Machine
    const m = ride.state
    m.d = -20
    m.v = 14
    let base = 0,
      eye = 0,
      oldY = 0,
      oldEye = 0,
      lastY = 0,
      lastEye = 0
    for (let i = 0; i < 600; i++) {
      m.s += m.v * step
      m.clock += step
      const p = ride.pose()
      bike.root.position.set(p.x, p.y, p.z)
      view.update(ride, bike, step, 'ride', false)
      const y = view.camera.position.y
      if (i > 4) {
        base += Math.abs(p.y - 2 * lastY + oldY)
        eye += Math.abs(y - 2 * lastEye + oldEye)
      }
      oldY = lastY
      oldEye = lastEye
      lastEye = y
      lastY = p.y
    }
    expect(eye).toBeLessThan(0.75 * base)
  } finally {
    Object.assign(globalThis, { innerWidth: size[0], innerHeight: size[1] })
  }
})

test('close firs stay on the same tree bases when a section changes origin', () => {
  const u = { value: 0 }
  const stand = new FirStand(new T.Texture(), u, u, u, { value: 60 })
  const trees = new T.InstancedMesh(new T.PlaneGeometry(), new T.MeshBasicMaterial(), 2)
  const group = new T.Group()
  trees.name = 'trees'
  group.add(trees)
  trees.setMatrixAt(0, new T.Matrix4().makeTranslation(2, 7, -250))
  trees.setMatrixAt(1, new T.Matrix4().makeTranslation(6, 12, -25))
  for (const i of [0, 1]) trees.setColorAt(i, new T.Color())
  const chunks = new Map([[0, group]])
  const m = new T.Matrix4()
  for (const origin of [0, 256]) {
    group.position.z = origin
    stand.update(chunks, origin, 1, new T.Vector3(3, 9, origin - 255), 60)
    expect(stand.count).toBe(1)
    stand.getMatrixAt(0, m)
    expect(m.elements.slice(12, 15)).toEqual([2, 7, origin - 250])
  }
  stand.update(chunks, 256, 1, new T.Vector3(3, 9, 1), 0)
  expect(stand.visible).toBe(false)
  const geo = stand.geometry
  expect(geo.index!.count).toBeGreaterThan(3000)
  expect(geo.getAttribute('uv').count).toEqual(geo.getAttribute('position').count)
  expect([...geo.getAttribute('position').array].every(Number.isFinite)).toBe(true)
})
