import * as T from 'three'
import type { Machine } from './machine'
import type { Range } from './range'

// Separate from the main camera, lake reflection and canopy depth passes.
export const rearViewLayer = 5

// One atlas, one physical viewpoint per mirror. Stagger refreshes to avoid
// submitting two extra views on every reflection frame.
export class Mirrors {
  cameras = [0, 1].map(() => {
    const camera = new T.PerspectiveCamera(37, 1.8, 0.055, 6000)
    camera.layers.set(rearViewLayer)
    return camera
  })
  centers = [new T.Vector3(), new T.Vector3()]
  private side = 0
  buffer = new T.WebGLRenderTarget(512, 144, { type: T.HalfFloatType })
  glass = new T.MeshBasicMaterial({ name: 'liveMirror', map: this.buffer.texture, color: 0xe7f1fc })
  last = -Infinity
  private next = -Infinity
  current?: T.Mesh
  fallback?: T.Material | T.Material[]
  private revealed: T.Mesh[] = []
  constructor(
    private peaks?: Range,
    private firReach?: T.IUniform<number>,
  ) {}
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
    if (!mirror) return
    const first = this.last === -Infinity
    // Keep a running deadline. Measuring from the last actual draw loses a
    // refresh every few frames on displays whose rate isn't a multiple of 60.
    // Defer a clash with a lake or canopy pass once, without a catch-up burst.
    const interval = reduced ? 80 : 1000 / 30
    if (
      !first &&
      (now - this.last < interval * 0.6 ||
        (now < this.next + (busy ? 9 : -1) && now - this.last < interval * 1.5))
    )
      return
    this.next = first || now - this.next >= interval ? now + interval : this.next + interval
    this.last = now
    mirror.updateWorldMatrix(true, false)
    const terrain = this.peaks?.batch.geometry
    const reach = this.firReach?.value
    const previous = renderer.getRenderTarget(),
      shadows = renderer.shadowMap.autoUpdate
    try {
      // Reveal the same skinned upper arms that the cockpit hides to avoid
      // clipping the eye. The rider group still honours the hide-rider switch.
      if (bike.rider.visible) {
        for (const part of bike.pilot.reflected) {
          if (part.visible) continue
          this.revealed.push(part)
          part.visible = true
        }
      }
      if (this.peaks) this.peaks.batch.geometry = this.peaks.coarse
      // The broad tree cards take over from high-detail 3D needles.
      if (this.firReach) this.firReach.value = 0
      renderer.shadowMap.autoUpdate = false
      this.buffer.scissorTest = true
      // Both halves must be valid before showing a newly selected bike.
      for (let i = 0; i < (first ? 2 : 1); i++) {
        const index = this.side
        const cam = this.cameras[index]
        cam.position.copy(this.centers[index]).applyMatrix4(mirror.matrixWorld)
        mirror.getWorldQuaternion(cam.quaternion)
        cam.rotateY(Math.PI + (index === 0 ? -0.29 : 0.29))
        cam.rotateX(-0.09)
        this.buffer.viewport.set(256 * index, 0, 256, 144)
        this.buffer.scissor.copy(this.buffer.viewport)
        renderer.setRenderTarget(this.buffer)
        renderer.render(scene, cam)
        this.side = 1 - index
      }
    } finally {
      renderer.setRenderTarget(previous)
      renderer.shadowMap.autoUpdate = shadows
      if (this.peaks && terrain) this.peaks.batch.geometry = terrain
      if (this.firReach && reach !== undefined) this.firReach.value = reach
      for (const part of this.revealed) part.visible = false
      this.revealed.length = 0
    }
  }
}
