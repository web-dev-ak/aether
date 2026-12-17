import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { bikes, defaults } from '../src/config'
import { Ride } from '../src/physics'
import { Rider } from '../src/rider'
import { Road } from '../src/road'

const armAxis = new T.Vector3(0, Math.cos(0.44), Math.sin(0.44))
const steering = (bar: number) => new T.Quaternion().setFromAxisAngle(armAxis, -bar)
const degrees = (a: number) => T.MathUtils.radToDeg(a)
const sides = ['L', 'R'] as const
const load = async (asset: string) => {
  const bytes = readFileSync('public/assets/' + asset + '.glb')
  return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    Uint8Array.from(bytes).buffer, '',
  )).scene
}

// Read the authored transform chain from the packed bytes; no material image
// decoding or synthetic reconstruction of steering/grip positions is needed.
function packedAtlasAnchor(name: string) {
  const bytes = readFileSync('public/assets/atlas.glb')
  expect(bytes.readUInt32LE(16)).toBe(0x4e4f534a)
  const { nodes } = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()) as {
    nodes: { name?: string; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[]; matrix?: number[] }[]
  }
  let index = nodes.findIndex(node => node.name === name)
  expect(index, 'packed Atlas ' + name).toBeGreaterThanOrEqual(0)
  const transform = new T.Matrix4()
  while (index >= 0) {
    const n = nodes[index]
    const local = n.matrix ? new T.Matrix4().fromArray(n.matrix) : new T.Matrix4().compose(
      new T.Vector3().fromArray(n.translation ?? [0, 0, 0]),
      new T.Quaternion().fromArray(n.rotation ?? [0, 0, 0, 1]),
      new T.Vector3().fromArray(n.scale ?? [1, 1, 1]),
    )
    transform.premultiply(local)
    index = nodes.findIndex(node => node.children?.includes(index))
  }
  return new T.Vector3().setFromMatrixPosition(transform)
}

function bends(rider: Rider, side: typeof sides[number]) {
  const elbow = rider.joints['Elbow' + side]
  const wrist = rider.joints['Wrist' + side]
  const palm = rider.joints['Palm' + side]
  const lowerArm = wrist.position.clone().sub(elbow.position)
  const wristLink = palm.position.clone().sub(wrist.position)
  const dorsal = palm.rest.clone().applyQuaternion(palm.attitude)
  return [
    degrees(lowerArm.angleTo(wristLink)),
    degrees(wristLink.angleTo(dorsal)),
  ]
}

test('splits the visible cuff bend across the wrist during ordinary riding and braking', async () => {
  const rider = new Rider(await load('rider'))
  const ride = new Ride(new Road({ ...defaults }))
  const poses = [
    { v: 19, bar: 0, lean: 0, gas: 0.22, brake: 0, cuff: 17, palm: 23 },
    { v: 16, bar: 0, lean: 0, gas: 0.08, brake: 1, cuff: 21, palm: 28 },
    { v: 12.5, bar: -0.2, lean: -0.19, gas: 0.05, brake: 0.6, cuff: 29, palm: 38 },
    { v: 12.5, bar: 0.2, lean: 0.19, gas: 0.05, brake: 0.6, cuff: 29, palm: 38 },
    { v: 0, bar: 0, lean: 0, gas: 0, brake: 0, cuff: 23, palm: 31 },
  ]
  for (const [id, bike] of bikes.entries()) {
    ride.c.bike = id
    for (const { v, bar, lean, gas, brake, cuff, palm } of poses) {
      Object.assign(ride.state, { v, bar, lean, gas, acc: -8 * brake, frontBrake: brake, clock: 0.17 })
      ride.shiftDelay = 0.09 * brake
      rider.update(ride, steering(bar), 0, true)
      expect(rider.gripError, bike.id).toBeLessThan(0.002)
      for (const side of sides) {
        const [first, second] = bends(rider, side)
        expect(first, bike.id + ' cuff angle').toBeLessThan(cuff)
        expect(second, bike.id + ' palm angle').toBeLessThan(palm)
      }
    }
  }
})

