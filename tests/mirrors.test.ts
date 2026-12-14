import * as T from 'three'
import { expect, test, vi } from 'vitest'
import type { Machine } from '../src/machine'
import { Mirrors, rearViewLayer } from '../src/mirrors'
import { Range } from '../src/range'
import { defaults } from '../src/config'
import { frameDue } from '../src/presentation'

test('a mirror pair follows its two mounts, uses disjoint crops and restores the main scene', () => {
  const mirrors = new Mirrors(),
    scene = new T.Scene()
  const mount = new T.Group()
  const g = new T.BufferGeometry()
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [-0.44, 1, -0.5, -0.3, 1.1, -0.5, 0.3, 1, -0.5, 0.44, 1.1, -0.5],
      3,
    ),
  )
  const material = new T.MeshStandardMaterial()
  const glass = new T.Mesh(g, material)
  mount.add(glass)
  const bike = { rider: new T.Group(), model: mount, reflector: glass } as unknown as Machine
  bike.rider.visible = false
  mount.position.set(5, 0, -250)
  const crops: number[] = []
  const renderer = {
    shadowMap: { autoUpdate: true },
    getRenderTarget: () => null,
    setRenderTarget: vi.fn(),
    render: vi.fn(() => {
      expect(glass.layers.test(mirrors.cameras[0].layers)).toBe(false)
      crops.push(mirrors.buffer.scissor.x)
    }),
  } as unknown as T.WebGLRenderer
  const draw = (t: number, on = true) => mirrors.draw(t, on, bike, scene, renderer)
  draw(0)
  const [left, right] = mirrors.cameras
  expect(left.position.x).toBeCloseTo(4.63)
  expect(right.position.x).toBeCloseTo(5.37)
  expect(left.getWorldDirection(new T.Vector3()).x).toBeLessThan(0)
  expect(right.getWorldDirection(new T.Vector3()).x).toBeGreaterThan(0)
  const u = g.getAttribute('uv')
  expect(u.getX(0)).toBeLessThan(0.5)
  expect(u.getX(3)).toBeGreaterThan(0.5)
  expect(u.getX(0)).toBeGreaterThan(u.getX(1))
  expect(u.getX(2)).toBeGreaterThan(u.getX(3))
  mount.position.z += 256
  draw(20)
  draw(35)
  draw(70)
  expect(crops).toEqual([0, 256, 0, 256])
  expect(right.position.z).toBeCloseTo(5.5)
  expect(left.position.z).toBeCloseTo(5.5)
  expect(mount.visible).toBe(true)
  expect(bike.rider.visible).toBe(false)
  expect(renderer.shadowMap.autoUpdate).toBe(true)
  draw(90, false)
  expect(glass.material).toBe(material)
  draw(100)
  expect(crops).toHaveLength(6)
})

function fixture() {
  const peaks = new Range({}, defaults)
  const reach = { value: 60 }
  const mirrors = new Mirrors(peaks, reach)
  const scene = new T.Scene()
  const reflector = new T.Mesh(new T.BoxGeometry(0.7, 0.1, 0.02))
  const shoulder = new T.Mesh(),
    cuff = new T.Mesh()
  shoulder.visible = false
  const bike = {
    rider: new T.Group(),
    pilot: { reflected: [shoulder, cuff] },
    reflector,
  } as unknown as Machine
  const previous = new T.WebGLRenderTarget(16, 16)
  const renderer = {
    shadowMap: { autoUpdate: true },
    getRenderTarget: () => previous,
    setRenderTarget: vi.fn(),
    render: vi.fn(),
  } as unknown as T.WebGLRenderer
  const draw = (now: number, reduced = false, busy = false) =>
    mirrors.draw(now, true, bike, scene, renderer, reduced, busy)
  return { renderer, mirrors, peaks, reach, previous, bike, shoulder, cuff, draw }
}

test('rear view restores cockpit visibility, detail and shadow state even on a failed draw', () => {
  const { renderer, mirrors, peaks, reach, previous, shoulder, cuff, draw } = fixture()
  vi.mocked(renderer.render).mockImplementation((_scene, cam) => {
    expect(cam.layers.isEnabled(rearViewLayer)).toBe(true)
    expect(cam.layers.isEnabled(0)).toBe(false)
    expect(shoulder.visible && cuff.visible).toBe(true)
    expect(peaks.batch.geometry).toBe(peaks.coarse)
    expect(reach.value).toBe(0)
    throw Error('failed reflection')
  })
  expect(() => draw(1)).toThrow('failed reflection')
  expect(shoulder.visible).toBe(false)
  expect(cuff.visible).toBe(true)
  expect(reach.value).toBe(60)
  expect(peaks.batch.geometry).toBe(peaks.fine)
  expect(renderer.setRenderTarget).toHaveBeenLastCalledWith(previous)
  expect(renderer.shadowMap.autoUpdate).toBe(true)
  expect(mirrors.buffer.scissorTest).toBe(true)
})

test.each([60, 120, 144])(
  'keeps alternating views near 15 Hz per side on a %i Hz display',
  (hz) => {
    const { renderer, mirrors, draw } = fixture()
    const updates: number[][] = [[], []]
    let time = 0,
      previous = 0,
      due = 0
    vi.mocked(renderer.render).mockImplementation((_s, cam) => {
      updates[cam === mirrors.cameras[0] ? 0 : 1].push(time)
    })
    for (let i = 0; i < hz * 10; i++) {
      time = 1000 + (i * 1000) / hz
      if (!frameDue(time, previous, due, 1000 / 60)) continue
      due = (previous ? due : time) + 1000 / 60
      previous = time
      draw(time, false, i % 7 === 2)
    }
    for (const times of updates) {
      expect(times.length).toBeGreaterThanOrEqual(149)
      expect(times.length).toBeLessThanOrEqual(152)
      expect(Math.max(...times.slice(1).map((t, i) => t - times[i]))).toBeLessThan(100)
    }
    const calls = vi.mocked(renderer.render).mock.calls.length
    draw(20000)
    draw(20006)
    expect(renderer.render).toHaveBeenCalledTimes(calls + 1)
  },
)
