import atlasCockpit from '../src/atlas-cockpit.json'
import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Rider } from '../src/rider'
import { Ride, blank } from '../src/physics'
import { RiderCloth } from '../src/rider-cloth'
import { Road } from '../src/road'
import { bikes, defaults } from '../src/config'

async function loadRider() {
  const bytes = readFileSync('public/assets/rider.glb')
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
  return new Rider(gltf.scene)
}

const pivot = new T.Vector3(0, 0.907, -0.431)
const axis = new T.Vector3(0, Math.cos(0.44), Math.sin(0.44))
const vertical = new T.Vector3(0, 1, 0)
const pt = new T.Vector3(),
  near = new T.Vector3()

// Reconstruct the tube axes from the Sculta drawings. Use the rendered finger skin
// and the real steering and lever pivots, independently of the animation solver.
function leverClearance(
  glove: T.SkinnedMesh,
  ids: number[],
  s: number,
  height: number,
  extraWidth: number,
  swept: boolean,
  angle: number,
  steering: T.Quaternion,
) {
  const hinge = new T.Vector3(s * (0.176 + extraWidth), height, -0.41)
  const path = swept
    ? [
        [213, 451, 5],
        [235, 453, 8],
        [263, 444, 16],
        [323, 408, 32],
        [349, 400, 36],
      ]
    : [
        [176, 410, 0],
        [239, 455, 0],
        [349, 391, 36],
      ]
  const line = path.map(([x, z, y]) =>
    new T.Vector3(s * (x * 0.001 + extraWidth), height - y * 0.001, -z * 0.001)
      .sub(hinge)
      .applyAxisAngle(vertical, angle)
      .add(hinge)
      .sub(pivot)
      .applyQuaternion(steering)
      .add(pivot),
  )
  const segments = line.slice(1).map((p, i) => new T.Line3(line[i], p))
  let min = Infinity
  for (const id of ids) {
    glove.getVertexPosition(id, pt)
    for (const segment of segments)
      min = Math.min(min, segment.closestPointToPoint(pt, true, near).distanceToSquared(pt))
  }
  return 1000 * Math.sqrt(min) - (swept ? 7 : 6)
}

// Keep the static corner cases, then move through the intermediate poses
// for four seconds at 60 Hz. The clutch and brake move independently.
function* controlSweep() {
  for (const bar of [-0.47, -0.25, 0, 0.25, 0.47])
    for (const v of [0, 1.5, 4])
      for (let i = -4; i <= 4; i++) {
        const brake = Math.max(0, i / 4)
        yield { bar, v, brake, gas: Math.max(0, -i / 4), clutch: brake }
      }
  for (let i = 0; i <= 240; i++) {
    const t = (i * Math.PI) / 120
    const load = Math.sin(2 * t)
    yield {
      bar: -0.47 * Math.cos(t),
      v: 2 + Math.sin(t),
      brake: Math.max(0, load),
      gas: Math.max(0, -load),
      clutch: 0.5 + 0.5 * Math.cos(3 * t),
    }
  }
}

