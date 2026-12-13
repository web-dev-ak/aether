import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { bikes } from './config'
export class Assets {
  textures: Record<string, T.Texture> = {}
  models: Record<string, T.Group> = {}
  async load(renderer: T.WebGLRenderer, report: (t: number) => void) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const textureLoader = new T.TextureLoader(),
      hdri = new HDRLoader()
    let i = 0
    const list = [
      ...bikes.map((b) => b.id),
      'rider',
      'chainlink',
      'bridge',
      'guardrail',
      'lamp',
      'chalet',
      'chevron',
      'gallery',
    ]
    const tex = [
      'asphalt',
      'normal',
      'rough',
      'grass',
      'rock',
      'quarry-Diffuse',
      'quarry-nor_gl',
      'gravel',
      'spruce',
      'grass_medium_01',
      'island_tree_01',
      'lago_disola',
      'alps_field',
      'dusk',
      'day',
    ]
    const ready = () => report(++i / (list.length + tex.length))
    await Promise.all([
      ...list.map(async (name) => {
        const { scene } = await loader.loadAsync('/assets/' + name + '.glb')
        this.models[name] = scene
        scene.traverse((obj) => {
          if (obj instanceof T.Mesh) {
            obj.castShadow = true
            obj.receiveShadow = true
            const m = obj.material as T.MeshStandardMaterial
            if (m.name === 'paint' || m.name === 'glass' || m.name === 'accent') {
              const p = new T.MeshPhysicalMaterial({
                color: m.color,
                roughness: m.roughness,
                metalness: m.metalness,
                clearcoat: 0.82,
                clearcoatRoughness: 0.11,
                envMapIntensity: 0.61,
              })
              p.name = m.name
              obj.material = p
            }
            if (m.name === 'led' || m.name === 'brake' || m.name === 'amber') m.emissive.copy(m.color)
          }
        })
        ready()
      }),
      ...tex.map(async (name) => {
        const sky = name === 'day' || name === 'dusk'
        const m = sky
          ? await hdri.loadAsync('/assets/' + name + '.hdr')
          : await textureLoader.loadAsync('/assets/' + name + '.webp')
        if (sky) {
          m.mapping = T.EquirectangularReflectionMapping
          m.wrapS = T.RepeatWrapping
        } else if (name === 'lago_disola' || name === 'alps_field') {
          m.colorSpace = T.NoColorSpace
          m.wrapS = T.RepeatWrapping
        } else {
          m.colorSpace = ['normal', 'rough', 'quarry-nor_gl'].includes(name)
            ? T.NoColorSpace
            : T.SRGBColorSpace
          if (!['spruce', 'grass_medium_01', 'island_tree_01'].includes(name))
            m.wrapS = m.wrapT = T.RepeatWrapping
          m.anisotropy = Math.min(name === 'spruce' ? 2 : 4, renderer.capabilities.getMaxAnisotropy())
        }
        this.textures[name] = m
        ready()
      }),
    ])
  }
}
