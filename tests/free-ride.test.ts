import { afterEach, describe, expect, test, vi } from 'vitest'
import { defaults, JOURNEY } from '../src/config'
import { createFreeTerrain, OFFROAD_TILE, type OffroadRegion } from '../src/offroad-terrain'
import { Ride, geometry, idleInput, step, type FreeTerrain } from '../src/physics'
import { Presentation } from '../src/presentation'
import { Road, originAt } from '../src/road'
import { latest, preferences, save, share } from '../src/storage'

const rig = (region: OffroadRegion = 0, trail = true) => {
  const c = { ...structuredClone(defaults), offroad: region + 1, trail, bike: 2 }
  const ride = new Ride(new Road(c))
  ride.freeTerrain = createFreeTerrain({ seed: c.seed, region, trail })
  return ride
}

describe('two-axis free ride', () => {
  test.each([0, 1, 2, 3] as const)('region %s can drive beyond opposite tile edges, with or without a trail', (region) => {
    for (const trail of [true, false]) {
      for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const ride = rig(region, trail)
        Object.assign(ride.state, { s: 0, d: 0, heading, auto: true, v: 7 })
        const frames = 3400
        let supported = 0
        let loadMismatch = false
        let highest = 0
        for (let i = 0; i < frames; i++) {
          ride.tick({ ...idleInput, gas: 0.72 }, 0, 0)
          const contact = ride.state.loadF + ride.state.loadR > 0
          supported += +contact
          loadMismatch ||= contact !== (ride.state.lift === 0)
          highest = Math.max(highest, ride.state.lift)
        }
        const { s, d, v, km, fork, shock } = ride.state
        const forward = s * Math.cos(heading) + d * Math.sin(heading)
        expect(forward, 'unconstrained travel in all four directions').toBeGreaterThan(2 * OFFROAD_TILE)
        expect(km).toBeGreaterThan(0.2)
        expect(ride.state.auto).toBe(false)
        expect([s, d, v, fork, shock].every(Number.isFinite)).toBe(true)
        // The final tick need not be grounded after crossing a real crest.
        // Verify support throughout the route instead of forcing an arbitrary
        // final contact state; the bike must spend most of its time on tires.
        expect(supported / frames).toBeGreaterThan(0.85)
        expect(loadMismatch).toBe(false)
        expect(highest).toBeLessThan(1.8)
        expect(Math.abs(ride.pose().x - originAt(d))).toBeLessThan(256)
        expect(Math.abs(ride.pose().z + originAt(s))).toBeLessThan(256)
      }
    }
  })

  test('uses both true axle heights on signed tiles and resets in place', () => {
    const ride = rig(1)
    const { state: m } = ride
    Object.assign(m, { s: -98.23, d: -96.6, heading: 1.481, km: 2.31, clock: 133, v: 13 })
    const terrain = ride.freeTerrain!
    const [f, r] = geometry[ride.c.bike]
    const sin = Math.sin(m.heading), cos = Math.cos(m.heading)
    const front = terrain.height(m.d + f * sin, -m.s - f * cos)
    const rear = terrain.height(m.d - r * sin, -m.s + r * cos)
    const pose = ride.pose()
    expect(pose.y).toBeCloseTo((front * r + rear * f) / (f + r), 10)
    expect(pose.grade).toBeCloseTo((front - rear) / (f + r), 10)
    expect([pose.x, pose.z]).toEqual([m.d, -m.s])
    ride.recover()
    expect([m.s, m.d, m.heading, m.km, m.clock, m.v]).toEqual([-98.23, -96.6, 1.481, 2.31, 133, 0])
  })

  test('released steering has no trail attraction; pitched terrain changes speed', () => {
    const make = (heading: number) => {
      const r = rig(0)
      const source: FreeTerrain = {
        height: (x) => x * 0.16,
        loose: () => 0.36,
        trailX: () => 0,
        trailHeading: () => 0,
      }
      r.freeTerrain = source
      Object.assign(r.state, { d: 50, s: -55, heading, v: 21, gear: 3, rpm: 3500 })
      for (let i = 0; i < 72; i++) r.tick(idleInput, 0, 0)
      return r
    }
    const uphill = make(Math.PI / 2), downhill = make(-Math.PI / 2)
    expect(downhill.state.v).toBeGreaterThan(uphill.state.v + 1)
    expect(uphill.state.d).toBeGreaterThan(50)
    expect(downhill.state.d).toBeLessThan(50)
    expect(uphill.state.heading).toBeCloseTo(Math.PI / 2, 2)
  })

  test('presentation interpolates signed coordinates using the same ground profile', () => {
    const ride = rig(3)
    const p = new Presentation(ride)
    Object.assign(ride.state, { s: -255.8, d: 255.8, heading: Math.PI - 0.01, clock: 6 })
    p.beforeStep()
    Object.assign(ride.state, { s: -256.2, d: 256.2, heading: -Math.PI + 0.01, clock: 6 + step })
    const sample = p.sample(step / 2)
    expect(sample).not.toBe(ride)
    expect([sample.state.s, sample.state.d]).toEqual([-256, 256])
    expect(sample.pose().x).toBe(256)
    expect(sample.pose().z).toBe(256)
    expect(sample.road).toBe(ride.road)
    expect(sample.freeTerrain).toBe(ride.freeTerrain)
    expect(Math.abs(sample.state.heading)).toBeCloseTo(Math.PI)
  })
})

describe('free ride links and old saves', () => {
  afterEach(() => vi.unstubAllGlobals())
  test('explicit legacy road URLs cannot inherit a bookmarked off-road session', () => {
    const config = { ...structuredClone(defaults), biome: JOURNEY, offroad: 4, trail: false }
    vi.stubGlobal('location', { href: 'https://example.test/game/?biome=11&seed=31' })
    share(config, true)
    expect([config.biome, config.offroad, config.seed]).toEqual([11, 0, 31])
  })

  test('free route links retain region, seed and optional trail without stale flags on road links', () => {
    vi.stubGlobal('location', { href: 'https://example.test/game/?ride=fjord' })
    const config = { ...structuredClone(defaults), offroad: 3, trail: false, seed: 900113 }
    const href = share(config)
    expect(new URL(href).searchParams.has('ride')).toBe(false)
    vi.stubGlobal('location', { href })
    const fresh = { ...structuredClone(defaults) }
    share(fresh, true)
    expect([fresh.seed, fresh.offroad, fresh.trail]).toEqual([900113, 3, false])
    const onRoad = new URL(share({ ...fresh, offroad: 0 }))
    expect(onRoad.searchParams.has('offroad')).toBe(false)
    expect(onRoad.searchParams.has('trail')).toBe(false)
  })

  test('legacy snapshot remains on road and a new free snapshot restores exact signed origin', async () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    })
    const ride = rig()
    const { offroad, trail, ...old } = ride.c
    store.set('aether-1', JSON.stringify(old))
    store.set('ride', JSON.stringify({ version: 1, at: 3, c: old, m: { ...ride.state, s: 993 } }))
    expect((await latest())?.c.offroad).toBe(0)
    expect((await latest())?.m.s).toBe(993)
    expect(preferences().trail).toBe(true)
    Object.assign(ride.state, { s: -281039.1, d: 72031.12, heading: -0.45, km: 7.06 })
    save({ ...ride.c, offroad: 4, trail: false }, ride.state)
    const current = await latest()
    expect(current?.m).toEqual(ride.state)
    expect([current?.c.offroad, current?.c.trail]).toEqual([4, false])
  })
})
