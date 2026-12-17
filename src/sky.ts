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
// Mip-filter the small stars so they stay steady in turns and in the mirrors.
export function starMap() {
  const rng = random(94531)
  const pixels = new Uint8Array(512 * 512)
  for (let i = 0; i < pixels.length; i++) {
    if (rng() < 0.022) pixels[i] = 18 + 237 * rng() ** 5
  }
  const stars = new T.DataTexture(pixels, 512, 512, T.RedFormat)
  stars.wrapS = stars.wrapT = T.RepeatWrapping
  stars.magFilter = T.LinearFilter
  stars.minFilter = T.LinearMipmapLinearFilter
  stars.generateMipmaps = true
  stars.needsUpdate = true
  return stars
}
export const skyShader =
  cloudField +
  `
varying vec3 v;
uniform sampler2D weather,stars;
uniform float highway;
uniform vec3 fog,sun;
uniform float daylight,highSun,storm,clock,economy,veil;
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
// A folded curtain with a luminous lower edge and softly fading high rays.
// Evaluate on a horizontal unit circle so the folds meet behind the camera.
vec3 curtain(vec2 bearing,float h,float phase,float t){
 vec2 q=mat2(.96,-.28,.28,.96)*bearing;
 float x=q.x+phase;
 float fold=sin(6.*x+t+.5*sin(12.*x-t))+.32*sin(16.*x-t);
 float warp=field(q*13.+vec2(t,phase*21.))-.5;
 float y=h-(.223+.066*fold+.044*warp+.07*q.x+.052*phase);
 float ray=x+.16*y+.023*fold+.017*warp+.36*y*y;
 float strands=field(vec2(ray*104.-t,t*.41+phase*13.));
 float detail=field(vec2(ray*396.+t*2.,t*.29+phase*41.));
 float height=.107+.067*strands+.019*detail;
 float tail=max(y,0.)/height;
 float density=smoothstep(-.042,.012,y)*exp(-tail*2.45);
 float veil=.19*exp(-abs(y)*14.);
 float pulse=.25+.75*smoothstep(.05,.96,field(q*4.+vec2(phase*8.,t*.55)));
 vec3 tint=mix(vec3(.18,1.42,.67),vec3(.018,.69,.94),smoothstep(0.,.49,tail));
 tint=mix(tint,vec3(.69,.12,1.22),smoothstep(.32,1.22,tail));
 return tint*pulse*(veil+density*(.39+.49*strands+.24*detail));
}
// Keep the same curtain on every map. Night Highway still keeps its own
// starfield, and neither layer changes the sky when the sun is fully up.
vec3 auroraSky(vec3 d){
 float h=max(d.y,0.);
 vec2 bearing=d.xz/max(.001,length(d.xz));
 float arc=dot(bearing,vec2(.86,-.51));
 float arcMask=smoothstep(.38,.95,abs(arc))*(1.-smoothstep(.58,.94,h));
 if(arcMask<=0.) return vec3(0.);
 float t=clock*.075;
 return arcMask*(curtain(bearing,h,0.,t)+.48*curtain(bearing,h,.28,-t*.72));
}
vec3 highwaySky(vec3 d){
 float h=max(d.y,0.);
 vec2 bearing=d.xz/max(.001,length(d.xz));
 // Stereographic projection keeps the stellar field fixed in the world.
 vec2 uv=d.xz/(1.+h);
 float points=texture2D(stars,uv*1.67).r;
 float specks=texture2D(stars,mat2(2.4,-1.8,1.8,2.4)*uv).r;
 // The bright core and a winding dark dust lane share an inclined galactic plane.
 float latitude=dot(d,normalize(vec3(.54,1.,.36)));
 float warp=cover(uv*10.+32.)-.5;
 float dust=cover(uv*39.+warp*2.);
 float grain=cover(uv*179.+dust);
 float dist=latitude+.097*warp+.041*(dust-.5);
 float band=exp(-abs(dist)*11.);
 float core=exp(-abs(dist)*23.)*(.42+1.4*smoothstep(.27,.8,dust+warp*.45));
 float lane=smoothstep(.002,.042,abs(dist-.011+.043*(grain-.5)));
 float clouds=(.21+.79*lane)*(.27+grain*1.5)*(.24+1.4*dust);
 vec3 nebula=mix(vec3(.17,.28,.72),vec3(1.,.46,.38),smoothstep(.31,.8,dust+warp*.65));
 vec3 sky=vec3(.004,.007,.04)+vec3(.065,.111,.29)*exp(-h*6.);
 sky+=vec3(.18,.024,.092)*exp(-h*8.)*(.5-.5*bearing.x);
 sky+=nebula*(.13*band+.46*core)*clouds;
 sky+=(vec3(.77,.89,1.)*points+vec3(1.,.81,.78)*specks*.53)*(.8+band*2.6*clouds);
 return sky;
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
 if(daylight<1.){
   float transmission=1.-body*(.38+.62*storm);
   if(highway>0.) dark=mix(dark,highwaySky(d),highway*transmission);
   // Use the same weather attenuation as the old Night Highway gate, now
   // driven by shared sky uniforms instead of region coverage.
   float haze=clamp(veil,0.,1.);
   float lightThrough=transmission*(1.-smoothstep(.24,.98,storm))*(1.-haze*haze);
   if(lightThrough>0.) dark+=lightThrough*auroraSky(d);
 }
 vec3 c=mix(dark,sky,daylight);
 gl_FragColor=vec4(mix(fog,c,smoothstep(-.04,.122,d.y)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`
