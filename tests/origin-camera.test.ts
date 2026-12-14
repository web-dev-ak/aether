import { it, expect } from 'vitest'
import * as T from 'three'
import { defaults } from '../src/config'
import { Ride } from '../src/physics'
import { Road, originAt } from '../src/road'
import { View, type Machine } from '../src/machine'

it.each([0, 2])(
  'keeps heading, lean and heave consistent across uneven frame times in view %i',
  (camera) => {
    const before = { innerWidth: globalThis.innerWidth, innerHeight: globalThis.innerHeight }
    Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080 })
    try {
      const simulate = (steps: number[]) => {
        const ride = new Ride(new Road({ ...defaults, bends: 0, hills: 0, camera }))
        const view = new View()
        view.camera.aspect = 1920 / 1080
        const bike = { root: new T.Group(), chassis: new T.Group() } as Machine
        const m = ride.state
        m.v = 20
        let t = 0,
          i = 0
        const sample = (dt: number) => {
          t += dt
          m.s = 252 + t * m.v
          // Both the conventional +/- pi seam and an origin change fall within this turn.
          const heading = 3.1 + t * 0.22
          m.heading = Math.atan2(Math.sin(heading), Math.cos(heading))
          m.lean = t * 0.36
          bike.root.position.set(0, 0, -m.s + originAt(m.s))
          bike.root.rotation.y = -m.heading
          bike.chassis.rotation.z = -m.lean
          bike.chassis.position.y = -0.06 * t
          view.update(ride, bike, dt, 'ride', false)
        }
        sample(0)
        const poses = []
        for (const end of [0.2, 0.4, 0.6, 0.8, 1]) {
          while (end - t > 1e-10) sample(Math.min(steps[i++ % steps.length], end - t))
          poses.push({
            eye: view.camera.position.clone().sub(bike.root.position),
            aim: view.target.clone().sub(bike.root.position),
            rotation: view.camera.quaternion.clone(),
          })
        }
        return poses
      }
      const control = simulate([1 / 60])
      expect(control[0].rotation.angleTo(control[4].rotation)).toBeGreaterThan(0.1)
      for (const steps of [[1 / 30], [1 / 144], [1 / 72, 1 / 48]]) {
        simulate(steps).forEach(({ eye, aim, rotation }, i) => {
          expect(eye.distanceTo(control[i].eye)).toBeLessThan(1e-6)
          expect(aim.distanceTo(control[i].aim)).toBeLessThan(1e-6)
          expect(rotation.angleTo(control[i].rotation)).toBeLessThan(1e-6)
        })
      }
    } finally {
      Object.assign(globalThis, before)
    }
  },
)

// Identical path and suspension in two coordinate systems. Only the origin differs.
// Isolate the view transform from browser pacing and the worker pipeline.
it('projects the same road and vehicle landmarks across 20 boundaries in all five views', () => {
  const before = { innerWidth: globalThis.innerWidth, innerHeight: globalThis.innerHeight }
  Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080 })
  try {
    for (const camera of [0, 1, 2, 3, 4]) {
      const ride = new Ride(new Road({ ...defaults, camera }))
      const views = [new View(), new View()]
      const bike = { root: new T.Group(), chassis: new T.Group() } as Machine
      const m = ride.state
      m.v = 32
      m.auto = true
      let max = 0,
        changes = 0,
        last = 0
      for (let i = 0; i <= 20 * 512; i++) {
        m.s = i * 0.5 + 0.25
        m.clock = i / 60
        m.lean = 0.45 * Math.sin(i * 0.012)
        m.brake = Math.max(0, Math.sin(i * 0.01))
        const pose = ride.pose(),
          p = ride.road.at(m.s)
        const origin = originAt(m.s)
        if (origin !== last) changes++
        last = origin
        bike.root.rotation.set(Math.atan(p.grade), -p.yaw, Math.atan(p.bank), 'YXZ')
        bike.chassis.rotation.z = m.lean
        bike.chassis.position.y = -0.04 * m.brake
        let first: T.Vector3 | undefined
        for (let j = 0; j < 2; j++) {
          const view = views[j]
          const offset = j === 0 ? 0 : origin
          bike.root.position.set(pose.x, pose.y + 0.001, pose.z + offset)
          view.camera.aspect = 1920 / 1080
          view.update(ride, bike, 1 / 60, 'ride', false)
          view.camera.updateMatrixWorld()
          const anchor = new T.Vector3(0, 0.9, camera === 2 || camera === 3 ? -4 : 0)
            .applyQuaternion(bike.root.quaternion)
            .add(bike.root.position)
            .project(view.camera)
          if (first)
            max = Math.max(max, Math.hypot((anchor.x - first.x) * 960, (anchor.y - first.y) * 540))
          first = anchor
        }
      }
      expect(changes).toBe(20)
      expect(max).toBeLessThan(0.5)
    }
  } finally {
    Object.assign(globalThis, before)
  }
}, 20000)

it('keeps speed zoom independent of motion reduction and preserves the physical pose', () => {
  const before = { innerWidth: globalThis.innerWidth, innerHeight: globalThis.innerHeight }
  Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080 })
  try {
    for (const camera of [0, 1, 2, 3]) {
      const ride = new Ride(new Road({ ...defaults, camera }))
      Object.assign(ride.state, { lean: 0.55, v: 70, brake: 0.6 })
      const state = { ...ride.state }
      const bike = { root: new T.Group(), chassis: new T.Group() } as Machine
      bike.chassis.rotation.z = -ride.state.lean
      const render = (motion: boolean, boost: number) => {
        ride.c.reducedMotion = motion
        ride.c.speedFov = boost
        const view = new View()
        view.update(ride, bike, 1 / 60, 'ride', false)
        const up = new T.Vector3(0, 1, 0).applyQuaternion(view.camera.quaternion)
        const right = new T.Vector3(1, 0, 0).applyQuaternion(view.camera.quaternion)
        return { fov: view.camera.fov, roll: Math.atan2(right.y, up.y) }
      }
      const normal = render(false, 10)
      const steady = render(true, 10)
      const fixed = render(true, 0)
      expect(steady.roll).toBeCloseTo(normal.roll * 0.2, 6)
      expect(steady.fov).toBe(normal.fov)
      expect(fixed.fov).toBe(ride.c.fov + (camera >= 2 ? 12 : 0))
      expect(steady.fov - fixed.fov).toBe(10)
      expect(ride.state).toEqual(state)
      expect(bike.chassis.rotation.z).toBe(-0.55)
    }
  } finally {
    Object.assign(globalThis, before)
  }
})

it('can enter chase view directly without an orbit from the menu', () => {
  const before = { innerWidth: globalThis.innerWidth, innerHeight: globalThis.innerHeight }
  Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080 })
  try {
    const ride = new Ride(new Road({ ...defaults, reducedMotion: true }))
    const bike = { root: new T.Group(), chassis: new T.Group() } as Machine
    const fromMenu = new View()
    const direct = new View()
    fromMenu.update(ride, bike, 1 / 60, 'menu', true)
    fromMenu.leaveMenu()
    for (const view of [direct, fromMenu]) view.update(ride, bike, 1 / 60, 'ride', false)
    expect(fromMenu.camera.position.distanceTo(direct.camera.position)).toBeLessThan(1e-6)
    expect(fromMenu.camera.fov).toBe(direct.camera.fov)
  } finally {
    Object.assign(globalThis, before)
  }
})
