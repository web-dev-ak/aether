import * as T from 'three'
import { afterEach, expect, test, vi } from 'vitest'
import type { Assets } from '../src/assets'
import { defaults } from '../src/config'
import { blank } from '../src/physics'
import { CHUNK, originAt } from '../src/road'
import { runTerrainJob, type TerrainJob, type TerrainReply } from '../src/terrain-jobs'
import { Landscape, rearTerrainIndex } from '../src/world'
import { rearViewLayer } from '../src/mirrors'

// Delay delivery while retaining the real generator, structured clones,
// transferred buffers, Three.js groups, collision grids and scheduler.
function harness(quality = 0) {
  const jobs: TerrainJob[] = []
  vi.stubGlobal(
    'Worker',
    class {
      postMessage(job: TerrainJob, transfer: ArrayBuffer[] = []) {
        expect(jobs).toHaveLength(0)
        jobs.push(structuredClone(job, { transfer }))
      }
    },
  )
  const assets = {
    textures: new Proxy({}, { get: () => new T.Texture() }),
    models: new Proxy({}, { get: () => new T.Group() }),
  } as Assets
  const world = new Landscape(new T.Scene(), assets, { ...defaults, quality, density: 0.25 })
  const move = (s: number) => world.stream(s, originAt(s))
  function deliver() {
    const job = jobs.shift()!
    const { result, transfer } = runTerrainJob(job)
    const data: TerrainReply = structuredClone(result, { transfer })
    world.worker.onmessage!({ data } as MessageEvent<TerrainReply>)
    return job
  }
  function drain() {
    for (let n = 0; n < 20 && jobs.length; n++) deliver()
    expect(jobs).toHaveLength(0)
    expect(world.pending.size).toBe(0)
  }
  move(0)
  return { world, move, jobs, deliver, drain }
}

afterEach(() => vi.unstubAllGlobals())

test.each([0, 2])('only intersecting grass rows reach the renderer at quality %i', (quality) => {
  const { world, move, drain } = harness(quality)
  drain()
  const original = world.chunks.get(0)!.getObjectByName('blades')!
  const disposed = vi.fn()
  ;(original.children[0] as T.Mesh).geometry.addEventListener('dispose', disposed)
  for (const reduced of [false, true]) {
    world.detail(reduced)
    const radius = reduced ? 32 : quality === 0 ? 58 : 105
    for (const s of [-1, 0, 15.9, 16, 256 - radius, 255.9, 256, 512 - radius, 512, 255, -2]) {
      move(s)
      drain()
      for (const [i, { starts }] of world['active'].grass) {
        const rows = starts.length - 1
        const local = s - i * CHUNK
        const clamp = (n: number) => Math.max(0, Math.min(rows, n))
        const a = clamp(Math.floor(((local - radius) * rows) / CHUNK))
        const b = clamp(Math.ceil(((local + radius) * rows) / CHUNK))
        let submitted = 0
        world.chunks
          .get(i)!
          .getObjectByName('blades')!
          .traverseVisible((obj) => {
            if (!(obj instanceof T.Mesh)) return
            const { start, count } = obj.geometry.drawRange
            expect(start).toBeGreaterThanOrEqual(0)
            expect(count).toBeGreaterThan(0)
            expect(start + count).toBeLessThanOrEqual(obj.geometry.index.count)
            submitted += count
          })
        expect(submitted).toBe(starts[b] - starts[a])
      }
    }
  }
  expect(disposed).not.toHaveBeenCalled()
  move(4 * CHUNK)
  expect(disposed).toHaveBeenCalledOnce()
})

test('rear terrain stitches the fine verge to the hills without holes or inverted faces', () => {
  const width = 39,
    height = 18,
    centre = 15
  const idx = rearTerrainIndex(width, height, centre)
  let area = 0
  const edges = new Map<string, number>()
  for (let k = 0; k < idx.length; k += 3) {
    const [a, b, c] = idx.subarray(k, k + 3)
    const x = (i: number) => i % width,
      y = (i: number) => Math.floor(i / width)
    const twice = (x(b) - x(a)) * (y(c) - y(a)) - (x(c) - x(a)) * (y(b) - y(a))
    expect(twice).toBeGreaterThan(0)
    area += twice / 2
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      if (x(u) === x(v) && [0, width - 1].includes(x(u))) continue
      if (y(u) === y(v) && [0, height - 1].includes(y(u))) continue
      const edge = [Math.min(u, v), Math.max(u, v)].join('/')
      edges.set(edge, 1 + (edges.get(edge) ?? 0))
    }
  }
  expect(area).toBe((width - 1) * (height - 1))
  expect(new Set(edges.values())).toEqual(new Set([2]))
})

