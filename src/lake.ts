import * as T from 'three'
import { aerialLight } from './air'
import type { Range } from './range'

const fragmentShader =
  aerialLight +
  `
varying vec3 world;
uniform sampler2D reflection,weather;
uniform mat4 reflectedView;
uniform vec3 sun,fog;
uniform float daylight,clock,storm,stationOffset,wind,veil,coast;
uniform float ridge;
void main(){
 vec3 v=world-cameraPosition;
 float dist=length(v);
 vec3 d=v/dist;
 vec4 coord=reflectedView*vec4(world,1.);
 vec2 uv=coord.xy/coord.w*.5+.5;
 // Three independent trains of short waves. Each wavelength divides the
 // world repeat, and subpixel ripples die away instead of sparkling.
 vec2 p=world.xz-vec2(0.,stationOffset);
 float t=clock*.023;
 vec2 a=texture2D(weather,p*vec2(.009765625,.0234375)+vec2(t,-t)*.64).rg;
 vec2 b=texture2D(weather,p.yx*vec2(.03125,.005859375)-vec2(t*.52,t*.38)).rg;
 vec2 c=texture2D(weather,p*vec2(.001953125,.0078125)+vec2(t*.2,t*.26)).rg;
 vec2 r=(a-b)*(1.-smoothstep(12.,145.,dist))+(c-.5)*.96;
 float breeze=.42+.53*wind+.38*storm;
 r*=breeze*(1.-.91*smoothstep(65.,620.,dist));
 if(coast>.001){
   vec2 swell=texture2D(weather,p*vec2(.0078125,.001953125)+vec2(t*.77,-t*.12)).rg-.5;
   vec2 cap=texture2D(weather,p*vec2(.078125,.01953125)+swell*.08+vec2(t,0.)).rg-.5;
   r+=coast*(swell*1.3+cap*.73*(1.-smoothstep(120.,390.,dist)))*(1.-smoothstep(160.,1500.,dist));
 }
 vec3 n=normalize(vec3(r.x*.062,1.,r.y*.054));
 vec3 ray=reflect(d,n);
 float fresnel=pow(1.-clamp(dot(-d,n),0.,1.),4.);
 vec3 deep=mix(vec3(.012,.066,.084),vec3(.022,.239,.246),smoothstep(.0,.42,-d.y));
 deep*=.026+daylight*(1.-.71*storm);
 vec2 displacement=r*vec2(.022,.031);
 vec3 reflectedColor=texture2D(reflection,clamp(uv+displacement,.001,.999)).rgb;
 vec3 water=mix(deep,reflectedColor*vec3(.76,.89,.96),.175+.725*fresnel);
 water=mix(water,mix(deep*vec3(1.,.83,1.17),reflectedColor,.16+.66*fresnel),coast*.84);
 if(ridge>.0){
   vec2 current=texture2D(weather,p*vec2(.03125,.0078125)+vec2(0.,t*.77)).rg;
   vec3 silt=mix(vec3(.047,.133,.142),vec3(.189,.335,.291),current.g);
   water=mix(water,mix(silt*(.028+daylight*(1.-.67*storm)),reflectedColor,.17+.36*fresnel),ridge);
 }
 float spec=max(dot(ray,sun),0.);
 water+=vec3(1.,.748,.442)*(pow(spec,2600.)*11.+pow(spec,64.)*.17)*daylight*(1.-storm);
 // Reflection already includes the air above the far shore.
 gl_FragColor=vec4(mix(water,atmosphereAt(water,world,vec2(0.,.45),0.),1.-.75*fresnel),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`
