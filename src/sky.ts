import * as T from 'three'
import { random } from './config'
import { cloudField } from './air'

// A small periodic lattice for cloud density and wind ripples. Reconstruct
// smooth noise from filtered samples with a cubic interpolation of the UV.
export function weatherNoise() {
  const rng = random(75021)
  const tex = new T.DataTexture(
    Uint8Array.from({ length: 256 * 256 * 2 }, () => rng() * 256),
    256,
    256,
    T.RGFormat,
  )
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = tex.minFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}
export const skyShader =
  cloudField +
  `
varying vec3 v;
uniform sampler2D weather;
uniform vec3 fog,sun;
uniform float daylight,highSun,storm,clock,economy;
float field(vec2 p){
 vec2 f=fract(p);
 return texture2D(weather,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
}
float cover(vec2 p) {
 // Integer transforms preserve both axes of the periodic cloud sheet.
 mat2 warp=mat2(2.,-1.,1.,2.);
 float v=.49*field(p);
 p=warp*p;
 v+=.26*field(p);
 p=warp*p;
 v+=.14*field(p);
 p=warp*p;
 v+=.073*field(p);
 v+=.037*field(warp*p);
 return v;
}
void main(){
 vec3 d=normalize(v);
 float altitude=clamp(d.y,0.,1.);
 float mu=max(dot(d,sun),0.);
 float inner=pow(mu,122.);
 vec3 horizon=mix(vec3(.93,.762,.61),vec3(.78,.91,1.06),highSun);
 vec3 zenith=mix(vec3(.062,.154,.30),vec3(.064,.202,.399),highSun);
 vec3 sky=mix(zenith,horizon,exp(-altitude*4.93));
 vec3 light=mix(vec3(1.,.623,.312),vec3(1.,.87,.72),highSun);
 sky+=light*(pow(mu,10.)*.52+inner*1.26);
 sky=mix(sky,vec3(.28,.35,.44)*(.58+.52*exp(-altitude*4.)),storm);
 vec2 p=cloudUV(cameraPosition,d);
 float mass=cloudMass(p);
 float curls=cover(p*3.+mass*.85);
 float fine=economy>.5 ? .5 : cover(p*11.+curls*1.2);
 float density=mass+.44*(curls-.5)+.15*(fine-.5);
 float body=smoothstep(.455-.52*storm,.712-.39*storm,density)*smoothstep(.012,.205,d.y);
 float edge=clamp((density-cloudMass(p+sun.xz*.36))*2.1+.42,0.,1.);
 float rim=(1.-smoothstep(.54,.9,density))*(.49+pow(mu,12.)*2.4);
 vec3 grey=mix(vec3(.242,.242,.292),vec3(.359,.424,.528),highSun);
 vec3 clouds=grey*(.89+.31*fine-.33*storm)+light*(.71*edge+rim+inner*1.2)*(1.-storm*.93);
 sky=mix(sky,clouds,body*.96);
 sky+=light*(smoothstep(.999943,.999973,mu)*13.+inner*inner*2.)*(1.-storm)*(1.-body*.93);
 vec2 cells=floor(d.xz*715.);
 float star=step(.998,fract(sin(dot(cells,vec2(17.62,72.87)))*41983.));
 vec3 dark=vec3(.003,.008,.024)+vec3(.026,.04,.067)*exp(-altitude*5.);
 dark+=(star*.65*smoothstep(.14,.38,d.y)+smoothstep(.9998,.99993,mu))*(1.-body);
 vec3 c=mix(dark,sky,daylight);
 gl_FragColor=vec4(mix(fog,c,smoothstep(-.04,.122,d.y)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`