test('swept camera, speed and turn select the longer side without evicting contact tiles', () => {
  const { world, drain, jobs, deliver } = harness(2)
  const camera = new T.PerspectiveCamera(60, 1.6)
  const state = blank()
  const stream = () => world.stream(0, 0, state, camera)
  drain()
  const base = world.chunks.get(0)
  const terrain = base!.children[0] as T.Mesh
  const rear = terrain.children[0] as T.Mesh
  expect(rear.geometry.attributes.position).toBe(terrain.geometry.attributes.position)
  expect(rear.geometry.index!.count).toBeLessThan(terrain.geometry.index!.count / 2)
  expect(rear.layers.isEnabled(rearViewLayer)).toBe(true)
  expect(rear.layers.isEnabled(0)).toBe(false)
  expect(terrain.layers.isEnabled(rearViewLayer)).toBe(false)
  expect(base!.getObjectByName('blades')!.layers.isEnabled(rearViewLayer)).toBe(false)
  const indices = () => [...world.chunks.keys()].sort((a, b) => a - b)
  expect(indices()).toEqual([-3, -2, -1, 0, 1, 2, 3, 4, 5])
  stream()
  camera.rotation.y = Math.PI
  stream()
  expect(jobs).toHaveLength(0) // Sweeping across both horizons
  stream()
  expect(jobs[0].i).toBe(-4)
  state.v = 34
  stream()
  deliver()
  expect(world.chunks.has(-4)).toBe(false) // stale direction, same generation
  drain()
  expect(indices()).toEqual([-3, -2, -1, 0, 1, 2, 3, 4, 5])
  camera.rotation.y = Math.PI / 2
  state.heading = Math.PI / 2
  state.yawRate = 1
  stream()
  drain()
  expect(indices()).toEqual([-5, -4, -3, -2, -1, 0, 1, 2, 3])
  expect(world.chunks.get(0)).toBe(base)
  expect(world.coversRide(0)).toBe(true)
  expect(world.nearDetailReady()).toBe(true)
}, 20000)

test('ground and collision ring precede grass and remain ready across forward and reverse crossings', () => {
  const { world, move, jobs, deliver, drain } = harness()
  expect(world.coversRide(0)).toBe(false)
  for (const i of [0, -1, 1, -2]) {
    expect(deliver().i).toBe(i)
    expect(world.chunks.has(i)).toBe(true)
    expect(world['obstacles'].has(i)).toBe(true)
  }
  expect(world.coversRide(0)).toBe(true)
  expect(world.coversRide(CHUNK - 0.01)).toBe(true)
  expect(world.nearDetailReady()).toBe(false)
  expect(jobs[0].plan?.index).toBe(0)
  const contact = world['obstacles'].get(0)
  const surface = world.chunks.get(0)!
  drain()
  expect(world.chunks.size).toBe(7)
  expect(world.nearDetailReady()).toBe(true)
  expect(world.chunks.get(0)).toBe(surface)
  expect(world['obstacles'].get(0)).toBe(contact)
  expect(surface.getObjectByName('blades')).toBeDefined()
  expect(world.chunks.get(3)?.getObjectByName('blades')).toBeUndefined()
  for (const s of [CHUNK + 1, CHUNK - 1, -1, -CHUNK - 1, -CHUNK + 1]) {
    expect(world.coversRide(s)).toBe(true)
    move(s)
    drain()
    expect(world.nearDetailReady()).toBe(true)
    for (const [index, chunk] of world.chunks) {
      expect(chunk.position.z).toBe(originAt(s) - index * CHUNK)
      expect(world['obstacles'].has(index)).toBe(true)
    }
  }
}, 15000)

test('stale replies cannot attach grass or contacts to a new route', () => {
  const { world, move, jobs, deliver, drain } = harness()
  for (let n = 0; n < 4; n++) deliver()
  expect(jobs[0].plan).toBeDefined()
  world.reset(world.c, true)
  move(0)
  deliver()
  expect(world.chunks.size).toBe(0)
  expect(world['obstacles'].size).toBe(0)
  expect(jobs[0].version).toBe(1)
  world.reset(world.c, true)
  move(12 * CHUNK)
  deliver()
  expect(world.coversRide(12 * CHUNK)).toBe(false)
  expect(jobs[0].i).toBe(12)
  expect(jobs[0].version).toBe(2)
  drain()
  expect(world.coversRide(12 * CHUNK)).toBe(true)
  expect(world.chunks.has(0)).toBe(false)
  expect(world['obstacles'].size).toBe(world.chunks.size)
}, 15000)