it('keeps both gloved hands on the controls through full lock', async () => {
  const rider = await loadRider(),
    ride = new Ride(new Road({ ...defaults }))
  const glove = rider.parts.find((m) => (m.material as T.Material).name === 'GloveHide')!
  const cuff = rider.parts.find((m) => (m.material as T.Material).name === 'SleeveCuff')!
  const fingers = ['IndexL', 'MiddleL', 'IndexR', 'MiddleR'].map((name) => {
    const ids = []
    const joints = glove.geometry.getAttribute('skinIndex')
    for (let i = 0; i < joints.count; i++)
      if (glove.skeleton.bones[joints.getX(i)].name.startsWith(name)) ids.push(i)
    expect(ids.length).toBeGreaterThan(100)
    return ids
  })
  let worst = 0
  let innerCuff = Infinity
  for (const [bike, b] of bikes.entries()) {
    ride.c.bike = bike
    let grip = 0,
      min = Infinity,
      max = -Infinity
    for (const { bar, v, brake, gas, clutch } of controlSweep()) {
      Object.assign(ride.state, {
        bar,
        v,
        acc: -8 * brake,
        frontBrake: brake,
        gas,
        lean: v > 0 ? bar * 0.46 : 0,
      })
      ride.shiftDelay = clutch * 0.09
      const steering = new T.Quaternion().setFromAxisAngle(axis, -bar)
      rider.update(ride, steering, bar, false)
      grip = Math.max(grip, rider.gripError)
      rider.model.updateMatrixWorld(true)
      glove.skeleton.update()
      for (const s of [-1, 1]) {
        const center = new T.Vector3(s * (0.269 + (b.id === 'atlas' ? atlasCockpit.controlOffsetMm / 1000 : 0)), b.bar - 0.013, -0.356)
          .sub(pivot)
          .applyQuaternion(steering)
          .add(pivot)
        const palm = rider.joints[s < 0 ? 'PalmL' : 'PalmR'].bone.getWorldPosition(pt)
        grip = Math.max(grip, center.distanceTo(palm))
      }
      if (b.id === 'vortex' && Math.abs(bar) === 0.47) {
        cuff.skeleton.update()
        for (let i = 0; i < cuff.geometry.attributes.position.count; i++) {
          cuff.getVertexPosition(i, pt)
          if (pt.x * bar > 0) innerCuff = Math.min(innerCuff, Math.abs(pt.x))
        }
      }
      for (const [i, ids] of fingers.entries()) {
        const gap = leverClearance(
          glove,
          ids,
          i < 2 ? -1 : 1,
          b.bar,
          b.id === 'atlas' ? atlasCockpit.controlOffsetMm / 1000 : 0,
          [0, 2, 3].includes(bike),
          i < 2 ? clutch * 0.26 : -brake * 0.257,
          steering,
        )
        min = Math.min(min, gap)
        max = Math.max(max, gap)
      }
    }
    worst = Math.max(worst, grip)
    if (process.env.RIDER_FIT_REPORT)
      console.log(JSON.stringify({ bike: b.id, gripMm: 1000 * grip, min, max }))
    expect(min, b.id + ' penetration (mm)').toBeGreaterThan(-0.8)
    expect(max, b.id + ' separation (mm)').toBeLessThan(0.8)
  }
  expect(worst).toBeLessThan(0.002)
  if (process.env.RIDER_FIT_REPORT) console.log(JSON.stringify({ innerCuffMm: 1000 * innerCuff }))
  // Widest tank section in tools/motorcycle.mjs is 204 mm from the centerline.
  expect(innerCuff).toBeGreaterThan(0.204)
}, 20000)

it('plants the Atlas boot at both locks and returns smoothly to the pegs', async () => {
  const rider = await loadRider(),
    ride = new Ride(new Road({ ...defaults, bike: bikes.findIndex((bike) => bike.id === 'atlas') }))
  const sole = rider.parts.find((part) => (part.material as T.Material).name === 'Sole')!
  const steering = new T.Quaternion()
  const ids = ['KneeL', 'KneeR', 'AnkleL', 'AnkleR']
  const last = ids.map(() => new T.Vector3())
  const foot = new T.Vector3()
  let step = 0,
    grip = 0,
    peg = 0
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 240; i++) {
      const phase = (2 * Math.PI * i) / 240
      const bar = side * 0.47 * Math.cos(phase)
      const v = 2 * (1 - Math.cos(phase))
      const brake = 0.5 * (1 + Math.cos(phase + side * 0.4))
      Object.assign(ride.state, {
        bar,
        v,
        clock: i / 60,
        lean: bar * 0.46 * (v / 4),
        acc: -8 * brake,
        frontBrake: brake,
        rearBrake: 0.5 * brake,
        gas: 1 - brake,
      })
      ride.shiftDelay = 0.16 * brake
      steering.setFromAxisAngle(axis, -bar)
      rider.update(ride, steering, bar, false)
      grip = Math.max(grip, rider.gripError)
      peg = Math.max(peg, rider.pegError)
      for (const [j, name] of ids.entries()) {
        const current = rider.joints[name].position
        if (i > 0) step = Math.max(step, current.distanceTo(last[j]))
        last[j].copy(current)
      }
      if (i === 0 || i === 240) {
        // Read the deformed sole in chassis coordinates, including the GLB node transform.
        rider.model.updateMatrixWorld(true)
        sole.skeleton.update()
        let ground = Infinity
        for (let j = 0; j < sole.geometry.attributes.position.count; j++) {
          sole.getVertexPosition(j, foot).applyMatrix4(sole.matrixWorld)
          if (foot.x < 0) ground = Math.min(ground, foot.y)
        }
        expect(Math.abs(ground), 'planted left boot height').toBeLessThan(0.008)
      }
      if (i === 120) {
        expect(rider.joints.AnkleL.position.distanceTo(new T.Vector3(-0.236, 0.424, 0.295)))
          .toBeLessThan(0.002)
        expect(rider.joints.AnkleR.position.distanceTo(new T.Vector3(0.236, 0.436, 0.295)))
          .toBeLessThan(0.002)
      }
    }
  }
  expect(grip).toBeLessThan(0.002)
  expect(peg).toBeLessThan(0.002)
  expect(step, 'maximum knee or ankle movement in one 60 Hz step').toBeLessThan(0.030)
})


