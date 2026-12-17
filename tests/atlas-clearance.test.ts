import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Rider } from '../src/rider'
import { Ride } from '../src/physics'
import { Road } from '../src/road'
import { defaults, bikes } from '../src/config'

async function load(name: string) {
  const bytes = readFileSync('public/assets/' + name + '.glb')
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  // No browser image decoder is needed for the Atlas normal map in a geometry test.
  loader.register(() => ({ name: 'geometry-only', loadTexture: async () => new T.Texture() }))
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene
}

const point = new T.Vector3(),
  ray = new T.Ray()
const edge = new T.Line3(),
  otherEdge = new T.Line3()
// A triangle may pierce a panel without any vertex touching it. Test finite
// edges in both directions as well as coplanar, point-face and edge-edge gaps.
function gapSq(left: T.Triangle, right: T.Triangle) {
  let d = Infinity
  for (const [a, b] of [
    [left, right],
    [right, left],
  ]) {
    for (const [u, v] of [
      [a.a, a.b],
      [a.b, a.c],
      [a.c, a.a],
    ]) {
      ray.origin.copy(u)
      ray.direction.subVectors(v, u).normalize()
      if (
        ray.intersectTriangle(b.a, b.b, b.c, false, point) &&
        point.distanceToSquared(u) <= u.distanceToSquared(v)
      )
        return 0
      d = Math.min(d, b.closestPointToPoint(u, point).distanceToSquared(u))
      if (a === left) {
        edge.set(u, v)
        for (const [p, q] of [
          [b.a, b.b],
          [b.b, b.c],
          [b.c, b.a],
        ])
          d = Math.min(d, edge.distanceSqToLine3(otherEdge.set(p, q)))
      }
    }
  }
  return d
}

test('clearance detects an edge piercing a face even when no vertex touches it', () => {
  const panel = new T.Triangle(
    new T.Vector3(-1, 0, -1),
    new T.Vector3(1, 0, -1),
    new T.Vector3(0, 0, 1),
  )
  const blade = new T.Triangle(
    new T.Vector3(0, -1, 0),
    new T.Vector3(0, 1, 0),
    new T.Vector3(0, 1, 2),
  )
  expect(gapSq(panel, blade)).toBe(0)
  blade.a.y = 0.002
  expect(Math.sqrt(gapSq(panel, blade))).toBeCloseTo(0.002, 8)
})

// Build a static bounds tree once in each packed shell's rest frame. During
// steering, map the skinned rider back into that frame instead of rebuilding it.
type Face = { triangle: T.Triangle; box: T.Box3; material: string }
type Tree = { box: T.Box3; children?: Tree[]; faces?: Face[] }
function split(faces: Face[]): Tree {
  const box = new T.Box3()
  for (const f of faces) box.union(f.box)
  if (faces.length <= 12) return { box, faces }
  const size = box.getSize(new T.Vector3())
  const axis = size.x > size.y && size.x > size.z ? 'x' : size.y > size.z ? 'y' : 'z'
  faces.sort((a, b) => a.box.min[axis] + a.box.max[axis] - b.box.min[axis] - b.box.max[axis])
  const mid = faces.length >>> 1
  return { box, children: [split(faces.slice(0, mid)), split(faces.slice(mid))] }
}

function shell(bike: T.Group, name: string) {
  const group = bike.getObjectByName(name)!
  const bind = group.matrixWorld.clone()
  const faces: Face[] = []
  group.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return
    const vertices = Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) =>
      mesh.getVertexPosition(i, new T.Vector3()).applyMatrix4(mesh.matrixWorld),
    )
    const index = mesh.geometry.index!
    for (let i = 0; i < index.count; i += 3) {
      const triangle = new T.Triangle(
        vertices[index.getX(i)],
        vertices[index.getX(i + 1)],
        vertices[index.getX(i + 2)],
      )
      faces.push({
        triangle,
        box: new T.Box3().setFromPoints([triangle.a, triangle.b, triangle.c]),
        material: mesh.material.name,
      })
    }
  })
  expect(faces.length, name).toBeGreaterThan(0)
  return { name, group, bind, tree: split(faces), inverse: new T.Matrix4(), box: new T.Box3() }
}

// All distances are metres. Stop searching at 7 mm; the reported minimum
// is a lower bound there, never an estimate of a distant shoulder gap.
const limit = 0.007,
  minClearance = 0.0005
