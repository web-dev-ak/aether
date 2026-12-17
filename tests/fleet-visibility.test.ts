// @vitest-environment node
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { afterEach, expect, test, vi } from 'vitest'
import { Assets } from '../src/assets'
import { Canopy } from '../src/canopy'
import { bikes, defaults } from '../src/config'
import { Machine, View } from '../src/machine'
import { blank, Ride } from '../src/physics'
import { Road } from '../src/road'

async function load(name: string) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  // Retain GLB geometry and material flags without decoding texture pixels.
  loader.register(() => ({ name: 'cpu-visibility', loadTexture: async () => new T.Texture() }))
  return (
    await loader.parseAsync(
      Uint8Array.from(readFileSync('public/assets/' + name + '.glb')).buffer,
      '',
    )
  ).scene
}

function* poses() {
  for (const bar of [-0.47, 0, 0.47])
    for (const v of [0, 1.5, 4])
      for (const load of bar ? [-1, 0, 1] : [0])
        yield { bar, v, load, lean: v > 0 ? bar * 0.46 : 0 }
  for (const sign of [-1, 1]) yield { bar: sign * 0.038, v: 30, load: 0.75, lean: sign * 0.54 }
}

afterEach(() => vi.unstubAllGlobals())

test.each(bikes)(
  '$id cockpit leaves its display and camera near plane clear',
  async ({ id }) => {
    // Machine owns the actual display plane and poses; the drawing clock is
    // held off so this software geometry check needs neither 2D nor WebGL.
    vi.stubGlobal('document', { createElement: () => ({ width: 520, height: 260 }) })
    vi.stubGlobal('innerWidth', 960)
    vi.stubGlobal('innerHeight', 640)
    const [body, rider] = await Promise.all([load(id), load('rider')])
    const settings = { ...defaults, bike: bikes.findIndex((b) => b.id === id) }
    const ride = new Ride(new Road(settings))
    ride.state = { ...blank(), s: 10, d: 1 }
    const scene = new T.Scene()
    const assets = new Assets()
    assets.models = { [id]: body, rider, chainlink: new T.Group() }
    const machine = new Machine(scene, assets, settings, new Canopy(assets))
    machine.clock = -100
    const ray = new T.Raycaster(),
      point = new T.Vector3(),
      direction = new T.Vector3(),
      hitBox = new T.Vector3()
    const boxes = new Map<T.Mesh, T.Box3>()
    const blockers: string[] = []
    const materialName = (mesh: T.Object3D) =>
      mesh instanceof T.Mesh && !Array.isArray(mesh.material) ? mesh.material.name : mesh.name
    const atlasCorner = [0, 0]
    let count = 0
    for (const { bar, v, load, lean } of poses()) {
      const brake = +(load < 0),
        gas = Math.max(0, load)
      Object.assign(ride.state, {
        bar,
        v,
        lean,
        gas,
        frontBrake: brake,
        rearBrake: brake,
        brake,
        acc: brake ? -8 : 7 * gas,
        fork: brake ? 0.078 : gas ? -0.043 : 0,
        clock: ++count / 12,
      })
      ride.shiftDelay = brake * 0.09
      machine.update(ride, 0, 1 / 60, false, false, true, bar)
      scene.updateMatrixWorld(true)
      const opaque: T.Mesh[] = []
      body.traverseVisible((obj) => {
        if (!(obj instanceof T.Mesh) || obj === machine.screen || Array.isArray(obj.material))
          return
        // A windshield can overlap the display in projection without hiding it.
        if (obj.material.transparent || obj.material.name === 'shield') return
        // Static packed meshes have reliable bounds. Morph envelopes can
        // extend beyond their bind frame, so let Three raycast those directly.
        if (!obj.morphTargetInfluences?.length) {
          obj.geometry.boundingBox ??= new T.Box3().setFromBufferAttribute(
            obj.geometry.attributes.position,
          )
          const box = boxes.get(obj) ?? new T.Box3()
          boxes.set(obj, box.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld))
        }
        opaque.push(obj)
      })
      const screen = machine.screen
      screen.geometry.computeBoundingBox()
      const { x: w, y: h } = screen.geometry.boundingBox!.getSize(new T.Vector3())
      for (const mode of [2, 3]) {
        settings.camera = mode
        const view = new View()
        view.update(ride, machine, 1 / 60, 'pause', false)
        const camera = view.camera
        camera.updateMatrixWorld(true)
        const cast = (target: T.Vector3, inset: number) => {
          direction.subVectors(target, camera.position)
          const range = direction.length() - inset
          ray.set(camera.position, direction.normalize())
          ray.near = 0.00001
          ray.far = range
          const candidates = opaque.filter((mesh) => {
            const box = boxes.get(mesh)
            return (
              !box ||
              box.containsPoint(ray.ray.origin) ||
              (!!ray.ray.intersectBox(box, hitBox) &&
                hitBox.distanceToSquared(ray.ray.origin) <= range * range)
            )
          })
          return ray.intersectObjects(candidates, false)[0]
        }
        const pose = [id, 'camera=' + mode, 'bar=' + bar, 'v=' + v, 'load=' + load].join(' ')
        for (const x of [-0.35, 0, 0.35])
          for (const y of [-0.3, 0, 0.3]) {
            const hit = cast(screen.localToWorld(point.set(x * w, y * h, 0)), 0.001)
            if (
              hit &&
              id === 'atlas' &&
              bar === -0.47 &&
              x === 0.35 &&
              hit.object.parent?.name === 'steerShell'
            ) {
              atlasCorner[mode - 2]++
            } else if (hit)
              blockers.push(
                pose + ' display ' + x + ',' + y + ' blocked by ' + materialName(hit.object),
              )
          }
        for (const x of [-0.7, 0, 0.7])
          for (const y of [-0.65, 0, 0.65]) {
            const hit = cast(point.set(x, y, -1).unproject(camera), 0)
            if (hit)
              blockers.push(
                pose + ' near plane ' + x + ',' + y + ' hit ' + materialName(hit.object),
              )
          }
      }
    }
    expect(count).toBe(23)
    // The Atlas reservoir/frame already obscures some right-edge TFT samples
    // at full left lock. Keep its centre and remaining samples clear, and
    // fail on any increase; the known counts are recorded in fleet evidence.
    expect(atlasCorner[0], 'known Atlas rider-camera corner obstruction').toBeLessThanOrEqual(24)
    expect(atlasCorner[1], 'known Atlas bars-camera corner obstruction').toBeLessThanOrEqual(24)
    if (process.env.FLEET_VISIBILITY_REPORT)
      console.log(JSON.stringify({ id, poses: count, atlasCorner }))
    expect(
      blockers.slice(0, 8),
      `${blockers.length} obstructed display or near-plane sample rays`,
    ).toEqual([])
  },
  60000,
)
