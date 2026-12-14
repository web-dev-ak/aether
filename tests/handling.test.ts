import { expect, it } from 'vitest'
import { bikes, defaults, tunnelCover, tunnelShade } from '../src/config'
import { RideControls } from '../src/controls'
import { geometry, idleInput, Ride, step } from '../src/physics'
import { Road } from '../src/road'

function rideAt(v: number, bike = 0, d = 0) {
  const ride = new Ride(new Road({ ...defaults, bike, hills: 0, bends: 0 }))
  Object.assign(ride.state, { v, d, gear: v >= 16 ? 2 : 1 })
  return ride
}
function hold(ride: Ride, ticks: number, input: Partial<typeof idleInput>) {
  const controls = { ...idleInput, ...input }
  for (let i = 0; i < ticks; i++) ride.tick(controls, 0, 0)
}

it.each([-1, 1])('builds roll progressively without steering back after release (%i)', (turn) => {
  const ride = rideAt(22)
  const m = ride.state
  hold(ride, 24, { turn, gas: 0.16 })
  expect(turn * m.lean).toBeGreaterThan(0.08)
  expect(turn * m.lean).toBeLessThan(0.23)
  hold(ride, 48, { turn, gas: 0.16 })
  expect(turn * m.lean).toBeGreaterThan(0.45)
  for (let i = 0; i < 180; i++) {
    hold(ride, 1, {})
    expect(turn * m.lean).toBeGreaterThan(-0.02)
  }
  expect(Math.abs(m.lean)).toBeLessThan(0.02)
  expect(turn * m.d).toBeGreaterThan(ride.c.width / 2)
})

it.each(bikes.map((b, i) => ({ bike: i, name: b.name })))(
  'holds a burnout and launches on $name',
  ({ bike }) => {
    const ride = rideAt(0, bike)
    const m = ride.state
    hold(ride, 60, { brake: 1 })
    hold(ride, 240, { brake: 1, gas: 1 })
    expect(m.v).toBe(0)
    expect(m.km).toBe(0)
    expect(m.wheelF).toBe(0)
    expect(m.wheelR).toBeGreaterThan(8)
    expect(m.gear).toBe(1)
    expect(m.rpm).toBeLessThan(ride.bike.red)
    hold(ride, 240, { gas: 1 })
    expect(m.v).toBeGreaterThan(5)
    expect(m.burnout).toBeLessThan(0.01)
    expect(Math.abs(m.slipR)).toBeLessThan(0.25)
  },
)

it('exits a stationary burnout without launching when throttle is released', () => {
  const ride = rideAt(0)
  hold(ride, 180, { gas: 1, brake: 1 })
  hold(ride, 180, { brake: 1 })
  expect(ride.state.wheelR).toBe(0)
  expect(ride.state.km).toBe(0)
})

it.each([-1, 1])('allows a controlled rear slide then recovers grip (%i)', (turn) => {
  for (const bike of [0, 2]) {
    for (const gas of [0, 1]) {
      const ride = rideAt(20, bike),
        m = ride.state
      hold(ride, 120, { turn, gas, rear: 1 })
      const angle = turn * Math.atan2(m.side, m.v)
      expect(angle).toBeLessThan(-0.055)
      expect(angle).toBeGreaterThan(-0.28)
      expect(turn * m.heading).toBeGreaterThan(0.08)
      hold(ride, 240, {})
      expect(Math.abs(m.side)).toBeLessThan(0.55)
      expect(Math.abs(m.drift)).toBeLessThan(0.001)
    }
  }
})
it('keeps rear braking straight and a moving service stop out of burnout', () => {
  const ride = rideAt(20)
  hold(ride, 48, { rear: 1 })
  expect(ride.state.drift).toBe(0)
  expect(ride.state.v).toBeLessThan(20)
  hold(ride, 24, { gas: 1, brake: 1 })
  expect(ride.state.burnout).toBe(0)
})

it('shares rear brake across touch and right bumper without a stuck press', () => {
  const keys = new RideControls()
  keys.set(1, 'pointer-1', 4, true)
  keys.gamepad(2, 0.7, 1, 0, 32)
  keys.set(3, 'pointer-1', 4, false)
  keys.gamepad(4, 0, 0, 0, 0)
  const at = (t: number) => keys.at(t, () => {}).rear
  expect([1, 2, 3, 4].map(at)).toEqual([1, 1, 1, 0])
})

it.each([-20, -13, 9])(
  'limits Atlas chassis vibration on rough ground at lateral offset %i',
  (d) => {
    const ride = rideAt(16, 2, d),
      m = ride.state
    m.s = 233
    const [f, r] = geometry[ride.c.bike]
    // Estimate sprung height and pitch exactly as the visual rig does.
    let y = 0,
      pitch = 0,
      vy = 0,
      rate = 0,
      vertical = 0,
      rotation = 0,
      samples = 0
    for (let i = 0; i < 480; i++) {
      hold(ride, 1, { gas: 0.19 })
      const w = ride.pose()
      const nextY = w.y - (r * m.fork + f * m.shock) / (r + f)
      const nextPitch = Math.atan(w.grade) + (m.shock - m.fork) / (r + f)
      const nextV = (nextY - y) / step,
        nextRate = (nextPitch - pitch) / step
      if (i > 30) {
        vertical += ((nextV - vy) / step) ** 2
        rotation += ((nextRate - rate) / step) ** 2
        samples++
      }
      y = nextY
      pitch = nextPitch
      vy = nextV
      rate = nextRate
    }
    expect(Math.sqrt(vertical / samples)).toBeLessThan(10)
    expect(Math.sqrt(rotation / samples)).toBeLessThan(13)
  },
)

it('blends both portals in either direction and keeps the exterior slopes sunlit', () => {
  for (const origin of [1936, 1936 - 2240, 1936 + 2240]) {
    for (const sign of [-1, 1]) {
      let prev = 0
      for (let i = 0; i <= 42; i++) {
        const s = origin + sign * (84 - i)
        const shade = tunnelShade(s, 2, 8)
        expect(shade).toBeGreaterThanOrEqual(prev)
        expect(shade - prev).toBeLessThan(0.036)
        if (i >= 12) expect(tunnelCover(s, 2, 8)).toBe(1)
        expect(tunnelShade(s, 12, 8)).toBe(0)
        prev = shade
      }
      expect(prev).toBe(1)
    }
  }
})
