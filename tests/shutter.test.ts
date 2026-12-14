import { test, expect } from 'vitest'
import * as T from 'three'
import { Shutter } from '../src/film'
test('reprojected stationary scenery keeps the same motion through a rebase', () => {
  const camera = new T.PerspectiveCamera(65, 16 / 9, 0.076, 6000)
  const shutter = new Shutter()
  camera.position.set(0.7, 1.8, -255.7)
  camera.rotation.y = 0.12
  camera.updateMatrixWorld()
  expect(shutter.sample(camera, 0, 1, 1 / 60, 0.37)).toBe(0)
  const point = new T.Vector3(-2, 1, -262)
  const expected = point.clone().project(camera)
  camera.position.z = -0.1
  camera.rotation.y = 0.125
  camera.updateMatrixWorld()
  expect(shutter.sample(camera, 256, 1, 1 / 60, 0.37)).toBeCloseTo(0.37)
  point.z += 256
  const previous = point.applyMatrix4(camera.matrixWorldInverse).applyMatrix4(shutter.previousClip)
  expect(previous.distanceTo(expected)).toBeLessThan(1e-10)
})
test('cuts, long pauses, large teleports and disabling blur discard shutter history', () => {
  const camera = new T.PerspectiveCamera()
  const shutter = new Shutter()
  const sample = (id = 1, dt = 1 / 60, amount = 0.37) => {
    camera.updateMatrixWorld()
    return shutter.sample(camera, 0, id, dt, amount)
  }
  expect(sample()).toBe(0)
  expect(sample(1, 1 / 120)).toBeCloseTo(0.74)
  expect(sample(2)).toBe(0)
  expect(sample(2, 0.25)).toBe(0)
  expect(sample(2, 1 / 60, 0)).toBe(0)
  expect(sample(2)).toBe(0)
  camera.position.z -= 30
  expect(sample(2)).toBe(0)
  expect(sample(2, 1 / 30)).toBeCloseTo(0.185)
})