test('does not trade the Atlas inside-lock cuff fit for a better neutral pose', async () => {
  const rider = new Rider(await load('rider'))
  const ride = new Ride(new Road({ ...defaults, bike: 2 }))
  for (const [bar, side, releasedCuff] of [[-0.47, 'L', 30.378], [0.47, 'R', 12.151]] as const) {
    Object.assign(ride.state, {
      s: 12, d: 0.7, v: 1.3, heading: 0, lean: 0, bar, gas: 0, acc: -6, frontBrake: 1, clock: 2.5,
    })
    ride.shiftDelay = 0.08
    rider.update(ride, steering(bar), 0, true)
    expect(rider.gripError).toBeLessThan(0.002)
    const [cuff] = bends(rider, side)
    // Measured on the release rig with these exact state inputs and flat suspension.
    expect(cuff, side + ' inside cuff at full lock').toBeLessThan(releasedCuff + 0.15)
  }
  Object.assign(ride.state, {
    v: 8, bar: 0.37, lean: -0.13, gas: 0.09, acc: 0, frontBrake: 0, clock: 2.5,
  })
  ride.shiftDelay = 0
  rider.update(ride, steering(0.37), 0, true)
  const [cuff, palm] = bends(rider, 'R')
  expect(cuff, 'right cuff approaching the stop').toBeLessThan(14)
  expect(palm, 'right wrist-to-palm bend approaching the stop').toBeLessThan(45)
})

test('tracks the actual Atlas throttle pivot and both oblique grip shafts', async () => {
  const rider = new Rider(await load('rider'))
  const ride = new Ride(new Road({ ...defaults, bike: 2 }))
  const rightGrip = packedAtlasAnchor('throttle')
  const pivot = packedAtlasAnchor('steer')
  // The baked right pivot is 52 mm wider than the original 269 mm grip.
  expect(rightGrip.x).toBeCloseTo(0.321, 4)
  for (const bar of [-0.47, -0.22, 0, 0.22, 0.47]) {
    const q = steering(bar)
    const gasRotation = [] as T.Quaternion[]
    for (const gas of [0, 1]) {
      Object.assign(ride.state, { v: 16, bar, lean: bar * 0.35, gas, frontBrake: 0.55 })
      rider.update(ride, q, 0, true)
      for (const [i, side] of sides.entries()) {
        const mirror = i ? 1 : -1
        const center = rightGrip.clone().multiply(new T.Vector3(mirror, 1, 1))
          .sub(pivot).applyQuaternion(q).add(pivot)
        const palm = rider.joints['Palm' + side]
        expect(palm.position.distanceTo(center), side + ' palm center').toBeLessThan(0.002)
        const axis = new T.Vector3(1, -mirror * 0.119, mirror * 0.526).normalize().applyQuaternion(q)
        const x = new T.Vector3(1, 0, 0).applyQuaternion(palm.attitude)
        expect(x.angleTo(axis), side + ' grip axis').toBeLessThan(0.001)
      }
      gasRotation.push(rider.joints.PalmR.attitude.clone())
    }
    expect(gasRotation[0].angleTo(gasRotation[1]), 'right throttle twist').toBeCloseTo(0.21, 5)
  }
})

test('does not snap the wrist while sweeping steering, throttle and braking', async () => {
  const rider = new Rider(await load('rider'))
  const ride = new Ride(new Road({ ...defaults }))
  const prior = sides.map(() => ({ point: new T.Vector3(), rotation: new T.Quaternion() }))
  let worstStep = 0, worstAngle = 0
  for (const [id] of bikes.entries()) {
    ride.c.bike = id
    for (let i = 0; i <= 240; i++) {
      const time = Math.PI * 2 * i / 240
      const bar = 0.47 * Math.sin(time)
      const brake = 0.5 + 0.5 * Math.sin(time * 2.3)
      Object.assign(ride.state, {
        bar, v: 9 + 9 * Math.sin(time), lean: 0.43 * bar, gas: 1 - brake,
        acc: -8 * brake, frontBrake: brake, clock: i / 60,
      })
      ride.shiftDelay = 0.045 + 0.045 * Math.cos(time * 3)
      rider.update(ride, steering(bar), 0, true)
      expect(rider.gripError).toBeLessThan(0.002)
      for (const [j, side] of sides.entries()) {
        const wrist = rider.joints['Wrist' + side]
        if (i) {
          worstStep = Math.max(worstStep, wrist.position.distanceTo(prior[j].point))
          worstAngle = Math.max(worstAngle, wrist.attitude.angleTo(prior[j].rotation))
        }
        prior[j].point.copy(wrist.position)
        prior[j].rotation.copy(wrist.attitude)
      }
    }
  }
  expect(worstStep, 'wrist displacement per 60 Hz step').toBeLessThan(0.016)
  expect(worstAngle, 'wrist rotation per 60 Hz step').toBeLessThan(0.15)
})
