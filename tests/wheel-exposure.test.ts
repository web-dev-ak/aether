import { test, expect } from 'vitest'
import * as T from 'three'
import { wheelMask } from '../src/finishes'
import { rollingRadius } from '../src/physics'
import { halfSweep, WheelExposure } from '../src/wheel-exposure'

test('shutter integrates actual rolling speed with independent locked and spinning axles', () => {
  expect(halfSweep(-1, 0.37)).toBe(0)
  expect(halfSweep(0, 0.37)).toBe(0)
  expect(halfSweep(15, 0)).toBe(0)
  expect(halfSweep(30, 0.37) * 2).toBeCloseTo(((30 / rollingRadius) * 0.37) / 60)
  expect(halfSweep(99, 1)).toBeLessThan(0.5)
})
test('exposure follows axle steering and lean, unaffected by spoke phase and floating origin', () => {
  const cam = new T.PerspectiveCamera(),
    parent = new T.Group(),
    axle = new T.Group()
  parent.add(axle)
  parent.rotation.set(0.13, 0.48, -0.31)
  axle.position.set(0.01, 0.314, -0.72)
  const spin = new WheelExposure()
  let centre, axis
  for (const origin of [0, 256]) {
    cam.position.set(0, 1.4, origin + 3)
    cam.updateMatrixWorld()
    parent.position.z = origin
    axle.rotation.x = origin === 0 ? 0.1 : 3.12
    parent.updateMatrixWorld()
    spin.update(cam, axle, 26, 0.37)
    if (!centre) {
      centre = spin.centre.clone()
      axis = spin.axis.clone()
    }
    expect(spin.centre.clone().sub(centre).length()).toBeLessThan(1e-9)
    expect(spin.axis.distanceTo(axis!)).toBeLessThan(1e-9)
    expect(spin.axis.z).toBeLessThan(-0.25)
  }
  spin.update(cam, undefined, 26, 0.37)
  expect(spin.centre.w).toBe(0)
  spin.update(cam, axle, 26, 0)
  expect(spin.centre.w).toBe(0)
})
test('only rotating shells get wheel masks', () => {
  const shell = new T.Group(),
    mesh = new T.Object3D()
  shell.add(mesh)
  for (const [name, id] of [
    ['frontShell', 5],
    ['rearShell', 6],
    ['sliderShell', 2],
    ['swingShell', 2],
  ] as const) {
    shell.name = name
    expect(wheelMask(mesh)).toBe(id)
  }
})
