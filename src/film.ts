import * as T from 'three'
import { damp, type Settings } from './config'
import type { Atmosphere } from './atmosphere'
import { WheelExposure, wheelExposure, type Wheels } from './wheel-exposure'
import { rollingRadius } from './physics'

// Single resolve pass over the linear HDR scene. UI stays in DOM space.
// Opposite depth samples cancel most of the response on sloping surfaces.
export const filmResolve = `
varying vec2 st;
uniform sampler2D colorBuffer,depthBuffer;
uniform vec2 pixel, planes;
uniform vec3 solar, surfaceNormal;
uniform mat4 projection, unproject;
uniform mat4 previousClip;
uniform vec4 contactShadowA,contactShadowB;
uniform vec3 contactSunOffset;
uniform float wet;
uniform bool reduced;
uniform float aperture, focus, exposure, shutter;
float distanceAt(vec2 p){
 float d=textureLod(depthBuffer,p,0.).r;
 return planes.x/(1.-d*(1.-planes.x/planes.y));
}
// Alpha is a material ID, not opacity. Fetch taps on the source texel grid
// rather than turning (for example) wheel + road into the foliage ID.
vec4 sceneTexel(vec2 uv) {
 ivec2 size=textureSize(colorBuffer,0);
 return texelFetch(colorBuffer,clamp(ivec2(floor(uv*vec2(size))),ivec2(0),size-1),0);
}
${wheelExposure}
// Road pixels in the moving contact shadow are still tagged as road. Do
// not reproject those pixels as though the shadow belonged to the scenery.
float distanceFromSpan(vec3 p,vec3 a,vec3 b){
 vec3 axis=b-a;
 return length(p-a-axis*clamp(dot(p-a,axis)/max(.012,dot(axis,axis)),0.,1.));
}
float sceneryResponse(vec3 here){
 if(contactShadowA.w<.5)return 1.;
 vec3 a=contactShadowA.xyz,b=contactShadowB.xyz;
 float contactDistance=distanceFromSpan(here,a,b);
 float shadow=distanceFromSpan(here,a+contactSunOffset,b+contactSunOffset);
 return smoothstep(.65,1.24,min(contactDistance,shadow+.18));
}
// Screen-space ray march from wet asphalt. Only pavement writes a mask
// below one in HDR alpha. The environment probe fills offscreen gaps.
vec3 reflection(vec3 base,vec3 start,vec3 roadNormal,float mask){
 float z=-start.z;
 vec3 direction=reflect(normalize(start),roadNormal);
 float strength=pow(1.-abs(dot(normalize(start),roadNormal)),2.);
 float stepSize=.15+z*.023;
 vec3 result=base;
 // Beyond the march, project the reflected direction into the distant
 // scenery. Keep the environment probe at the screen edges, in front of
 // the bike and wherever the reflected view would sample the road itself.
 float mip=1.05+(1.-mask)*1.68;
 if(mask>.07 && direction.z<-.05){
   vec4 farPoint=projection*vec4(direction,0.);
   vec2 sky=farPoint.xy/farPoint.w*.5+.5;
   vec2 edge=smoothstep(vec2(0.),vec2(.13),min(sky,1.-sky));
   // Filter visibility over the reflected footprint. One uncovered gap
   // between leaves must not flash a whole patch of sky onto the road.
   vec2 radius=pixel*vec2(1.8,1.3);
   vec4 depths=vec4(distanceAt(sky+radius),distanceAt(sky-radius),
     distanceAt(sky+vec2(radius.x,-radius.y)),distanceAt(sky+vec2(-radius.x,radius.y)));
   float weight=dot(smoothstep(vec4(z+9.),vec4(z+48.),depths),vec4(.25))*edge.x*edge.y;
   weight*=smoothstep(.07,.22,mask)*(1.-smoothstep(24.,38.,z));
   vec3 hills=textureLod(colorBuffer,sky,mip+1.05).rgb;
   result=mix(base,hills,weight*mask*strength*.73);
 }
 for(int i=0;i<15;i++){
  vec3 at=start+direction*stepSize;
  vec4 samplePoint=projection*vec4(at,1.);
  vec2 uv=samplePoint.xy/samplePoint.w*.5+.5;
  if(samplePoint.w<=0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))break;
  float delta=-at.z-distanceAt(uv);
  float limit=.25+stepSize*.35;
  if(delta>=0. && delta<limit && textureLod(colorBuffer,uv,0.).a>.98){
    // Bisect the crossing to keep the reflection from hopping between
    // successive march steps as the camera moves over a puddle.
    float lo=stepSize*.69,hi=stepSize;
    for(int j=0;j<3;j++){
      float mid=(lo+hi)*.5;
      vec3 q=start+direction*mid;
      vec4 projected=projection*vec4(q,1.);
      vec2 test=projected.xy/projected.w*.5+.5;
      if(-q.z>=distanceAt(test)&&textureLod(colorBuffer,test,0.).a>.98){
        hi=mid;
        uv=test;
      }else lo=mid;
    }
    vec2 edge=smoothstep(vec2(0.),vec2(.09),min(uv,1.-uv));
    float confidence=(1.-smoothstep(.44*limit,limit,delta))*(1.-smoothstep(26.,38.,z));
    confidence*=1.-smoothstep(8.,30.,hi)*.74;
    vec3 other=textureLod(colorBuffer,uv,mip+min(1.5,.055*hi)).rgb;
    result=mix(result,other,confidence*edge.x*edge.y*mask*(.18+.73*strength));
    break;
  }
  stepSize=stepSize*1.41+.082;
 }
 return result;
}
float horizon(vec2 p,float z,float r,bool onBike){
 float dz=z-distanceAt(p);
 // Sparse screen-space taps must not paint offset copies of the bike onto
 // the road, or paint the road onto the chassis. The tyres retain their
 // actual world-space contact shadows.
 if(abs(dz)>=.48 || vehicle(sceneTexel(p).a)!=onBike)return 0.;
 return clamp(dz/r,-1.,1.)*(1.-smoothstep(.12,.48,abs(dz)));
}
float obscurance(float z,bool onBike){
 float result=0.;
 float size=clamp(.114/(pixel.y*z),4.,27.);
 vec2 dir=vec2(.798,.602);
 for(int i=0;i<4;i++){
  float f=(float(i)+1.)/4.;
  vec2 delta=dir*pixel*size*f;
  float r=max(.012,f*z*size*pixel.y);
  float near=horizon(st+delta,z,r,onBike)+horizon(st-delta,z,r,onBike);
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
 vec4 sampleColor=sceneTexel(st);
 bool onBike=vehicle(sampleColor.a);
 vec3 color=sampleColor.rgb;
 if(!reduced){
 vec4 a=sceneTexel(st+pixel*vec2(-1.,0.));
 vec4 b=sceneTexel(st+pixel*vec2(1.,0.));
 vec4 c=sceneTexel(st+pixel*vec2(0.,-1.));
 vec4 d=sceneTexel(st+pixel*vec2(0.,1.));
 // Keep the local edge filter within the same surface side. Replacing a
 // rejected sample with the center preserves the original kernel energy.
 vec3 local=((vehicle(a.a)==onBike?a.rgb:color)+(vehicle(b.a)==onBike?b.rgb:color)
   +(vehicle(c.a)==onBike?c.rgb:color)+(vehicle(d.a)==onBike?d.rgb:color))*.25;
 float contrast=abs(luminance(local)-luminance(color))/(.05+luminance(local));
 float amount=.34*smoothstep(.18,.87,contrast)-.058;
 // Resolve fine leaf edges on both sides of the silhouette. Keep the
 // bike, road and low-contrast bark sharp. Limit sky bleed in linear HDR.
 float nearestLeaf=max(max(a.a,b.a),max(c.a,d.a));
 bool rail=sampleColor.a>6.5;
 bool beside=nearestLeaf>6.5&&!onBike;
 if(rail||beside){
   // Resolve both sides of a thin beam, post or reflector without
   // smearing the rider when it overlaps the barrier.
   amount=max(amount,.3+.33*smoothstep(.012,.39,contrast));
 }else if((sampleColor.a>2.5&&sampleColor.a<4.5) || (nearestLeaf>2.5&&nearestLeaf<4.5 && abs(sampleColor.a-1.)<.01)){
   float edge=sampleColor.a>2.5?clamp(4.-sampleColor.a,0.,1.):0.;
   amount=max(amount,.58*smoothstep(.035,.52,contrast)+edge*.23);
   amount/=1.+max(0.,luminance(local)-luminance(color))*.87;
 }
 // Suppress isolated wet specular pixels before adding the reflection.
 if(sampleColor.a<.98&&wet>.08)amount=max(amount,.22+.34*smoothstep(.03,.58,contrast));
 color=mix(color,local,amount);
 if(wet>.08){
   vec3 ray=(unproject*vec4(st*2.-1.,1.,1.)).xyz;
   vec3 here=ray*(-z/ray.z);
   // Read grade and banking from the road in front of the bike. Trust
   // the axle normal instead at silhouettes or imprecise far depths.
   vec3 slope=cross(dFdx(here),dFdy(here));
   slope/=max(length(slope),1e-8);
   float useSlope=smoothstep(.94,.99,dot(slope,surfaceNormal))*(1.-smoothstep(6.,19.,z));
   if(z<38.&&sampleColor.a<.98)color=reflection(color,here,normalize(mix(surfaceNormal,slope,useSlope)),1.-sampleColor.a);
 }
 }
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
 if(!reduced && shutter>0. && z>1. && z<50. && !onBike){
  // Reconstruct the movement of scenery. Mask moving geometry per pixel,
  // including the gaps through the spokes and between the wheels.
  vec4 ray=unproject*vec4(st*2.-1.,1.,1.);
  vec3 here=ray.xyz*(-z/ray.z);
    vec4 prior=previousClip*vec4(here,1.);
    float stable=sceneryResponse(here);
    vec2 offset=(prior.xy/max(.01,prior.w)*.5+.5-st)*shutter*.5*stable/pixel;
    float extent=length(offset);
    if(extent>.5){
      vec2 delta=offset*pixel*min(1.,4./extent);
      vec3 sum=color*2.;
      float weight=2.;
      for(int i=-2;i<=2;i++){
        if(i==0)continue;
        vec2 uv=st+delta*(float(i)*.5);
        float gap=abs(distanceAt(uv)-z)/z;
        vec4 tap=sceneTexel(uv);
        float k=vehicle(tap.a)?0.:1.-smoothstep(.025,.09,gap);
        if(k>0. && stable<.999){
          vec3 tapRay=(unproject*vec4(uv*2.-1.,1.,1.)).xyz;
          k*=sceneryResponse(tapRay*(-distanceAt(uv)/tapRay.z));
        }
        sum+=tap.rgb*k;
        weight+=k;
      }
      color=mix(color,sum/weight,smoothstep(.5,1.4,extent));
    }
 }
 if(!reduced){
  if(frontHub.w>0.||rearHub.w>0.){
    vec3 ray=(unproject*vec4(st*2.-1.,1.,1.)).xyz;
    ray/= -ray.z;
    color=wheelColor(color,ray,z,sampleColor.a,frontHub,frontAxis,5.);
    color=wheelColor(color,ray,z,sampleColor.a,rearHub,rearAxis,6.);
  }
  if(z<27.)color*=obscurance(z,onBike);
  vec3 bright=textureLod(colorBuffer,st,3.).rgb*.63+textureLod(colorBuffer,st,5.).rgb*.37;
  color+=min(vec3(1.4),max(bright-.62,vec3(0.)))*.105;
  if(solar.z>.001){
   float visible=0.;
   vec2 ray=solar.xy-st;
   float halo=length(ray*vec2(pixel.y/pixel.x,1.));
   for(int i=0;i<9;i++){
     float t=(float(i)+1.)/9.;
     // A distant rock face can still cover the sun. Count only sky samples.
     visible+=smoothstep(planes.y*.965,planes.y*.995,distanceAt(st+ray*t));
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
// Map current view coordinates to the previous frame's clip space. World
// positions include +origin on Z. Never feed old frame colours back into the resolve.
export class Shutter {
  readonly previousClip = new T.Matrix4()
  private previous = new T.Matrix4()
  private offset = new T.Matrix4()
  private lastOrigin = 0
  private lastCamera = -1
  private eye = new T.Vector3()
  private currentEye = new T.Vector3()
  sample(camera: T.PerspectiveCamera, origin: number, id: number, dt: number, amount: number) {
    const continuity = id === this.lastCamera && dt > 0 && dt < 0.055 && amount > 0
    this.offset.makeTranslation(0, 0, this.lastOrigin - origin).multiply(camera.matrixWorld)
    const moved = this.eye.distanceToSquared(this.currentEye.setFromMatrixPosition(this.offset))
    this.previousClip.multiplyMatrices(this.previous, this.offset)
    this.previous.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.eye.copy(camera.position)
    this.lastOrigin = origin
    this.lastCamera = amount > 0 ? id : -1
    return continuity && moved < 25 ? Math.min(1, amount / (60 * dt)) : 0
  }
}
export class Film {
  private motion = new Shutter()
  private front = new WheelExposure()
  private rear = new WheelExposure()
  buffer?: T.WebGLRenderTarget
  quad = new T.Scene()
  ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  size = new T.Vector2()
  point = new T.Vector3()
  private contact = new T.Vector3()
  private contactNormalMatrix = new T.Matrix3()
  exposure = 1
  reduced = false
  uniforms = {
    colorBuffer: { value: null as T.Texture | null },
    depthBuffer: { value: null as T.Texture | null },
    wet: { value: 0 },
    reduced: { value: false },
    projection: { value: new T.Matrix4() },
    unproject: { value: new T.Matrix4() },
    previousClip: { value: this.motion.previousClip },
    contactShadowA: { value: new T.Vector4() },
    contactShadowB: { value: new T.Vector4() },
    contactSunOffset: { value: new T.Vector3() },
    surfaceNormal: { value: new T.Vector3() },
    solar: { value: new T.Vector3() },
    pixel: { value: new T.Vector2() },
    planes: { value: new T.Vector2() },
    aperture: { value: 0 },
    focus: { value: 0 },
    exposure: { value: 1 },
    shutter: { value: 0 },
    frontHub: { value: this.front.centre },
    rearHub: { value: this.rear.centre },
    frontAxis: { value: this.front.axis },
    rearAxis: { value: this.rear.axis },
  }
  available: boolean
  constructor(
    public renderer: T.WebGLRenderer,
    public c: Settings,
  ) {
    this.available = renderer.extensions.has('EXT_color_buffer_float')
    const material = new T.ShaderMaterial({
      uniforms: this.uniforms,
      fragmentShader: filmResolve,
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
    origin: number,
    wheels?: Wheels,
  ) {
    const r = this.renderer,
      output = r.getRenderTarget(),
      u = this.uniforms
    if (output) this.size.set(output.width, output.height)
    else r.getDrawingBufferSize(this.size)
    const { x: w, y: h } = this.size
    if (!this.available || this.c.quality < 2 || !this.c.film || w * h > 12500000) {
      this.motion.sample(cam, origin, this.c.camera, dt, 0)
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
    u.shutter.value = this.motion.sample(
      cam,
      origin,
      this.c.camera,
      dt,
      output || reduced || this.c.reducedMotion || speed < 1 ? 0 : this.c.blur,
    )
    this.exposure = damp(
      this.exposure,
      0.72 +
        0.32 * atm.clouds +
        0.44 * (1 - atm.u.daylight.value) -
        0.105 * atm.u.highSun.value * atm.u.daylight.value,
      2,
      dt,
    )
    u.exposure.value = r.toneMappingExposure * this.exposure
    try {
      atm.world.writeRoadMask.value = 1
      atm.world.leafPass.value = samples ? 0 : 1
      r.setRenderTarget(this.buffer)
      r.render(scene, cam)
      // World matrices now include this frame's suspension and steering.
      const blur = output || reduced || this.c.reducedMotion ? 0 : this.c.blur
      this.front.update(cam, wheels?.front, wheels?.wheelF ?? 0, blur)
      this.rear.update(cam, wheels?.rear, wheels?.wheelR ?? 0, blur)
      u.contactShadowA.value.w = 0
      if (wheels && u.shutter.value > 0) {
        const contact = this.contact
        const mark = (wheel: T.Object3D, out: T.Vector4) => {
          contact.setFromMatrixPosition(wheel.matrixWorld)
          contact.y -= rollingRadius
          contact.applyMatrix4(cam.matrixWorldInverse)
          out.set(contact.x, contact.y, contact.z, 1)
        }
        mark(wheels.front, u.contactShadowA.value)
        mark(wheels.rear, u.contactShadowB.value)
        // Estimate the low trailing shadow, but bound the protected wake.
        u.contactSunOffset.value
          .set(-atm.sun.x, 0, -atm.sun.z)
          .multiplyScalar(0.31 / Math.max(0.23, atm.sun.y))
          .applyMatrix3(this.contactNormalMatrix.setFromMatrix4(cam.matrixWorldInverse))
      }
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
      atm.world.leafPass.value = 0
      r.info.autoReset = true
      r.setRenderTarget(output)
    }
  }
}
