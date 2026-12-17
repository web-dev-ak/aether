import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { bikes } from './config'
import { finishBike, markRail, wheelMask } from './finishes'
const motorcycleIds = new Set(bikes.map((bike) => bike.id))
export class Assets {
  surfaceWater = new T.Uniform(0)
  atlasResidue = new T.Uniform(new T.Vector2())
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
      'viaduct',
      'guardrail',
      'lamp',
      'chalet',
      'chevron',
      'gallery',
    ]
    const tex = [
      'asphalt',
      'pavement',
      'normal',
      'rough',
      'grass',
      'rock',
      'quarry-Diffuse',
      'quarry-nor_gl',
      'gravel',
      'spruce',
      'fir',
      'grass_medium_01',
      'island_tree_01',
      'bark',
      'bark-nor',
      'massif',
      'colorado',
      'big-sur',
      'spiti',
      'agumbe',
      'gneiss',
      'gneiss-nor',
      'dusk',
      'day',
    ]
    const ready = () => report(++i / (list.length + tex.length))
    await Promise.all([
      ...list.map(async (name) => {
        const { scene } = await loader.loadAsync('/assets/' + name + '.glb')
        const motorcycle = motorcycleIds.has(name)
        this.models[name] = scene
        scene.updateMatrixWorld()
        scene.traverse((obj) => {
          if (obj instanceof T.Mesh) {
            // GLTFLoader shares e.g. alloy across the frame and both wheels.
            // A wheel needs its own mask even on bikes without custom paint.
            if (wheelMask(obj) !== 2) obj.material = obj.material.clone()
            if (name === 'guardrail') markRail(obj.material)
            obj.castShadow = true
            obj.receiveShadow = true
            const m = obj.material as T.MeshStandardMaterial
            if (m.name === 'shield') {
              // Thin smoke-tinted polycarbonate. No expensive scene transmission pass.
              obj.castShadow = false
              obj.material = new T.MeshPhysicalMaterial({
                name: m.name,
                color: 0x68788a,
                roughness: 0.12,
                clearcoat: 1,
                clearcoatRoughness: 0.07,
                envMapIntensity: 0.6,
                transparent: true,
                opacity: 0.32,
                depthWrite: false,
              })
            }
            if (m.name === 'paint' || m.name === 'glass' || m.name === 'accent') {
              const p = new T.MeshPhysicalMaterial({
                color: m.color,
                roughness: m.roughness,
                metalness: m.metalness,
                vertexColors: m.vertexColors,
                clearcoat: 0.82,
                clearcoatRoughness: 0.11,
                envMapIntensity: 0.61,
              })
              p.name = m.name
              obj.material = p
            }
            if (motorcycle) {
              const surface = obj.material as T.MeshStandardMaterial
              if (surface.name === 'paint') {
                surface.metalness = 0.28
                surface.roughness = 0.24
                surface.envMapIntensity = 0.87
              }
              if (surface.name === 'metal') surface.roughness = 0.36
              if (surface.name === 'brake') surface.color.set(0xd1110a)
              finishBike(obj, this.surfaceWater, name === 'atlas' ? this.atlasResidue : undefined)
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
        } else if (['massif', 'colorado', 'big-sur', 'spiti', 'agumbe'].includes(name)) {
          m.colorSpace = T.NoColorSpace
          m.wrapS = m.wrapT = T.MirroredRepeatWrapping
          if (name === 'big-sur') m.wrapS = T.ClampToEdgeWrapping
          m.generateMipmaps = false
          m.flipY = false
          m.minFilter = T.LinearFilter
        } else {
          m.colorSpace = [
            'normal',
            'rough',
            'pavement',
            'quarry-nor_gl',
            'gneiss-nor',
            'bark-nor',
          ].includes(name)
            ? T.NoColorSpace
            : T.SRGBColorSpace
          if (!['spruce', 'fir', 'grass_medium_01', 'island_tree_01'].includes(name))
            m.wrapS = m.wrapT = T.RepeatWrapping
          if (name === 'bark' || name === 'bark-nor') m.wrapS = m.wrapT = T.MirroredRepeatWrapping
          m.anisotropy = Math.min(name === 'spruce' ? 2 : 4, renderer.capabilities.getMaxAnisotropy())
        }
        this.textures[name] = m
        ready()
      }),
    ])
  }
}