const worldBox = new T.Box3(),
  triangle = new T.Triangle(),
  bounds = new T.Box3()
function closest(node: Tree, result: { sq: number; material: string }) {
  if (result.sq === 0 || !node.box.intersectsBox(bounds)) return
  if (node.children) for (const child of node.children) closest(child, result)
  if (node.faces)
    for (const face of node.faces) {
      if (!face.box.intersectsBox(bounds)) continue
      const sq = gapSq(triangle, face.triangle)
      if (sq < result.sq) {
        result.sq = sq
        result.material = face.material
      }
    }
}

function* poses() {
  let clock = 0
  for (const bar of [-0.47, 0, 0.47])
    for (const v of [0, 1.5, 4])
      for (const load of [-1, 0, 1])
        yield {
          bar,
          v,
          load,
          clock: (clock += 0.5),
          fork: load < 0 ? 0.078 : load > 0 ? -0.043 : 0,
          forkRate: 0,
          clutch: +(load < 0),
        }
  // Two 2 s transitions, sampled at 30 Hz. First plant and retract the
  // support foot, then turn in both directions at speed with the rider tucked.
  for (const speed of [2, 27])
    for (let i = 0; i <= 60; i++) {
      const t = (i * Math.PI) / 30
      const v = speed === 2 ? 2 - 2 * Math.cos(t) : 27 + 13 * Math.sin(t)
      const load = -Math.cos(t)
      yield {
        bar: (speed === 2 ? 0.47 : 0.055) * Math.cos(t),
        v,
        lean: speed === 2 ? (0.215 * Math.cos(t) * v) / 4 : 0.66 * Math.sin(t),
        load,
        fork: load > 0 ? -0.043 * load : -0.078 * load,
        forkRate: 0.54 * Math.cos(6 * t),
        clutch: 0.5 + 0.5 * Math.cos(3 * t),
        clock: i / 30,
      }
    }
  // Four seconds, both locks and the intermediate poses. Vary cloth pressure,
  // brake, shift and suspension continuously rather than only testing endpoints.
  for (let i = 0; i <= 120; i++) {
    const t = (i * Math.PI) / 60,
      phase = Math.sin(t * 6)
    yield {
      bar: -0.47 * Math.cos(t),
      v: 2 + Math.sin(t),
      load: -Math.sin(t * 2),
      clock: i / 30,
      fork: phase * (phase > 0 ? 0.078 : 0.043),
      forkRate: 0.54 * Math.cos(6 * t),
      clutch: 0.5 + 0.5 * Math.cos(3 * t),
    }
  }
}

