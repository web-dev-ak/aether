import * as T from 'three'
import { expect, it, vi } from 'vitest'
import { Assets } from '../src/assets'
import type { Atmosphere } from '../src/atmosphere'
import { Canopy } from '../src/canopy'
import { defaults } from '../src/config'
import { Ride } from '../src/physics'
import { Road, originAt } from '../src/road'
import { Trail } from '../src/trail'

it('keeps the forest shadow grid fixed on cached frames and after a terrain upload', () => {
  const assets = new Assets()
  assets.textures = { spruce: new T.Texture(), island_tree_01: new T.Texture() }
  const canopy = new Canopy(assets)
  const renderer = {
    shadowMap: { autoUpdate: true },
    getRenderTarget: () => null,
    setRenderTarget: vi.fn(),
    render: vi.fn(),
  } as unknown as T.WebGLRenderer
  const scene = new T.Scene()
  const sun = new T.Vector3(0.28, 0.33, 0.9).normalize()
  let revision = 1
  const draw = (origin: number) =>
    canopy.draw(renderer, scene, new T.Vector3(3, 6, -254 + origin), sun, origin, revision, 1)
  const project = (origin: number) =>
    new T.Vector3(-7, 4, -262 + origin).applyMatrix4(canopy['matrix'].value)
  expect(draw(0)).toBe(true)
  const absolute = project(0)
  for (const origin of [256, 512, -256, 0]) {
    expect(draw(origin)).toBeUndefined()
    expect(project(origin).distanceTo(absolute)).toBeLessThan(1e-9)
    revision++
    expect(draw(origin)).toBe(true)
    expect(project(origin).distanceTo(absolute)).toBeLessThan(1e-9)
  }
  expect(renderer.render).toHaveBeenCalledTimes(5)
  const reduced = (x: number) =>
    canopy.draw(renderer, scene, new T.Vector3(3 + x, 6, -254), sun, 0, revision, 1, true)
  expect(reduced(40)).toBeUndefined()
  expect(reduced(48)).toBe(true)
  revision++
  expect(reduced(49)).toBe(true)
})

it('leaves earlier off-road tyre marks and drifting dust at their world positions', () => {
  const ride = new Ride(new Road({ ...defaults }))
  const atm = { wind: 1, wet: 0.2, snow: 0, u: { daylight: { value: 1 } } } as Atmosphere
  const control = new Trail(new T.Scene())
  const live = new Trail(new T.Scene())
  Object.assign(ride.state, { d: 9.5, v: 24 })
  for (let i = 0; i < 12; i++) {
    ride.state.s = 254 + i * 0.4
    ride.state.clock = i / 60
    const origin = originAt(ride.state.s)
    control.update(ride, atm, 0, 1080, false)
    live.update(ride, atm, origin, 1080, false)
    if (!origin) continue
    expect(live['cloud'].visible && live['ribbon'].visible).toBe(true)
    expect(live['clouds'].drawRange.count).toBe(i + 1)
    expect(live['marks'].drawRange.count).toBe(i * 6)
    for (const key of ['trail', 'centers'] as const) {
      const count = (i + 1) * (key === 'trail' ? 2 : 1)
      for (let j = 0; j < count; j++) {
        const a = new T.Vector3().fromBufferAttribute(control[key], j)
        const b = new T.Vector3().fromBufferAttribute(live[key], j)
        b.z -= origin
        expect(a.distanceTo(b)).toBeLessThan(0.00002)
      }
    }
  }
  expect(originAt(ride.state.s)).toBe(256)
})

it('emits smoke at rest, leaves rubber on launch and clears old effects', () => {
  const ride = new Ride(new Road({ ...defaults }))
  const atm = { wind: 0, wet: 0, snow: 0, u: { daylight: { value: 1 } } } as Atmosphere
  const trail = new Trail(new T.Scene())
  const update = () => trail.update(ride, atm, 0, 1080, false)
  const m = ride.state
  Object.assign(m, { burnout: 1, wheelR: 24 })
  for (let i = 0; i < 30; i++) {
    m.clock = i / 30
    update()
  }
  expect(trail['clouds'].drawRange.count).toBe(30)
  update()
  expect(trail['clouds'].drawRange.count).toBe(30)
  Object.assign(m, { v: 6, s: 0.5, clock: 1 })
  update()
  expect(trail['rubber'].getX(0)).toBeGreaterThan(0)
  expect(trail['trail'].getZ(0)).not.toBe(trail['trail'].getZ(2))
  Object.assign(m, { burnout: 0, wheelR: 6, s: 15, clock: 3 })
  update()
  expect(trail['cloud'].visible).toBe(false)
  m.clock = 9
  update()
  expect(trail['ribbon'].visible).toBe(false)
  Object.assign(m, { burnout: 1, wheelR: 24, v: 0 })
  atm.wet = 1
  update()
  expect(trail['cloud'].visible).toBe(false)
})
