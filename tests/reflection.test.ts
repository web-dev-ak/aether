import * as T from 'three'
import { expect, test, vi } from 'vitest'
import { Lake } from '../src/lake'
import { Range } from '../src/range'
import { defaults } from '../src/config'

function createScene(peaks?: Range) {
  const lake = new Lake({}, peaks)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera()
  const gl = {
    ANY_SAMPLES_PASSED: 1,
    QUERY_RESULT_AVAILABLE: 2,
    QUERY_RESULT: 3,
    available: false,
    visible: false,
    createQuery: vi.fn(() => ({})),
    deleteQuery: vi.fn(),
    beginQuery: vi.fn(),
    endQuery: vi.fn(),
    getQueryParameter: vi.fn((_: unknown, key: number) => {
      if (key === 2) return gl.available
      if (!gl.available) throw new Error('Blocked waiting for a GPU result')
      return gl.visible
    }),
  }
  const renderer = {
    shadowMap: { autoUpdate: true },
    getContext: () => gl,
    getRenderTarget: () => null,
    setRenderTarget: vi.fn(),
    render: vi.fn(),
  } as unknown as T.WebGLRenderer
  const capture = (ms: number, busy = false, origin = 0, snap = false, low = false) =>
    lake.capture(renderer, scene, camera, ms, origin, low, snap, busy)
  const draw = (eye = camera) => {
    const group = new T.Group()
    lake.onBeforeRender(renderer, scene, eye, lake.geometry, lake.material, group)
    lake.onAfterRender(renderer, scene, eye, lake.geometry, lake.material, group)
  }
  return { gl, capture, draw, camera, lake, renderer }
}

test('water borrows the coarse mountain grid only during capture, including a failed draw', () => {
  const peaks = new Range({}, defaults)
  const { renderer, capture } = createScene(peaks)
  const seen: T.BufferGeometry[] = []
  renderer.render = () => {
    seen.push(peaks.batch.geometry)
    if (seen.length === 2) throw Error('Interrupted reflection')
  }
  expect(capture(0)).toBe(true)
  expect(peaks.batch.geometry).toBe(peaks.fine)
  expect(capture(10)).toBe(false)
  expect(() => capture(50)).toThrow('Interrupted reflection')
  expect(peaks.batch.geometry).toBe(peaks.fine)
  expect(renderer.shadowMap.autoUpdate).toBe(true)
  peaks.batch.geometry = peaks.coarse
  expect(capture(100)).toBe(true)
  expect(peaks.batch.geometry).toBe(peaks.coarse)
  expect(seen).toHaveLength(3)
  expect(seen.every((geometry) => geometry === peaks.coarse)).toBe(true)
})

test('bounds reduced water refresh and reacts to a visible result and camera cuts', () => {
  const { capture, gl, draw, camera } = createScene()
  const low = (ms: number) => capture(ms, false, 0, false, true)
  expect(low(0)).toBe(true)
  expect(low(89)).toBe(false)
  draw()
  expect(low(90)).toBe(true)
  gl.available = true
  expect(low(180)).toBe(false)
  draw()
  gl.visible = true
  expect(low(196)).toBe(true)
  camera.rotateY(0.4)
  expect(low(212)).toBe(true)
})

test('a continuous rebase preserves the water projection and refresh schedule', () => {
  const { gl, capture, draw, camera, lake } = createScene()
  camera.position.set(2, 6, -255)
  const project = (origin: number) =>
    new T.Vector3(4, 0, -290 + origin).applyMatrix4(lake.material.uniforms.reflectedView.value)
  expect(capture(0)).toBe(true)
  draw()
  const before = project(0)
  camera.position.z += 255.5
  expect(capture(5, false, 256)).toBe(false)
  expect(gl.deleteQuery).not.toHaveBeenCalled()
  expect(project(256).distanceTo(before)).toBeLessThan(1e-9)
  expect(capture(45, false, 256)).toBe(true)
  expect(project(256).distanceTo(before)).toBeGreaterThan(1e-5)
})

test('only the primary draw samples water visibility and an unanswered query never blocks it', () => {
  const { gl, capture, draw } = createScene()
  expect(capture(0)).toBe(true)
  draw(new T.PerspectiveCamera())
  expect(gl.beginQuery).not.toHaveBeenCalled()
  draw()
  expect(capture(48)).toBe(true)
  draw()
  expect(gl.beginQuery).toHaveBeenCalledTimes(1)
  expect(gl.endQuery).toHaveBeenCalledTimes(1)
  gl.available = true
  expect(capture(96)).toBe(false)
  expect(gl.deleteQuery).toHaveBeenCalledTimes(1)
  draw()
  gl.visible = true
  expect(capture(112)).toBe(true)
})

test('water refreshes remain bounded on busy frames and cuts invalidate old samples', () => {
  const { gl, capture, draw, camera } = createScene()
  expect(capture(0, true)).toBe(true)
  expect(capture(50, true)).toBe(false)
  draw()
  expect(capture(68, true)).toBe(true)
  expect(capture(69, true, 256)).toBe(true)
  expect(gl.deleteQuery).toHaveBeenCalledTimes(1)
  expect(capture(70, true, 256, true)).toBe(true)
  camera.rotateY(0.5)
  expect(capture(72, true, 256)).toBe(true)
})