test('a replacement stays detached until ground, contacts, grass and the new origin can switch together', () => {
  const { world, move, deliver, drain } = harness()
  drain()
  const old = world.chunks
  const section = old.get(0)!
  const grid = world['obstacles'].get(0)
  const original = { ...world.c }
  const next = { ...world.selected, seed: 17, width: 7, surface: 1 }
  const count = world.scene.children.length
  let disposed = 0
  ;(section.children[0] as T.Mesh).geometry.addEventListener('dispose', () => disposed++)
  move(CHUNK - 2)
  world.reset(next)
  world.c.mute = !original.mute
  for (let n = 0; n < 4; n++) {
    const job = deliver()
    expect('c' in job && job.c.seed).toBe(17)
    expect(world.rebuilding).toBe(true)
    expect(world.activate(CHUNK - 2)).toBe(false)
    expect(world.c.seed).toBe(original.seed)
    expect(world.selected.width).toBe(7)
    expect(world.width.value).toBe(original.width / 2)
    expect(world['obstacles'].get(0)).toBe(grid)
    expect(world.scene.children.length).toBe(count)
  }
  // The rider crosses a floating origin boundary before all replies arrive.
  move(CHUNK + 1)
  expect(world.coversRide(CHUNK + 1)).toBe(true)
  expect(section.position.z).toBe(CHUNK)
  drain()
  expect(world.chunks).toBe(old)
  expect(section.parent).toBe(world.scene)
  expect(disposed).toBe(0)
  expect(world.activate(CHUNK + 1)).toBe(true)
  expect(world.activate(CHUNK + 1)).toBe(false)
  expect(world.rebuilding).toBe(false)
  expect(world.c.seed).toBe(17)
  expect(world.c.mute).toBe(!original.mute)
  expect(world.width.value).toBe(3.5)
  expect(world.dirt.value).toBe(1)
  expect(section.parent).toBeNull()
  expect(disposed).toBe(1)
  expect(old.size).toBe(0)
  expect(world.nearDetailReady()).toBe(true)
  expect(world['obstacles'].get(0)).not.toBe(grid)
  for (const [i, chunk] of world.chunks) {
    expect(chunk.parent).toBe(world.scene)
    expect(chunk.position.z).toBe((1 - i) * CHUNK)
    expect(world['obstacles'].has(i)).toBe(true)
  }
}, 15000)

test('a second route edit keeps the visible ride but discards the unfinished replacement', () => {
  const { world, deliver, drain, move, jobs } = harness()
  drain()
  const first = world.chunks
  world.reset({ ...world.selected, seed: 21 })
  for (let i = 0; i < 4; i++) deliver()
  expect(jobs[0].plan).toBeDefined()
  const discarded = world['loading'].chunks.get(0)!
  const obsolete = world['loading']
  world.reset({ ...world.selected, seed: 22, hills: 0.4 })
  expect(obsolete.chunks.size).toBe(0)
  expect(discarded.parent).toBeNull()
  move(-1)
  expect(deliver().version).toBe(1)
  expect(world.activate(-1)).toBe(false)
  expect(world.chunks).toBe(first)
  expect(world.coversRide(-1)).toBe(true)
  expect(world.selected.seed).toBe(22)
  expect('c' in jobs[0] && jobs[0].c.seed).toBe(22)
  drain()
  expect(world.activate(-1)).toBe(true)
  expect(world.c.seed).toBe(22)
  expect(world.c.hills).toBe(0.4)
  expect(world.origin).toBe(-CHUNK)
  expect(world.scene.children).not.toContain(discarded)
}, 15000)

test('the resident ring covers 100 and 250 ms without replies at 55 m/s in either direction', () => {
  const { world, move, jobs, drain } = harness()
  drain()
  for (const direction of [1, -1]) {
    for (const delay of [100, 250]) {
      // Start just before a boundary and withhold all new worker replies.
      const edge = direction > 0 ? CHUNK : 0
      move(edge - direction)
      drain()
      for (let tick = 0; tick <= delay * 0.12; tick++) {
        const s = edge + direction * ((55 * tick) / 120 - 1)
        expect(world.coversRide(s)).toBe(true)
        move(s)
        expect(world.nearDetailReady()).toBe(true)
        for (const i of [world.last - 1, world.last, world.last + 1])
          expect(world['obstacles'].has(i)).toBe(true)
      }
      expect(jobs).toHaveLength(1)
      drain()
    }
  }
}, 15000)
