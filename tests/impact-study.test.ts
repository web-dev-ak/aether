import { expect, test } from 'vitest'
import { defaults } from '../src/config'
import { contactSolver, Obstacles } from '../src/contact'
import { groundPoint } from '../src/ground'
import { Ride, geometry, idleInput, step } from '../src/physics'
import { Road } from '../src/road'
import { createFreeTerrain } from '../src/offroad-terrain'

const log = (...args: unknown[]) => {
  if (process.env.STUDY)
    console.log(JSON.stringify(args, (_, x) => (typeof x === 'number' ? +x.toFixed(5) : x)))
}

test('matched normal and grazing impacts remain passive on either side', async () => {
  const wall = await contactSolver()
  for (const kind of ['tree', 'wall'])
    for (const speed of [4, 32])
      for (const degrees of [90, 30, 5, 0.1])
        for (const sign of [-1, 1]) {
          const r = new Ride(new Road({ ...defaults, bends: 0, hills: 0 }))
          const m = r.state
          const angle = (degrees * Math.PI) / 180
          const n = Math.sin(angle),
            t = Math.cos(angle)
          const heading = kind === 'wall' ? sign * angle : 0
          Object.assign(m, { v: speed, wheelF: speed, wheelR: speed, heading })
          const hit = () => {
            if (kind === 'wall') {
              const boundary = r.c.width / 2 + 1.2
              m.s = 1936
              m.d = sign * (boundary - 0.34)
              return () => wall(r, sign * (boundary - 0.37))
            }
            m.s = 48
            m.d = 25
            const q = groundPoint(r.road.at(m.s), m.d)
            const obstacle = new Obstacles({
              index: 0,
              props: {
                trees: [[q.x + sign * t * 0.33, 0, q.z - n * 0.33, 0, 1]],
              },
            })
            return () => obstacle.resolve(r)
          }
          const resolve = hit()
          resolve()
          const mass = r.bike.mass + 77
          const [a, b] = geometry[r.c.bike]
          const inertia = mass * (a + b) ** 2 * 0.253
          const Jn = mass * speed * n
          const Jt = mass * (speed * t - (m.v * t - sign * m.side * n))
          const loss = (mass * (speed ** 2 - m.v ** 2 - m.side ** 2) - inertia * m.yawRate ** 2) / 2
          if (sign === 1)
            log(kind, speed, degrees, Math.hypot(m.v, m.side), Jn, Jt, m.yawRate, loss)
          expect.soft(r.collisions).toBe(1)
          expect.soft(m.heading).toBeCloseTo(heading, 9)
          expect.soft(m.lift).toBe(0)
          expect.soft(m.v * n + m.side * sign * t).toBeCloseTo(0, 8)
          expect.soft(loss).toBeGreaterThanOrEqual(0)
          resolve()
          expect.soft(r.collisions).toBe(1)
          const radius = kind === 'wall' ? 0.25 : 0.32
          expect.soft(Jt).toBeLessThanOrEqual(Jn * (kind === 'wall' ? 0.16 : 0.3) + 1e-6)
          expect.soft(sign * m.yawRate).toBeCloseTo(Math.min(1.45, (Jt * radius) / inertia), 7)
          if (degrees === 90) expect.soft(m.v).toBe(0)
          else expect.soft(sign * m.yawRate).toBeGreaterThan(0)
        }
})