export class Lake extends T.Mesh<T.PlaneGeometry, T.ShaderMaterial> {
  // Sharing the actual view-projection matrix also keeps a cached frame
  // registered to the surface while steering or rebasing the renderer.
  private camera = new T.PerspectiveCamera()
  private vp = new T.Matrix4()
  private last = -Infinity
  private previousEye = new T.Quaternion()
  private origin = NaN
  private eye?: T.Camera
  private visibility?: WebGLQuery
  private measuring = false
  private hiddenByTerrain = false
  private lastMeasure = -Infinity
  private image = new T.WebGLRenderTarget(640, 360, { type: T.HalfFloatType })
  constructor(
    u: Record<string, T.IUniform>,
    private peaks?: Range,
  ) {
    super(
      new T.PlaneGeometry(11200, 11200, 16, 16),
      new T.ShaderMaterial({
        uniforms: { ...u },
        vertexShader: `varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
        fragmentShader,
      }),
    )
    this.material.uniforms.reflection = { value: this.image.texture }
    this.material.uniforms.reflectedView = { value: this.vp }
    this.rotation.x = -Math.PI / 2
    this.renderOrder = 9
    // The main water draw follows the opaque terrain. Ask the GPU whether
    // any samples survived depth testing, without a readback or extra draw.
    // Only the player's view can affect the result, never the rear mirror.
    this.onBeforeRender = (renderer, _, camera) => {
      if (camera !== this.eye || this.visibility) return
      const gl = renderer.getContext() as WebGL2RenderingContext
      const query = gl.createQuery()
      if (!query) return
      this.visibility = query
      gl.beginQuery(gl.ANY_SAMPLES_PASSED, query)
      this.measuring = true
    }
    this.onAfterRender = (renderer) => {
      if (!this.measuring) return
      const gl = renderer.getContext() as WebGL2RenderingContext
      gl.endQuery(gl.ANY_SAMPLES_PASSED)
      this.measuring = false
    }
  }
  capture(
    r: T.WebGLRenderer,
    scene: T.Scene,
    eye: T.PerspectiveCamera,
    now: number,
    origin: number,
    low: boolean,
    snap: boolean,
    busy = false,
  ) {
    // Re-express the cached reflection in the new local frame. Preserve its
    // normal refresh cadence unless the eye actually jumped to a new place.
    const cam = this.camera
    if (!snap && Number.isFinite(this.origin) && this.origin !== origin) {
      const z = cam.position.z + (origin - this.origin)
      if ((cam.position.x - eye.position.x) ** 2 + (z - eye.position.z) ** 2 < 16 ** 2) {
        cam.position.z = z
        cam.updateMatrixWorld()
        this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
        this.origin = origin
      }
    }
    const changed =
      snap ||
      origin !== this.origin ||
      Math.abs(this.previousEye.dot(eye.quaternion)) <= (low ? 0.995 : 0.999)
    this.eye = undefined
    if (changed) this.hiddenByTerrain = false
    if (this.visibility) {
      const gl = r.getContext() as WebGL2RenderingContext
      // A pending result never blocks submission. Camera cuts invalidate it.
      if (changed || gl.getQueryParameter(this.visibility, gl.QUERY_RESULT_AVAILABLE)) {
        if (!changed) this.hiddenByTerrain = !gl.getQueryParameter(this.visibility, gl.QUERY_RESULT)
        gl.deleteQuery(this.visibility)
        this.visibility = undefined
      }
    }
    if (!this.visibility && now - this.lastMeasure >= (low ? 80 : 40)) {
      this.eye = eye
      this.lastMeasure = now
    }
    // Give visible reflections a bounded refresh interval even at the floor.
    // Hidden water can wait for the next non-blocking visibility result.
    const period = this.hiddenByTerrain ? (low ? 220 : 160) : low ? 90 : 45
    if (!changed && now - this.last < period + (busy ? 22 : 0)) return false
    cam.copy(eye, false)
    this.previousEye.copy(eye.quaternion)
    cam.layers.set(low ? 4 : 2)
    this.image.setSize(low ? 320 : 640, low ? 180 : 360)
    cam.position.y = 2 * this.position.y - eye.position.y
    cam.quaternion.x *= -1
    cam.quaternion.z *= -1
    cam.clearViewOffset()
    cam.near = 0.5
    cam.fov = Math.min(145, cam.fov * 1.16 + 4)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    const terrain = this.peaks?.batch.geometry
    const previous = r.getRenderTarget(),
      shadows = r.shadowMap.autoUpdate
    try {
      // The rippled reflection is at most 640 × 360. Keep the main
      // survey and shading, sampling every second vertex as in mirrors.
      if (this.peaks) this.peaks.batch.geometry = this.peaks.coarse
      r.shadowMap.autoUpdate = false
      r.setRenderTarget(this.image)
      r.render(scene, cam)
      this.last = now
      this.origin = origin
      return true
    } finally {
      if (this.peaks && terrain) this.peaks.batch.geometry = terrain
      r.setRenderTarget(previous)
      r.shadowMap.autoUpdate = shadows
    }
  }
}
