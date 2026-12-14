import * as T from 'three'
import type { Assets } from './assets'

// A second, cached shadow frustum for the forest. The small live shadow map
// remains dedicated to moving objects, barriers and the rider. Reuse the
// same atlas windows as the visible branches for the light's depth pass.
export class Canopy {
  private sun = new T.Vector3()
  private axis = new T.Vector3()
  private centre = new T.Vector3(Infinity, 0, 0)
  private revision = -1
  private origin = NaN
  private camera = new T.OrthographicCamera(-156, 156, 156, -156, 0.5, 820)
  private buffer: T.WebGLRenderTarget
  private material: T.ShaderMaterial
  private matrix = { value: new T.Matrix4() }
  private opacity = { value: 0 }
  constructor(assets: Assets) {
    const size = 1536
    const depth = new T.DepthTexture(size, size, T.UnsignedIntType)
    depth.compareFunction = T.LessEqualCompare
    depth.minFilter = depth.magFilter = T.LinearFilter
    this.buffer = new T.WebGLRenderTarget(size, size, { depthTexture: depth, format: T.RedFormat })
    this.camera.layers.set(3)
    this.material = new T.ShaderMaterial({
      uniforms: {
        fir: { value: assets.textures.spruce },
        leaves: { value: assets.textures.island_tree_01 },
      },
      side: T.DoubleSide,
      colorWrite: false,
      vertexShader: `
        attribute vec2 crop;
        varying vec3 atlas;
        void main(){
          atlas=vec3(mix(crop.x,crop.y,uv.x),uv.y,step(.5,crop.y-crop.x));
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform sampler2D fir,leaves;
        varying vec3 atlas;
        void main(){
          float coverage=atlas.z>.5?texture2D(leaves,atlas.xy).a:texture2D(fir,atlas.xy).a;
          if(coverage<.28)discard;
          gl_FragColor=vec4(1.);
        }`,
    })
  }
  private riders = new WeakSet<T.Material>()
  vehicle(mat: T.Material) {
    if (!(mat instanceof T.MeshStandardMaterial) || mat.transparent || this.riders.has(mat)) return
    this.riders.add(mat)
    this.receive(mat, false, true)
  }
  receive(mat: T.Material, foliage = false, vehicle = false) {
    const base = mat.onBeforeCompile
    const key = mat.customProgramCacheKey()
    mat.customProgramCacheKey = () => key + (vehicle ? '-rider-canopy' : '-canopy')
    mat.onBeforeCompile = (s, r) => {
      base.call(mat, s, r)
      Object.assign(s.uniforms, {
        woodland: { value: this.buffer.depthTexture },
        sunView: this.matrix,
        shade: this.opacity,
      })
      s.vertexShader =
        'uniform mat4 sunView; varying vec3 groveCoord;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          `
          #include <project_vertex>
          vec4 canopyPoint=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          canopyPoint=instanceMatrix*canopyPoint;
          #endif
          groveCoord=(sunView*modelMatrix*canopyPoint).xyz*.5+.5;
        `,
        )
      s.fragmentShader =
        'uniform highp sampler2DShadow woodland; uniform float shade; varying vec3 groveCoord;\n' +
        s.fragmentShader.replace(
          vehicle ? '#include <lights_fragment_end>' : '#include <opaque_fragment>',
          `
          ${vehicle ? '#include <lights_fragment_end>' : ''}
          {
          vec3 q=groveCoord;
          vec2 bounds=abs(q.xy-.5);
          float factor=shade*(1.-smoothstep(.34,.48,max(bounds.x,bounds.y)));
          if(factor>.001){
            q.z-=${foliage ? '.00185' : '.00021'};
            vec2 d=vec2(.00043,.00024);
            float light=.25*(texture(woodland,q+vec3(d,0.))+texture(woodland,q-vec3(d,0.))+
              texture(woodland,q+vec3(-d.y,d.x,0.))+texture(woodland,q+vec3(d.y,-d.x,0.)));
            ${
              vehicle
                ? `
              float occluded=factor*(1.-light);
              reflectedLight.directDiffuse*=1.-.96*occluded;
              reflectedLight.directSpecular*=1.-.96*occluded;
              reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.61,.73,.89),occluded);
              reflectedLight.indirectSpecular*=1.-.33*occluded;
              #ifdef USE_CLEARCOAT
                clearcoatSpecularDirect*=1.-.96*occluded;
              #endif
            `
                : 'outgoingLight*=mix(vec3(1.),vec3(.225,.329,.493),factor*(1.-light));'
            }
          }
          }
          ${vehicle ? '' : '#include <opaque_fragment>'}`,
        )
    }
  }
  draw(
    r: T.WebGLRenderer,
    scene: T.Scene,
    eye: T.Vector3,
    sun: T.Vector3,
    origin: number,
    revision: number,
    opacity: number,
    reduced = false,
  ) {
    this.opacity.value = opacity
    // WebGL validates comparison samplers even when a fragment branch is
    // disabled. Allocate a valid one-pixel depth texture on a cold start
    // with shadows off or after dark, then grow it on first use.
    if (opacity < 0.001) {
      if (Number.isNaN(this.origin) && this.buffer.width !== 1) {
        this.buffer.setSize(1, 1)
        r.initRenderTarget(this.buffer)
      }
      return
    }
    if (this.buffer.width === 1) this.buffer.setSize(1536, 1536)
    // A rebase changes local coordinates, not the patch of forest already
    // captured. Carry that projection across without resampling the shadow.
    const cam = this.camera
    if (Number.isFinite(this.origin) && this.origin !== origin) {
      const shift = origin - this.origin
      this.centre.z += shift
      cam.position.z += shift
      cam.updateMatrixWorld()
      this.matrix.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
      this.origin = origin
    }
    // Only the static forest can wait longer. At 48 m the inner 106 m
    // radius of the map still covers at least 58 m around the rider.
    if (
      this.origin === origin &&
      revision === this.revision &&
      eye.distanceToSquared(this.centre) < (reduced ? 48 : 36) ** 2 &&
      this.sun.dot(sun) > 0.99999
    )
      return
    this.centre.copy(eye)
    this.sun.copy(sun)
    this.origin = origin
    this.revision = revision
    // Snap on the same absolute light-space lattice as the moving shadows.
    cam.position.copy(eye).addScaledVector(sun, 410)
    cam.lookAt(eye)
    cam.updateMatrixWorld()
    const pitch = 312 / this.buffer.width
    const axis = this.axis
    for (const i of [0, 1]) {
      axis.setFromMatrixColumn(cam.matrixWorld, i)
      const pos = axis.dot(cam.position) - axis.z * origin
      cam.position.addScaledVector(axis, Math.round(pos / pitch) * pitch - pos)
    }
    cam.updateMatrixWorld()
    this.matrix.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    const previous = r.getRenderTarget(),
      shadows = r.shadowMap.autoUpdate,
      override = scene.overrideMaterial
    try {
      r.shadowMap.autoUpdate = false
      scene.overrideMaterial = this.material
      r.setRenderTarget(this.buffer)
      r.render(scene, cam)
      return true
    } finally {
      r.setRenderTarget(previous)
      scene.overrideMaterial = override
      r.shadowMap.autoUpdate = shadows
    }
  }
}
