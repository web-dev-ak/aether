import * as T from 'three'
import type { Machine } from './machine'

// One atlas, one physical viewpoint per mirror. Stagger refreshes to avoid
// submitting two extra views on every reflection frame.
export class Mirrors {
  cameras = [0, 1].map(() => new T.PerspectiveCamera(37, 1.8, 0.1, 6000))
  centers = [new T.Vector3(), new T.Vector3()]
  private side = 0
  buffer = new T.WebGLRenderTarget(512, 144, { type: T.HalfFloatType })
  glass = new T.MeshBasicMaterial({ name: 'liveMirror', map: this.buffer.texture, color: 0xe7f1fc })
  last = -Infinity
  current?: T.Mesh
  fallback?: T.Material | T.Material[]
  prepare(o: T.Mesh) {
    const g = o.geometry
    const p = g.getAttribute('position'),
      uv = new Float32Array(2 * p.count)
    const bounds = [new T.Box3(), new T.Box3()],
      v = new T.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      bounds[+(v.x > 0)].expandByPoint(v)
    }
    bounds.forEach((b, i) => b.getCenter(this.centers[i]))
    if (g.hasAttribute('uv')) return
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const right = +(v.x > 0)
      const { min, max } = bounds[right]
      uv[i * 2] = right * 0.5 + 0.494 - (0.488 * (v.x - min.x)) / (max.x - min.x)
      uv[i * 2 + 1] = 0.01 + (0.98 * (v.y - min.y)) / (max.y - min.y)
    }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  }
  draw(
    now: number,
    active: boolean,
    bike: Machine,
    scene: T.Scene,
    renderer: T.WebGLRenderer,
    reduced = false,
    busy = false,
  ) {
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
    // A first frame or an overdue reflection still wins over a busy frame.
    if (!mirror || now - this.last < (reduced ? 76 : 31) + (busy ? 10 : 0)) return
    const first = this.last === -Infinity
    this.last = now
    mirror.updateWorldMatrix(true, false)
    const riderVisible = bike.rider.visible,
      modelVisible = bike.model.visible
    const previous = renderer.getRenderTarget(),
      shadows = renderer.shadowMap.autoUpdate
    try {
      bike.rider.visible = false
      bike.model.visible = false
      renderer.shadowMap.autoUpdate = false
      this.buffer.scissorTest = true
      // Both halves must be valid before showing a newly selected bike.
      for (let i = 0; i < (first ? 2 : 1); i++) {
        const index = this.side
        const cam = this.cameras[index]
        cam.position.copy(this.centers[index]).applyMatrix4(mirror.matrixWorld)
        mirror.getWorldQuaternion(cam.quaternion)
        cam.rotateY(Math.PI + (index === 0 ? -0.245 : 0.245))
        cam.rotateX(-0.115)
        this.buffer.viewport.set(256 * index, 0, 256, 144)
        this.buffer.scissor.copy(this.buffer.viewport)
        renderer.setRenderTarget(this.buffer)
        renderer.render(scene, cam)
        this.side = 1 - index
      }
    } finally {
      renderer.setRenderTarget(previous)
      renderer.shadowMap.autoUpdate = shadows
      bike.rider.visible = riderVisible
      bike.model.visible = modelVisible
    }
  }
}
