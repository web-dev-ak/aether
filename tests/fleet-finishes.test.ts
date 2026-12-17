import { expect, test, vi } from 'vitest'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { Assets } from '../src/assets'
import { bikes } from '../src/config'

test('the whole fleet gets close-up finishes without applying bike treatment to scenery', async () => {
  const geometry = new T.BoxGeometry()
  const models = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async () => {
    const scene = new T.Group()
    for (const part of ['paint', 'metal', 'rubber', 'brake']) {
      const material = new T.MeshStandardMaterial({ name: part, roughness: 0.5 })
      scene.add(new T.Mesh(geometry, material))
    }
    return { scene } as Awaited<ReturnType<GLTFLoader['loadAsync']>>
  })
  const textures = vi.spyOn(T.TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new T.Texture())
  const skies = vi.spyOn(HDRLoader.prototype, 'loadAsync').mockImplementation(async () => new T.DataTexture())
  try {
    const assets = new Assets()
    const renderer = { capabilities: { getMaxAnisotropy: () => 4 } } as unknown as T.WebGLRenderer
    await assets.load(renderer, () => {})
    const materials = (id: string) =>
      assets.models[id].children.map((mesh) => (mesh as T.Mesh).material as T.MeshStandardMaterial)
    for (const bike of bikes) {
      const [paint, metal, rubber, brake] = materials(bike.id)
      const residue = bike.id === 'atlas' ? 'trail-' : ''
      expect(paint.customProgramCacheKey()).toBe(residue + 'lacquer')
      expect(metal.customProgramCacheKey()).toBe(residue + 'brushed')
      expect(rubber.customProgramCacheKey()).toBe(residue + 'textured')
      expect(brake.emissive.equals(brake.color)).toBe(true)
    }
    expect(materials('chalet')[1].roughness).toBe(0.5)
    expect(materials('chalet')[1].customProgramCacheKey()).not.toBe('brushed')
  } finally {
    geometry.dispose()
    models.mockRestore()
    textures.mockRestore()
    skies.mockRestore()
  }
})
