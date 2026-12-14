import * as T from 'three'
import type { Atmosphere } from './atmosphere'
import type { Film } from './film'

// Benchmark only. Use the live lighting, environment and output path in
// isolation from road color, fog, clouds projected on the land and trees.
export function lightStudy(atm: Atmosphere, film: Film, renderer: T.WebGLRenderer) {
  const scene = new T.Scene()
  scene.environment = atm.scene.environment
  scene.environmentIntensity = atm.scene.environmentIntensity
  scene.background = new T.Color(0.075, 0.075, 0.075)
  const camera = new T.PerspectiveCamera(28, 16 / 9, 0.05, 100)
  camera.position.set(0, 2.5, 5.3)
  camera.lookAt(0, 0.45, 0)
  const sun = atm.key.clone()
  sun.position.copy(atm.sun).multiplyScalar(70)
  sun.target.position.set(0, 0, 0)
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 })
  sun.shadow.camera.updateProjectionMatrix()
  scene.add(sun, sun.target, atm.fill.clone())
  const add = (g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number) => {
    const obj = new T.Mesh(g, m)
    obj.position.set(x, y, z)
    obj.receiveShadow = obj.castShadow = true
    scene.add(obj)
    return obj
  }
  const matte = (n: number) => new T.MeshStandardMaterial({ color: new T.Color(n, n, n), roughness: 1 })
  add(new T.BoxGeometry(12, 0.1, 7), matte(0.12), 0, -0.05, 0)
  const t = atm.world.assets.textures
  const materials = [
    new T.MeshStandardMaterial({ metalness: 1, roughness: 0.045 }),
    matte(0.18),
    new T.MeshPhysicalMaterial({
      color: 0xaf170d,
      metalness: 0.32,
      roughness: 0.28,
      clearcoat: 1,
      clearcoatRoughness: 0.11,
    }),
    new T.MeshPhysicalMaterial({ color: 0x262a34, roughness: 0.92, sheen: 0.65, sheenColor: 0xadb6c3 }),
  ]
  materials.forEach((m, i) => add(new T.SphereGeometry(0.48, 64, 40), m, (i - 1.5) * 1.13, 0.48, 0))
  // Flat linear reflectance steps, then the actual road scan.
  ;[0.03, 0.09, 0.18, 0.36, 0.8].forEach((n, i) =>
    add(new T.BoxGeometry(0.51, 0.02, 0.69), matte(n), -1.72 + i * 0.54, 0.01, 1.18),
  )
  add(
    new T.BoxGeometry(1.26, 0.02, 0.69),
    new T.MeshStandardMaterial({ map: t.asphalt, normalMap: t.normal, roughnessMap: t.rough }),
    1.39,
    0.01,
    1.18,
  )
  const saved = film.exposure
  try {
    film.draw(scene, camera, atm, 20, 5, 0, 0, new T.Quaternion(), 0)
    const cards = [0.03, 0.09, 0.18, 0.36, 0.8].map((_, i) => {
      const p = new T.Vector3(-1.72 + i * 0.54, 0.02, 1.18).project(camera)
      return [(p.x + 1) * 0.5, (1 - p.y) * 0.5]
    })
    return {
      image: renderer.domElement.toDataURL('image/png'),
      cards,
      exposure: film.exposure,
      spaces: [t.asphalt, t.normal, t.rough, t.pavement].map((map) => map.colorSpace),
    }
  } finally {
    film.exposure = saved
    sun.shadow.dispose()
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
  }
}
