import * as T from 'three'
import { random } from './config'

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
export const skyShader = `
varying vec3 v;
uniform sampler2D weather;
uniform vec3 fog,sun;
uniform float daylight,highSun,storm,clock,economy;
float field(vec2 p){
 vec2 f=fract(p);
 return texture2D(weather,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
}
float cover(vec2 p) {
 mat2 warp=mat2(1.76,-1.08,1.08,1.76);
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
 vec3 horizon=mix(vec3(.87,.74,.654),vec3(.78,.91,1.06),highSun);
 vec3 zenith=mix(vec3(.036,.126,.281),vec3(.046,.209,.477),highSun);
 vec3 sky=mix(zenith,horizon,exp(-altitude*4.93));
 vec3 light=mix(vec3(1.,.523,.201),vec3(1.,.87,.72),highSun);
 sky+=light*(pow(mu,10.)*.52+inner*1.26);
 sky=mix(sky,vec3(.28,.35,.44)*(.58+.52*exp(-altitude*4.)),storm);
 // March two points toward the sun through a sheared cloud sheet.
 vec2 p=d.xz/(altitude+.085)*1.87+vec2(clock*.006,clock*.001);
 p.y*=1.09;
 float density=cover(p);
 float curls=economy>.5 ? .53 : cover(p*4.+density*.54);
 density+=.24*(curls-.53);
 float body=smoothstep(.524-.41*storm,.637-.28*storm,density)*smoothstep(.01,.175,d.y);
 vec2 ray=sun.xz*.32;
 float edge=clamp((density-cover(p+ray*.63))*3.8+.54,0.,1.);
 vec3 grey=mix(vec3(.265,.284,.381),vec3(.426,.509,.648),highSun);
 vec3 clouds=mix(grey,light*1.74,edge*(1.-storm*.81));
 clouds+=light*(.46+inner*2.)*(1.-body)*(1.-storm);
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