it('moves the loose hood rim while leaving the sewn collar pinned', async () => {
  const rider = await loadRider(),
    ride = new Ride(new Road({ ...defaults, bike: 2 }))
  const steering = new T.Quaternion()
  const fabric = rider.parts.filter((p) => p.morphTargetInfluences?.length === 4)
  const name = (m: T.SkinnedMesh) => (m.material as T.Material).name
  expect(fabric.map(name).sort()).toEqual(['Bicep', 'Hem', 'Hood', 'Jacket', 'SleeveCuff', 'Yoke'])
  for (const mesh of fabric) {
    const geometry = mesh.geometry
    for (const key of ['position', 'normal'] as const) {
      const targets = geometry.morphAttributes[key]!
      expect(targets).toHaveLength(4)
      for (const attr of targets) {
        expect(attr.count).toBe(geometry.attributes.position.count)
        expect(attr.array.every(Number.isFinite)).toBe(true)
      }
    }
  }
  const hood = fabric.find((p) => name(p) === 'Hood')!
  const weights = hood.morphTargetInfluences!
  for (let i = 0; i <= 120; i++) {
    Object.assign(ride.state, { clock: i / 60, v: i / 3, acc: 3 })
    rider.update(ride, steering, 0, false)
  }
  expect(hood.visible).toBe(true)
  expect(weights[0]).toBeGreaterThan(0.7)
  const pos = hood.geometry.morphAttributes.position!
  const uv = hood.geometry.attributes.uv
  let rim = 0,
    pinned = 0
  for (let i = 0; i < uv.count; i++) {
    const row = uv.getY(i)
    if (row < 0.001) {
      pinned++
      for (const target of pos)
        expect(pt.fromBufferAttribute(target, i).length()).toBeLessThan(0.0001)
    }
    if (row > 0.095) rim = Math.max(rim, pt.fromBufferAttribute(pos[0], i).length())
  }
  expect(pinned).toBeGreaterThan(20)
  expect(rim).toBeGreaterThan(0.008)
  const frozen = [...weights]
  rider.update(ride, steering, 0, true)
  expect(weights).toEqual(frozen)
  expect(hood.visible).toBe(false)
  expect(fabric.find((p) => name(p) === 'SleeveCuff')!.visible).toBe(true)
  ride.c.reducedMotion = true
  rider.update(ride, steering, 0, false)
  expect(weights[0]).toBe(frozen[0])
  expect(weights.slice(1).every((w) => w === 0)).toBe(true)
  ride.c.reducedMotion = false
  ride.c.bike = 0
  rider.update(ride, steering, 0, false)
  expect(hood.visible).toBe(false)
})

it('settles consistently at different frame rates and clears motion on rewind', () => {
  function sample(hz: number) {
    const cloth = new RiderCloth(),
      m = blank(),
      weights: number[] = []
    cloth.update(m, 2, false)
    m.v = 27
    m.acc = -6
    for (let i = 1; i <= hz; i++) {
      m.clock = i / hz
      cloth.update(m, 2, false)
    }
    cloth.apply(weights, false)
    const moving = [...weights]
    m.acc = m.v = 0
    for (let i = 1; i <= hz * 2; i++) {
      m.clock = 1 + i / hz
      cloth.update(m, 2, false)
    }
    cloth.apply(weights, false)
    for (const w of weights) expect(Math.abs(w)).toBeLessThan(1e-6)
    cloth.update({ ...m, clock: 4, v: 40 }, 2, false)
    cloth.update(blank(), 2, false)
    cloth.apply(weights, false)
    expect(weights.every((w) => w === 0)).toBe(true)
    return moving
  }
  const baseline = sample(60)
  for (const hz of [30, 144]) {
    const current = sample(hz)
    expect(current[0]).toBeCloseTo(baseline[0], 8)
    expect(current[3]).toBeCloseTo(baseline[3], 8)
    expect(Math.hypot(current[1], current[2])).toBeCloseTo(Math.hypot(baseline[1], baseline[2]), 8)
  }
})
