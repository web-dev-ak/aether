import * as T from 'three'
import { rollingRadius } from './physics'

export interface Wheels {
  front: T.Object3D
  rear: T.Object3D
  wheelF: number
  wheelR: number
}

// Fixed exposure time keeps the spoke pattern independent of display rate.
// Speeds are circumferential m/s from tire contact, including a locked
// front wheel and a powered rear wheel with no forward motion.
export function halfSweep(speed: number, blur: number) {
  return Math.min(0.47, (Math.max(0, speed) * blur) / (120 * rollingRadius))
}

export class WheelExposure {
  centre = new T.Vector4(0, 0, 0, 0)
  axis = new T.Vector3()
  private hub = new T.Vector3()
  update(camera: T.Camera, wheel: T.Object3D | undefined, speed: number, blur: number) {
    this.centre.w = 0
    if (!wheel || speed <= 0 || blur <= 0) return
    const hub = this.hub.setFromMatrixPosition(wheel.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
    if (hub.z >= -0.32) return
    this.centre.set(hub.x, hub.y, hub.z, halfSweep(speed, blur))
    this.axis.setFromMatrixColumn(wheel.matrixWorld, 0).transformDirection(camera.matrixWorldInverse)
  }
}

// Integrate around the steered axle in view space. A gap between spokes
// also receives passing spokes. Never sample the stationary fork, caliper,
// swingarm or rider. The tire and rim only gather their own wheel.
export const wheelExposure = `
uniform vec4 frontHub,rearHub;
uniform vec3 frontAxis,rearAxis;
bool vehicle(float a){
  return (a>1.01&&a<2.5)||(a>4.5&&a<6.5);
}
vec3 wheelColor(vec3 color,vec3 ray,float z,float mask,vec4 hub,vec3 axis,float id){
  bool rotating=abs(mask-id)<.45;
  if(hub.w<=0. || (!rotating && vehicle(mask)))return color;
  // Reject rays outside a bounding sphere before the more expensive work.
  vec3 nearest=ray*(dot(ray,hub.xyz)/dot(ray,ray))-hub.xyz;
  if(dot(nearest,nearest)>.115)return color;
  float axial=dot(axis,ray);
  vec3 offset;
  bool gap=false;
  if(rotating){
    offset=ray*z-hub.xyz;
  }else{
    if(abs(axial)<.22)return color;
    float plane=dot(axis,hub.xyz)/axial;
    offset=ray*plane-hub.xyz;
    if(z<plane+.014 || dot(offset,offset)>.045)return color;
    gap=true;
  }
  vec3 radius=offset-axis*dot(axis,offset);
  vec3 tangent=cross(axis,radius);
  float reach=length(tangent.xy+ray.xy*tangent.z)*hub.w*projection[1][1]/(-2.*pixel.y*hub.z);
  if(reach<.45)return color;
  bool openSpokes=gap || (dot(radius,radius)<.045 && abs(axial)>.22);
  vec3 sum=color;
  float weight=1.;
  int steps=reach<5.?3:reach<19.?6:12;
  float footprint=smoothstep(9.,40.,reach);
  for(int i=1;i<=12;i++){
    if(i>steps)break;
    float theta=hub.w*float(i)/(float(steps)+.5);
    vec3 arc=hub.xyz+offset+radius*(cos(theta)-1.);
    vec3 side=tangent*sin(theta);
    for(int signIndex=-1;signIndex<=1;signIndex+=2){
      vec3 p=arc+float(signIndex)*side;
      if(p.z>=-.01)continue;
      vec4 clip=projection*vec4(p,1.);
      vec2 uv=clip.xy/clip.w*.5+.5;
      if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
      vec4 tap=sceneTexel(uv);
      bool same=abs(tap.a-id)<.46;
      if(same){
        // Soften widely spaced taps only with nearby texels of this axle.
        // A regular mip level mixes fork, road and tyre into a ghost edge.
        vec3 spoke=tap.rgb;
        if(footprint>0.){
          vec4 a=sceneTexel(uv+pixel*vec2(1.,0.));
          vec4 b=sceneTexel(uv-pixel*vec2(1.,0.));
          vec4 c=sceneTexel(uv+pixel*vec2(0.,1.));
          vec4 d=sceneTexel(uv-pixel*vec2(0.,1.));
          vec3 local=(tap.rgb
            +(abs(a.a-id)<.45?a.rgb:tap.rgb)+(abs(b.a-id)<.45?b.rgb:tap.rgb)
            +(abs(c.a-id)<.45?c.rgb:tap.rgb)+(abs(d.a-id)<.45?d.rgb:tap.rgb))*.2;
          spoke=mix(tap.rgb,local,.75*footprint);
        }
        sum+=spoke;
        weight+=1.;
      }else if(openSpokes && !vehicle(tap.a) && distanceAt(uv)>-p.z+.014){
        // Keep the background fixed while spokes pass across the gap.
        sum+=gap?color:tap.rgb;
        weight+=1.;
      }
    }
  }
  return mix(color,sum/weight,smoothstep(.45,1.8,reach));
}
`