test('generated crest and controlled runout trajectories at 120 Hz', () => {
  for (const iceland of [false, true])
    for (const speed of iceland ? [10, 24] : [9, 16, 20, 24, 32]) {
      const r = new Ride(new Road({ ...defaults, assist: false, handling: 1 }))
      const height = (s: number) => (s < 2 ? 0 : s < 9 ? 0.22 * (s - 2) : 1.54)
      r.freeTerrain = iceland
        ? createFreeTerrain({ seed: 8347291, region: 1 })
        : {
            height: (_x, z) => height(-z),
            loose: () => 0.75,
            trailX: () => 0,
            trailHeading: () => 0,
          }
      const m = r.state
      Object.assign(m, { s: iceland ? 418 : 0, d: iceland ? 75 : 0, gear: 4, v: speed })
      let max = 0,
        frames = 0,
        y = 0,
        dy = 0,
        launch = 0,
        pitch = 0,
        landed = false
      let fork = 0,
        shock = 0,
        first = ''
      for (let i = 0; i < 240; i++) {
        r.tick({ ...idleInput, gas: 0.25 }, 0, 0)
        const pose = r.pose()
        if (m.lift > 0 && !landed) {
          if (!frames) launch = m.s
          if (frames >= 2) expect.soft(pose.y - y - dy).toBeCloseTo(-9.81 * step ** 2, 8)
          frames++
          dy = pose.y - y
          y = pose.y
          pitch = Math.atan(pose.grade)
          max = Math.max(max, m.lift)
          expect.soft(m.loadF + m.loadR).toBe(0)
        } else if (frames && !landed) {
          landed = true
          first = m.loadF === 0 ? 'rear' : m.loadR === 0 ? 'front' : 'both'
          const incoming = dy / step - 1.5 * 9.81 * step
          const mass = r.bike.mass + 77
          const normal = (m.frontRise - incoming) / Math.hypot(1, pose.grade - m.airGrade)
          const normalEnergy = 0.5 * mass * normal ** 2
          const seeded = mass * 0.25 * (m.forkRate ** 2 + m.shockRate ** 2)
          expect.soft(seeded).toBeLessThan(normalEnergy)
          expect.soft(m.loadF === 0 ? m.forkRate : m.shockRate).toBe(0)
          expect.soft(Math.hypot(m.forkRate, m.shockRate)).toBeCloseTo(normal * 0.55, 6)
          log('energy', speed, normalEnergy, seeded)
          log('touch', speed, m.s, pitch, m.forkRate, m.shockRate, first, m.v, dy / step)
        }
        if (landed) {
          fork = Math.max(fork, m.fork)
          shock = Math.max(shock, m.shock)
        }
      }
      log(iceland ? 'Iceland' : 'ramp', speed, launch, frames, max, fork, shock)
      if (speed <= 10) expect.soft(frames).toBe(0)
      if (speed >= 16) {
        expect.soft(landed).toBe(true)
        expect.soft(m.loadF * m.loadR).toBeGreaterThan(0)
        expect.soft(m.airGrade).toBe(0)
        expect.soft(first).toBe(speed === 16 ? 'rear' : 'front')
        expect.soft(fork).toBeLessThanOrEqual(0.078)
        expect.soft(shock).toBeLessThanOrEqual(0.068)
        if (!iceland) {
          expect
            .soft(max)
            .toBeGreaterThan(({ 16: 0.3, 20: 0.6, 24: 1, 32: 2 } as Record<number, number>)[speed])
          expect
            .soft(first === 'front' ? fork : shock)
            .toBeGreaterThan(first === 'front' ? shock : fork)
        }
      }
    }
})
test('a fast disk crossing uses the entry normal even across a cell boundary', () => {
  for (const [speed, lateral] of [
    [32, 0.35],
    [90, 0],
  ]) {
    const r = new Ride(new Road({ ...defaults, bends: 0, hills: 0 }))
    const m = r.state
    const radius = 0.32 + 0.015 + 0.025
    const expected = Math.sqrt(radius ** 2 - lateral ** 2)
    const tree = new Obstacles({ index: 0, props: { trees: [[25 + lateral, 0, -48, 0, 1]] } })
    for (const fraction of [0.25, 0.5, 0.9]) {
      const before = { s: 48 - expected - fraction * speed * step, d: 25 }
      Object.assign(m, {
        ...before,
        s: before.s + speed * step,
        v: speed,
        side: 0,
        yawRate: 0,
        heading: 0,
      })
      const hits = r.collisions
      tree.resolve(r, before)
      log('sweep', speed, fraction, r.collisions - hits, m.s, m.v)
      expect.soft(r.collisions - hits).toBe(1)
      expect
        .soft(m.s)
        .toBeCloseTo(48 - expected + (1 - fraction) * speed * step * (lateral / radius) ** 2, 8)
      expect.soft(m.heading).toBe(0)
      if (!lateral) expect.soft(m.v).toBe(0)
    }
  }
})

test('airborne controls exchange pitch with wheel spin without changing the free trajectory', () => {
  function sample(gas: number, rear: number) {
    const r = new Ride(new Road({ ...defaults, assist: false, handling: 1 }))
    r.freeTerrain = {
      height: (_x, z) => Math.min(1.54, Math.max(0, (-z - 2) * 0.22)),
      loose: () => 0.75,
      trailX: () => 0,
      trailHeading: () => 0,
    }
    Object.assign(r.state, { v: 24, gear: 4, d: 0 })
    for (let i = 0; i < 120 && r.state.lift < 0.3; i++) r.tick({ ...idleInput, gas: 0.25 }, 0, 0)
    for (let i = 0; i < 32; i++) r.tick({ ...idleInput, gas, rear }, 0, 0)
    expect.soft(r.state.lift).toBeGreaterThan(0.5)
    const { y, grade } = r.pose()
    return { y, s: r.state.s, pitch: Math.atan(grade) }
  }
  const drive = sample(1, 0),
    coast = sample(0, 0),
    brake = sample(0, 1)
  log('pitch', drive, coast, brake)
  expect.soft(drive.pitch).toBeGreaterThan(coast.pitch)
  expect.soft(brake.pitch).toBeLessThan(coast.pitch)
  for (const point of [drive, brake]) {
    expect.soft(point.y).toBeCloseTo(coast.y, 10)
    expect.soft(point.s).toBeCloseTo(coast.s, 10)
  }
})

test.each([4, 32])(
  'a vertical step and routine ripples never supply a launch at %i m/s',
  (speed) => {
    for (const height of [(s: number) => (s < 9 ? 0 : 2), (s: number) => 0.02 * Math.sin(3 * s)]) {
      const r = new Ride(new Road({ ...defaults, assist: false }))
      r.freeTerrain = {
        height: (_x, z) => height(-z),
        loose: () => 0.75,
        trailX: () => 0,
        trailHeading: () => 0,
      }
      Object.assign(r.state, { v: speed, gear: 4 })
      for (let i = 0; i < 360; i++) {
        r.tick({ ...idleInput, gas: 0.35 }, 0, 0)
        expect.soft(r.state.lift).toBe(0)
      }
      expect.soft(r.state.s).toBeGreaterThan(9)
    }
  },
)
