import * as T from 'three'
import { damp, type Settings } from './config'
import type { Atmosphere } from './atmosphere'

// Single resolve pass over the linear HDR scene. UI stays in DOM space.
// Opposite depth samples cancel most of the response on sloping surfaces.
const fragmentShader = `
varying vec2 st;
uniform sampler2D colorBuffer,depthBuffer;
uniform vec2 pixel, planes;
uniform vec3 solar, surfaceNormal;
uniform mat4 projection, unproject;
uniform float wet;
uniform bool reduced;
uniform float aperture, focus, exposure, shutter;
float distanceAt(vec2 p){
 float d=texture2D(depthBuffer,p).r;
 return planes.x/(1.-d*(1.-planes.x/planes.y));
}
// Screen-space ray march from wet asphalt. Only pavement writes a mask
// into the HDR alpha channel. The environment probe fills offscreen gaps.
vec3 reflection(vec3 base,float z,float mask){
 vec4 ray=unproject*vec4(st*2.-1.,1.,1.);
 vec3 start=ray.xyz*(-z/ray.z);
 vec3 direction=reflect(normalize(start),surfaceNormal);
 float strength=pow(1.-abs(dot(normalize(start),surfaceNormal)),2.);
 float stepSize=.12+z*.018;
 vec3 result=base;
 for(int i=0;i<15;i++){
  vec3 at=start+direction*stepSize;
  vec4 samplePoint=projection*vec4(at,1.);
  vec2 uv=samplePoint.xy/samplePoint.w*.5+.5;
  if(samplePoint.w<=0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))break;
  float depth=distanceAt(uv);
  float delta=-at.z-depth;
  if(delta>=0. && delta<.35+stepSize*.34 && texture2D(colorBuffer,uv).a>.96){
    vec2 edge=smoothstep(vec2(0.),vec2(.09),min(uv,1.-uv));
    vec3 other=textureLod(colorBuffer,uv,1.+(1.-mask)*1.8).rgb;
    result=mix(base,other,edge.x*edge.y*mask*(.18+.73*strength));
    break;
  }
  stepSize=stepSize*1.31+.082;
 }
 return result;
}
float horizon(vec2 p,float z,float r){
 float dz=z-distanceAt(p);
 return clamp(dz/r,-1.,1.)*(1.-smoothstep(.12,.48,abs(dz)));
}
float obscurance(float z){
 float result=0.;
 float size=clamp(.114/(pixel.y*z),4.,27.);
 vec2 dir=vec2(.798,.602);
 for(int i=0;i<4;i++){
  float f=(float(i)+1.)/4.;
  vec2 delta=dir*pixel*size*f;
  float r=max(.012,f*z*size*pixel.y);
  float near=horizon(st+delta,z,r)+horizon(st-delta,z,r);
  result+=max(0.,near-.085);
  dir=mat2(.362,.932,-.932,.362)*dir;
 }
 return 1.-min(.48,result*.1395)*(1.-smoothstep(10.,27.,z));
}
vec3 film(vec3 x){
 // Rational filmic shoulder in a slightly desaturated working space.
 vec3 w=mix(x,vec3(dot(x,vec3(.22,.67,.11))),.085);
 vec3 f=clamp((w*(2.51*w+.03))/(w*(2.43*w+.59)+.14),0.,1.);
 return mix(vec3(dot(f,vec3(.22,.67,.11))),f,1.12);
}

void main(){
 float z=distanceAt(st);
 vec4 sampleColor=texture2D(colorBuffer,st);
 vec3 color=sampleColor.rgb;
 if(!reduced&&wet>.08&&z<38.&&sampleColor.a<.98)color=reflection(color,z,1.-sampleColor.a);
 vec3 a=texture2D(colorBuffer,st+pixel*vec2(-1.,0.)).rgb;
 vec3 b=texture2D(colorBuffer,st+pixel*vec2(1.,0.)).rgb;
 vec3 c=texture2D(colorBuffer,st+pixel*vec2(0.,-1.)).rgb;
 vec3 d=texture2D(colorBuffer,st+pixel*vec2(0.,1.)).rgb;
 vec3 local=(a+b+c+d)*.25;
 float contrast=abs(luminance(local)-luminance(color))/(.05+luminance(local));
 color=mix(color,local,.34*smoothstep(.18,.87,contrast)-.058);
 vec2 radial=st-.5;
 float coc=aperture*smoothstep(.09,.85,abs(1.-focus/max(.1,z)));
 if(coc>.01){
  vec3 blur=vec3(0.);
  vec2 dir=vec2(1.,0.);
  for(int i=0;i<12;i++){
   vec2 delta=dir*(.26+.062*float(i))*pixel*coc;
   blur+=textureLod(colorBuffer,st+delta,clamp(log2(1.+coc*.22),0.,3.)).rgb;
   dir=mat2(-.737,.676,-.676,-.737)*dir;
  }
  color=mix(color,blur/12.,smoothstep(.1,2.,coc));
 }
 if(shutter>.001 && z>1.){
  vec2 blur=radial*shutter*smoothstep(.12,.53,length(radial))*(1.-smoothstep(5.,44.,z));
  color=color*.52+.24*(texture2D(colorBuffer,st-blur).rgb+texture2D(colorBuffer,st+blur).rgb);
 }
 if(!reduced){
  if(z<27.)color*=obscurance(z);
  vec3 bright=textureLod(colorBuffer,st,3.).rgb*.63+textureLod(colorBuffer,st,5.).rgb*.37;
  color+=min(vec3(1.4),max(bright-.62,vec3(0.)))*.105;
  if(solar.z>.001){
   float visible=0.;
   vec2 ray=solar.xy-st;
   float halo=length(ray*vec2(pixel.y/pixel.x,1.));
   for(int i=0;i<9;i++){
     float t=(float(i)+1.)/9.;
     visible+=smoothstep(750.,1650.,distanceAt(st+ray*t));
   }
   color+=vec3(1.,.56,.28)*solar.z*(visible/9.)*(.32*exp(-halo*9.)+.46*exp(-halo*48.));
  }
 }
 float shade=1.-.29*dot(radial,radial);
 color=max(vec3(0.),color*exposure*shade);
 color=film(color);
 color+=vec3(.003,.006,.01)*(1.-smoothstep(.015,.23,luminance(color)));
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
}`
export class Film {
  buffer?: T.WebGLRenderTarget
  quad = new T.Scene()
  ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  size = new T.Vector2()
  point = new T.Vector3()
  exposure = 1
  reduced = false
  uniforms = {
    colorBuffer: { value: null as T.Texture | null },
    depthBuffer: { value: null as T.Texture | null },
    wet: { value: 0 },
    reduced: { value: false },
    projection: { value: new T.Matrix4() },
    unproject: { value: new T.Matrix4() },
    surfaceNormal: { value: new T.Vector3() },
    solar: { value: new T.Vector3() },
    pixel: { value: new T.Vector2() },
    planes: { value: new T.Vector2() },
    aperture: { value: 0 },
    focus: { value: 0 },
    exposure: { value: 1 },
    shutter: { value: 0 },
  }
  available: boolean
  constructor(
    public renderer: T.WebGLRenderer,
    public c: Settings,
  ) {
    this.available = renderer.extensions.has('EXT_color_buffer_float')
    const material = new T.ShaderMaterial({
      uniforms: this.uniforms,
      fragmentShader,
      vertexShader: 'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    })
    this.quad.add(new T.Mesh(new T.PlaneGeometry(2, 2), material))
  }
  draw(
    scene: T.Scene,
    cam: T.PerspectiveCamera,
    atm: Atmosphere,
    dt: number,
    focus: number,
    aperture: number,
    speed: number,
    road: T.Quaternion,
  ) {
    const r = this.renderer,
      output = r.getRenderTarget(),
      u = this.uniforms
    if (output) this.size.set(output.width, output.height)
    else r.getDrawingBufferSize(this.size)
    const { x: w, y: h } = this.size
    if (!this.available || this.c.quality < 2 || !this.c.film || w * h > 12500000) {
      if (!output && this.buffer) {
        this.buffer.dispose()
        this.buffer = undefined
      }
      r.render(scene, cam)
      return
    }
    // Supersampling and the resolve shader already filter the image. Avoid
    // doing a second multisampled HDR and depth resolve during large rides.
    const samples =
      this.c.quality >= 3 && (output ? w * h < 4800000 : w * h < 1650000 && !this.c.dynamic) ? 2 : 0
    // Keep the same shader program, exposure and edge filter as the full pass.
    // Skip mip generation, bloom, depth occlusion, rays and SSR on slow GPUs.
    const reduced = !output && this.reduced && aperture === 0
    u.reduced.value = reduced
    const mipmaps = !reduced
    if (
      this.buffer &&
      (this.buffer.samples !== samples || this.buffer.texture.generateMipmaps !== mipmaps)
    ) {
      this.buffer.dispose()
      this.buffer = undefined
    }
    if (!this.buffer) {
      this.buffer = new T.WebGLRenderTarget(w, h, {
        samples,
        type: T.HalfFloatType,
        depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType),
        generateMipmaps: mipmaps,
        minFilter: reduced ? T.LinearFilter : T.LinearMipmapLinearFilter,
      })
    }
    this.buffer.setSize(w, h)
    u.colorBuffer.value = this.buffer.texture
    u.depthBuffer.value = this.buffer.depthTexture
    u.planes.value.set(cam.near, cam.far)
    u.projection.value.copy(cam.projectionMatrix)
    u.unproject.value.copy(cam.projectionMatrixInverse)
    u.wet.value = atm.wet
    cam.updateMatrixWorld()
    u.surfaceNormal.value.set(0, 1, 0).applyQuaternion(road).transformDirection(cam.matrixWorldInverse)
    u.pixel.value.set(1 / w, 1 / h)
    u.aperture.value = aperture * h * 0.014
    u.focus.value = focus
    u.shutter.value = this.c.blur * speed * 0.00029
    this.exposure = damp(
      this.exposure,
      0.72 + 0.32 * atm.clouds + 0.44 * (1 - atm.u.daylight.value),
      2,
      dt,
    )
    u.exposure.value = r.toneMappingExposure * this.exposure
    try {
      atm.world.writeRoadMask.value = 1
      r.setRenderTarget(this.buffer)
      r.render(scene, cam)
      this.point.copy(cam.position).addScaledVector(atm.sun, 4000).project(cam)
      const p = this.point
      u.solar.value.set(
        p.x * 0.5 + 0.5,
        p.y * 0.5 + 0.5,
        p.z < 1 && Math.abs(p.x) < 1.08 && Math.abs(p.y) < 1.08
          ? atm.u.daylight.value * (1 - atm.clouds)
          : 0,
      )
      r.setRenderTarget(output)
      r.info.autoReset = false
      r.render(this.quad, this.ortho)
    } finally {
      atm.world.writeRoadMask.value = 0
      r.info.autoReset = true
      r.setRenderTarget(output)
    }
  }
}