test('Atlas shoulder and knee surfaces clear the packed body and moving controls through both locks', async () => {
  const [bike, skin] = await Promise.all([load('atlas'), load('rider')])
  const pilot = new Rider(skin),
    ride = new Ride(new Road({ ...defaults, bike: bikes.findIndex((b) => b.id === 'atlas') }))
  bike.updateMatrixWorld(true)
  const panels = [
    'bodyShell',
    'steerShell',
    'sliderShell',
    'frontLeverShell',
    'clutchShell',
    'throttleShell',
  ].map((k) => shell(bike, k))
  const steer = bike.getObjectByName('steer')!,
    slider = bike.getObjectByName('slider')!,
    home = slider.position.clone()
  const axis = new T.Vector3(0, Math.cos(0.44), Math.sin(0.44))
  const throttleAxis = new T.Vector3(1, -0.119, 0.526).normalize()
  // ArmL / ArmR start at the shoulder. A region includes every skinned
  // triangle with at least one vertex inside its moving sphere, regardless
  // of garment name, bone weights or which side of the suit it belongs to.
  const regions = ['KneeL', 'KneeR', 'ArmL', 'ArmR'].map((name, i) => ({
    name,
    center: new T.Vector3(),
    radiusSq: (i < 2 ? 0.125 : 0.142) ** 2,
    least: Infinity,
    failures: 0,
    min: limit,
    worst: '',
    count: 0,
  }))
  const surfaces = pilot.parts.map((mesh) => {
    const name = (mesh.material as T.Material).name
    const points = Array.from(
      { length: mesh.geometry.attributes.position.count },
      () => new T.Vector3(),
    )
    return { name, mesh, points, active: new Uint8Array(points.length) }
  })
  let frame = 0,
    failed = 0
  for (const pose of poses()) {
    const { bar, v, load, clutch, clock, fork, forkRate } = pose
    const gas = Math.max(0, load),
      brake = Math.max(0, -load)
    Object.assign(ride.state, {
      bar,
      v,
      clock,
      gas,
      frontBrake: brake,
      rearBrake: brake,
      acc: 7 * gas - 8 * brake,
      lean: pose.lean ?? (v ? bar * 0.46 : 0),
      fork,
      forkRate,
    })
    ride.shiftDelay = clutch * 0.09
    steer.quaternion.setFromAxisAngle(axis, -bar)
    slider.position.copy(home).add(new T.Vector3(0, fork, 0.46 * fork))
    bike.getObjectByName('frontLever')!.rotation.y = -0.257 * brake
    bike.getObjectByName('clutch')!.rotation.y = 0.26 * clutch
    bike.getObjectByName('throttle')!.quaternion.setFromAxisAngle(throttleAxis, -0.21 * gas)
    bike.updateMatrixWorld(true)
    pilot.update(ride, steer.quaternion, bar, false)
    skin.updateMatrixWorld(true)
    for (const p of panels) {
      p.inverse.copy(p.group.matrixWorld).invert().premultiply(p.bind)
      p.box.copy(p.tree.box).applyMatrix4(p.inverse.clone().invert()).expandByScalar(limit)
    }
    for (const region of regions) {
      pilot.joints[region.name].bone.getWorldPosition(region.center)
      region.count = 0
    }
    let hits = 0
    for (const { name, mesh, points, active } of surfaces) {
      mesh.skeleton.update()
      for (let i = 0; i < points.length; i++) {
        const p = mesh.getVertexPosition(i, points[i]).applyMatrix4(mesh.matrixWorld)
        active[i] = 0
        for (let r = 0; r < 4; r++)
          if (p.distanceToSquared(regions[r].center) <= regions[r].radiusSq) active[i] |= 1 << r
      }
      const ids = mesh.geometry.index!
      for (let i = 0; i < ids.count; i += 3) {
        const a = ids.getX(i),
          b = ids.getX(i + 1),
          c = ids.getX(i + 2)
        const mask = active[a] | active[b] | active[c]
        if (!mask) continue
        for (let r = 0; r < 4; r++) if (mask & (1 << r)) regions[r].count++
        if ((mask & ~hits) === 0) continue
        worldBox
          .makeEmpty()
          .expandByPoint(points[a])
          .expandByPoint(points[b])
          .expandByPoint(points[c])
        for (const panel of panels) {
          if (!panel.box.intersectsBox(worldBox)) continue
          triangle.set(points[a], points[b], points[c])
          triangle.a.applyMatrix4(panel.inverse)
          triangle.b.applyMatrix4(panel.inverse)
          triangle.c.applyMatrix4(panel.inverse)
          bounds
            .makeEmpty()
            .expandByPoint(triangle.a)
            .expandByPoint(triangle.b)
            .expandByPoint(triangle.c)
            .expandByScalar(limit)
          if (!bounds.intersectsBox(panel.tree.box)) continue
          const result = { sq: limit * limit, material: '' }
          closest(panel.tree, result)
          if (result.sq >= limit * limit) continue
          for (let r = 0; r < 4; r++)
            if (mask & (1 << r)) {
              const region = regions[r]
              const distance = Math.sqrt(result.sq)
              if (distance < region.min) {
                region.min = distance
                region.worst = [frame, name, panel.name, result.material, bar, v, load].join(' ')
              }
              if (distance < minClearance) hits |= 1 << r
            }
        }
      }
    }
    for (const [i, region] of regions.entries()) {
      region.least = Math.min(region.least, region.count)
      if (hits & (1 << i)) region.failures++
    }
    if (hits) failed++
    frame++
  }
  if (process.env.RIDER_FIT_REPORT)
    console.log(
      JSON.stringify({
        poses: frame,
        failed,
        minimumRequiredMm: 1000 * minClearance,
        cappedAtMm: 1000 * limit,
        regions: regions.map(({ name, least, min, worst, failures }) => ({
          name,
          leastTriangles: least,
          failures,
          minMm: 1000 * min,
          worst,
        })),
      }),
    )
  expect(frame).toBe(270)
  for (const region of regions) {
    expect(region.least, region.name + ' pose coverage').toBeGreaterThan(50)
    expect(region.min, region.name + ' ' + region.worst).toBeGreaterThanOrEqual(minClearance)
  }
}, 90000)
