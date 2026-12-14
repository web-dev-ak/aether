import * as T from 'three'
import { random } from './config'

// Real branch forks under small, differently oriented sprays cropped from
// the licensed island tree. Negative U identifies opaque bark in the shader.
export function broadleafGeometry() {
  const rng = random(8089)
  const points: number[] = [],
    uv: number[] = [],
    light: number[] = [],
    indices: number[] = []
  function vertex(p: T.Vector3, u: number, v: number, k: number) {
    points.push(p.x, p.y, p.z)
    uv.push(u, v)
    light.push(k, k, k)
  }
  function limb(start: T.Vector3, end: T.Vector3, a: number, b: number) {
    const axis = end.clone().sub(start).normalize()
    const right = new T.Vector3(0, 0, 1).cross(axis).normalize()
    const forward = axis.clone().cross(right)
    const n = points.length / 3
    for (let j = 0; j <= 7; j++) {
      const angle = (j * 2 * Math.PI) / 7
      const radial = right
        .clone()
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(forward, Math.sin(angle))
      const k = 0.73 + 0.25 * Math.cos(angle)
      vertex(start.clone().addScaledVector(radial, a), -0.435 - j * 0.007, 0.064, k)
      vertex(end.clone().addScaledVector(radial, b), -0.435 - j * 0.007, 0.234, k * 1.13)
      const h = n + j * 2
      if (j) indices.push(h - 2, h - 1, h, h, h - 1, h + 1)
    }
  }
  function crown(p: T.Vector3, r: number, angle: number) {
    for (let j = 0; j < 3; j++) {
      const a = angle + j * 1.047
      const dir = new T.Vector3(Math.cos(a), 0, Math.sin(a))
      const tilt = new T.Vector3(-0.54 * Math.sin(a), 1.06, 0.54 * Math.cos(a))
      if (j === 1) tilt.set(-Math.sin(a), 0.29, Math.cos(a))
      const n = points.length / 3
      const shade = (0.66 + 0.47 * rng()) * (0.7 + 0.51 * p.y)
      for (let k = 0; k < 4; k++) {
        const up = k >> 1,
          side = k % 2
        const pos = p
          .clone()
          .addScaledVector(dir, r * (side ? 1 : -1))
          .addScaledVector(tilt, r * (up ? 0.84 : -0.54))
        vertex(pos, side, 0.305 + 0.69 * up, shade * (up ? 1.26 : 0.67))
      }
      indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
    }
  }
  const foot = new T.Vector3(0, -0.05, 0),
    base = new T.Vector3(-0.012, 0.155, 0),
    fork = new T.Vector3(0.016, 0.35, 0.012)
  limb(foot, base, 0.051, 0.029)
  limb(base, fork, 0.029, 0.024)
  for (let j = 0; j < 10; j++) {
    const a = j * 2.4,
      reach = 0.225 + 0.126 * rng() - 0.012 * j
    const joint = fork
      .clone()
      .add(new T.Vector3(Math.cos(a) * reach * 0.53, 0.046 + 0.023 * j, Math.sin(a) * reach * 0.53))
    limb(fork, joint, 0.016, 0.011)
    for (const side of [-1, 1]) {
      const tip = joint
        .clone()
        .add(
          new T.Vector3(
            Math.cos(a + side * 0.76) * reach * 0.55,
            0.085 + 0.145 * rng(),
            Math.sin(a + side * 0.76) * reach * 0.55,
          ),
        )
      limb(joint, tip, 0.011, 0.003)
      crown(tip, 0.14 + 0.082 * rng(), a)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(light, 3))
  geo.setIndex(indices)
  return geo
}
