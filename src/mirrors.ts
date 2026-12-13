import * as T from 'three'
import type { Machine } from './machine'

// One horizontally reversed rear panorama, cropped towards the respective
// shoulders. Keep a metallic reflector when the mirrors are off camera.
export class Mirrors {
  camera = new T.PerspectiveCamera(49, 2.6, 0.15, 6000)
  buffer = new T.WebGLRenderTarget(416, 160, { type: T.HalfFloatType })
  glass = new T.MeshBasicMaterial({ map: this.buffer.texture, color: 0xe7f1fc })
  last = -Infinity
  current?: T.Mesh
  fallback?: T.Material | T.Material[]
  prepare(o: T.Mesh) {
    const g = o.geometry
    if (g.hasAttribute('uv')) return
    const p = g.getAttribute('position'),
      uv = new Float32Array(2 * p.count)
    const bounds = [new T.Box3(), new T.Box3()],
      v = new T.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      bounds[+(v.x > 0)].expandByPoint(v)
    }
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const right = +(v.x > 0)
      const { min, max } = bounds[right]
      uv[i * 2] = 0.93 - right * 0.32 - (0.54 * (v.x - min.x)) / (max.x - min.x)
      uv[i * 2 + 1] = 0.12 + (0.72 * (v.y - min.y)) / (max.y - min.y)
    }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  }
  draw(now: number, active: boolean, bike: Machine, scene: T.Scene, renderer: T.WebGLRenderer) {
    const mirror = active ? bike.reflector : undefined
    if (this.current !== mirror) {
      if (this.current && this.fallback) this.current.material = this.fallback
      this.current = mirror
      if (mirror) {
        this.fallback = mirror.material
        this.prepare(mirror)
        mirror.material = this.glass
        this.last = -Infinity
      }
    }
    if (!mirror || now - this.last < 65) return
    this.last = now
    const cam = this.camera
    cam.position.set(0, 1.2, 0.39).applyQuaternion(bike.root.quaternion).add(bike.root.position)
    cam.quaternion.copy(bike.root.quaternion)
    cam.rotateY(Math.PI)
    cam.rotateX(-0.15)
    const previous = renderer.getRenderTarget(),
      shadows = renderer.shadowMap.autoUpdate
    try {
      bike.rider.visible = false
      bike.model.visible = false
      renderer.shadowMap.autoUpdate = false
      renderer.setRenderTarget(this.buffer)
      renderer.render(scene, cam)
    } finally {
      renderer.setRenderTarget(previous)
      renderer.shadowMap.autoUpdate = shadows
      bike.rider.visible = true
      bike.model.visible = true
    }
  }
}
