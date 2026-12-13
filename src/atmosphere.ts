import * as T from 'three'
import { createNoise2D } from 'simplex-noise'
import { FJORD, tunnel, clamp, damp, random, region, smooth, type Settings } from './config'
import type { Landscape } from './world'
const vert = `varying vec3 v;
void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`
const finish = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
// Shared radiance lookup keeps the horizon and its water reflection aligned.
const skyline = `
uniform sampler2D landscape;
uniform float photographic,azimuth,stretch;
vec3 vista(vec3 r){
 float u=atan(r.x,-r.z)*.15915494+azimuth;
 float h=asin(clamp(r.y,0.,1.))*.63662;
 float v=clamp(h/(1.+stretch*(1.-h)),.003,1.);
 vec3 radiance=(exp2(texture2D(landscape,vec2(u,v)).rgb*7.)-1.)*.125;
 return min(radiance,vec3(3.6));
}
`
const skyShader =
  skyline +
  `
varying vec3 v;
uniform sampler2D dusk,day,rock;
uniform vec3 fog,sun;
uniform float daylight,highSun,storm,clock;
void main(){
 vec3 d=normalize(v);
 float alt=asin(d.y);
 float u=atan(d.z,d.x)*.159155+.59961-atan(sun.z,sun.x)*.159155;
 vec2 uv=vec2(u,.5+min(.49,max(.003,alt)*.68));
 vec3 gold=min(texture2D(dusk,uv+vec2(sin(clock*.008)*.007,0)).rgb,vec3(7.));
 vec3 noon=min(texture2D(day,vec2(u,.5+max(0.,alt)*.31831)).rgb,vec3(6.));
 float skyH=smoothstep(.05,.52,d.y);
 vec3 tint=mix(vec3(1.63,.71,.22),vec3(.27,.42,.64),skyH);
 vec3 c=mix(gold*tint*.72,noon*1.53,highSun);
 vec2 p=d.xz/(.1+max(.01,d.y))*.29+clock*.00084;
 float a=texture2D(rock,p).g;
 float b=texture2D(rock,p*2.03+vec2(.43,0.)).r;
 float stratus=smoothstep(.14,.34,a*.78+b*.34)*smoothstep(.04,.35,d.y);
 c=mix(c,mix(vec3(.75,.38,.19),vec3(.75,.75,.86),highSun),stratus*.33);
 float dotSun=max(dot(d,sun),0.);
 c+=vec3(1.,.45,.12)*pow(dotSun,75.)*1.55+vec3(9.,6.,3.5)*smoothstep(.999934,.999962,dotSun);
 c=mix(c,vec3(.19,.22,.255)+noon*.17,storm);
 vec2 starCell=floor(d.xz*660.);
 float star=step(.9985,fract(sin(dot(starCell,vec2(17.62,72.87)))*41983.));
 vec3 dark=vec3(.006,.013,.033)+noon*.017+star*.87*smoothstep(.1,.5,d.y)+smoothstep(.9998,.99993,dotSun);
 c=mix(dark,c,daylight);
 c=mix(fog,c,smoothstep(-.035,.145,d.y));
 if(photographic>.5){
   vec3 raw=vista(d);
   float canopy=smoothstep(.024,.195,d.y);
   vec3 graded=raw*mix(vec3(1.67,1.73,1.83),vec3(1.67,1.5,1.29),1.-highSun);
   float haze=(.064-.052*canopy)+.24*storm;
   graded=mix(graded,fog*1.15,haze);
   graded+=vec3(.93,.61,.23)*pow(dotSun,34.)*.42;
   graded=mix(graded,vec3(dot(graded,vec3(.26,.65,.09)))*.62,storm*.85);
   c=mix(c,graded,daylight*(1.-.80*storm));
   c=mix(fog*.61,c,smoothstep(-.021,.006,d.y));
 }
 gl_FragColor=vec4(c,1.);` +
  finish
function mountains(seed: number) {
  const rnd = random(seed),
    n = createNoise2D(rnd)
  const pos = [],
    idx = [],
    uv = [],
    slices = 704,
    levels = 52
  for (let j = 0; j <= levels; j++)
    for (let i = 0; i <= slices; i++) {
      const a = (2 * Math.PI * i) / slices,
        r = 920 + 52 * j,
        x = r * Math.cos(a),
        z = r * Math.sin(a)
      const u = x * 0.00093,
        v = z * 0.00093,
        w = n(u * 0.61, v * 0.61) * 0.39
      let ridge = 0,
        amp = 1
      for (let k = 1; k <= 64; k *= 2) {
        const f = 1 - Math.abs(n((u + w) * k, (v + w) * k))
        ridge += (f * 0.85 + f * f * 0.15) * amp
        amp *= 0.475
      }
      const h = clamp(j / 22) * (0.122 + 0.128 * n(u * 0.55, v * 0.55) + ridge * 0.149)
      pos.push(x, r * h - 165, z)
      uv.push(x * 0.008, z * 0.008)
      if (i < slices && j < levels) {
        let k = j * (slices + 1) + i
        idx.push(k, k + 1, k + slices + 1, k + 1, k + slices + 2, k + slices + 1)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
const peakShader =
  `
uniform vec3 sun,fog,tint;
uniform sampler2D rock;
uniform float daylight,storm,ice;
varying vec3 v,N;
varying vec2 st;
void main(){
 vec3 n=normalize(N);
 float lit=max(0.,dot(n,sun));
 vec3 t=texture2D(rock,st+v.y*.003).rgb;
 vec3 crags=texture2D(rock,vec2(st.x-st.y,v.y*.013)+t.bg*.52).rgb;
 t=mix(t,crags,.39);
 float h=v.y/length(v.xz);
 float snow=smoothstep(.19,.315,h+(n.y-.5)*.136+(t.r-.26)*.52)*ice;
 vec3 stone=mix(t*tint*.68,vec3(.76,.745,.765)*(.67+.98*t.r),snow);
 vec3 c=stone*(vec3(.25,.32,.50)+lit*vec3(1.58,1.08,.71))*(daylight*.98+.025);
 float valley=texture2D(rock,vec2(st.x+st.y*.27,h*5.)*.32).r;
 float veil=1.-smoothstep(-.04,.165,h-.18*valley);
 float mist=clamp(.17+length(v.xz)*.000087-h*.51+storm*.72,0.,1.);
 vec3 air=mix(vec3(.225,.307,.43)*(.04+daylight),fog,.28+storm*.44);
 c=mix(c,air,mist);
 c=mix(c,air*.82,veil*.65);
 c=mix(c,fog,.31*exp(-abs(h-.034-valley*.04)*22.)*daylight);
 c+=vec3(1.,.35,.075)*pow(max(0.,dot(sun,normalize(v))),39.)*.68*daylight*(1.-storm);
 gl_FragColor=vec4(c,1.);` + finish
const forecast = [
  [0, 0, 0, 0, 1],
  [0, 0, 0, 0, 0.55],
  [0.23, 0, 0.05, 0, 0.8],
  [0.8, 0, 0.17, 0, 0.6],
  [0.74, 0.28, 0.29, 0, 0.82],
  [0.92, 0.83, 0.46, 0, 1.35],
  [1, 1, 0.67, 0, 2],
  [0.23, 0, 0.58, 0, 0.27],
  [0.51, 0, 1, 0, 0.23],
  [0.72, 0.55, 0.44, 1, 0.72],
  [0.29, 0, 0.09, 0, 2.6],
  [0.28, 0, 0.57, 0, 2.2],
  [0.18, 0, 0.09, 0, 0.46],
]
export class Atmosphere {
  wet = 0
  snow = 0
  rain = 0
  haze = 0
  clouds = 0
  wind = 1
  time = 0
  temp = 18
  condition = 0
  nextFlash = 0
  flash = 0
  key = new T.DirectionalLight(0xffd198, 3)
  fill = new T.HemisphereLight(0xfff4de, 0xb4a38f, 1.1)
  fog = new T.FogExp2(0xffd5ac, 0.0023)
  sun = new T.Vector3()
  private shadowRight = new T.Vector3()
  private shadowUp = new T.Vector3()
  u
  sky
  peaks
  drops
  lake
  constructor(
    public scene: T.Scene,
    public world: Landscape,
    public c: Settings,
  ) {
    const tex = world.assets.textures
    const u = (this.u = {
      landscape: { value: tex.alps_field },
      photographic: { value: 0 },
      azimuth: { value: 0.5 },
      stretch: { value: 0.65 },
      stationOffset: { value: 0 },
      sun: { value: this.sun },
      clock: { value: 0 },
      dusk: { value: tex.dusk },
      day: { value: tex.day },
      rock: { value: tex.rock },
      storm: { value: 0 },
      fog: { value: this.fog.color },
      daylight: { value: 1 },
      highSun: { value: 0 },
      ice: { value: 1 },
      tint: { value: new T.Color() },
    })
    this.sky = new T.Mesh(
      new T.SphereGeometry(5100, 48, 24),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: u,
        vertexShader: vert,
        fragmentShader: skyShader,
      }),
    )
    // Let the road, rider and forest fill depth before shading the sky.
    this.sky.renderOrder = 12
    this.peaks = new T.Mesh(
      mountains(c.seed),
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: u,
        vertexShader: vert
          .replace('varying vec3 v;', 'varying vec3 v,N; varying vec2 st;')
          .replace('v=position;', 'N=normal;st=uv;v=position;'),
        fragmentShader: peakShader,
      }),
    )
    const g = new T.BufferGeometry(),
      arr = new Float32Array(2600 * 3)
    for (let i = 0; i < arr.length; i++) arr[i] = (Math.random() - 0.5) * 28
    g.setAttribute('position', new T.BufferAttribute(arr, 3))
    this.drops = new T.Points(
      g,
      new T.PointsMaterial({
        size: 0.044,
        opacity: 0.65,
        transparent: true,
        color: 0xefefff,
        depthWrite: false,
      }),
    )
    this.drops.material.onBeforeCompile = (shader) => {
      shader.uniforms.iceParticle = { value: 0 }
      this.drops.material.userData.ice = shader.uniforms.iceParticle
      shader.fragmentShader =
        'uniform float iceParticle;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec2 xy=gl_PointCoord-.5;
        xy.x+=xy.y*.12;
        xy.x*=mix(8.,1.,iceParticle);
        diffuseColor.a*=1.-smoothstep(.11,.5,length(xy));
        #include <opaque_fragment>
     `,
        )
    }
    this.lake = new T.Mesh(
      new T.PlaneGeometry(4800, 4800),
      new T.ShaderMaterial({
        uniforms: u,
        vertexShader: vert.replace(
          'v=position;',
          'v=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;',
        ),
        fragmentShader:
          skyline +
          `
    varying vec3 v;
    uniform sampler2D rock;
    uniform vec3 sun,fog;
    uniform float daylight,clock,storm,stationOffset;
    void main(){
       vec3 d=normalize(v);
       // Global coordinates keep capillary waves fixed as the camera travels.
       vec2 p=v.xz+cameraPosition.xz-vec2(0.,stationOffset);
       float dist=length(v);
       float t=clock*.045;
       vec2 a=texture2D(rock,p*vec2(.073,.34)+vec2(t,-t)).rg;
       vec2 b=texture2D(rock,p.yx*vec2(.256,.087)-vec2(t*.53,t*.7)).gb;
       vec2 ripple=(a-b)*(.135+.13*storm)*(1.-.85*smoothstep(25.,460.,dist));
       ripple+=.006*vec2(sin(p.y*.81995568+clock),sin(p.x*.42+clock*.8));
       vec3 n=normalize(vec3(ripple.x,1.,ripple.y));
       vec3 ray=reflect(d,n);
       vec3 reflected=vista(ray)*1.38;
       vec3 deep=mix(vec3(.009,.075,.088),vec3(.03,.21,.215),smoothstep(0.,.32,-d.y));
       float fresnel=pow(1.-max(0.,dot(-d,n)),4.);
       vec3 water=mix(deep,reflected,.33+fresnel*.56);
       float spec=max(dot(ray,sun),0.);
       water+=vec3(1.,.74,.42)*(pow(spec,1360.)*8.+pow(spec,58.)*.29)*(1.-storm);
       water=mix(water,vec3(.085,.127,.144),storm*.72)*(.033+daylight);
       gl_FragColor=vec4(mix(water,fog*.68,smoothstep(680.,2250.,dist)*.5),1.);
    ` +
          finish,
      }),
    )
    this.lake.renderOrder = 9
    this.peaks.renderOrder = 10
    this.lake.rotation.x = -Math.PI / 2
    this.lake.position.y = -32
    this.key.castShadow = true
    Object.assign(this.key.shadow.camera, {
      left: -17,
      right: 17,
      top: 17,
      bottom: -17,
      near: 0.1,
      far: 150,
    })
    this.key.shadow.bias = -0.00017
    this.key.shadow.normalBias = 0.019
    this.key.shadow.radius = 3
    scene.environment = tex.dusk
    scene.fog = this.fog
    scene.add(this.key, this.key.target, this.fill, this.sky, this.peaks, this.drops, this.lake)
  }
  reseed() {
    this.peaks.geometry.dispose()
    this.peaks.geometry = mountains(this.c.seed)
  }
  update(dt: number, cam: T.Camera, focus: T.Vector3, s: number, snap = false, parked = false) {
    const { c, u, world: w } = this,
      reg = region(s, c),
      t = c.time
    this.time += dt
    const day = Math.sin(((t - 6) * Math.PI) / 12),
      daylight = smooth((day + 0.14) / 0.21),
      highSun = smooth((day - 0.125) * 2.4)
    const az = daylight < 0.1 ? 2.9 : (reg === FJORD ? 2.48 : 1.375) + (t - 17.7) * 0.18
    const elevation = 0.163 + Math.abs(day) * 0.83
    this.sun.set(Math.cos(az), Math.tan(elevation), Math.sin(az)).normalize()
    this.condition =
      c.weather === 13
        ? [0, 2, 3, reg === 8 ? 9 : 4, 5, 12, 1][Math.floor(this.time / 90) % 7]
        : c.weather
    const [clouds, rain, haze, snow, wind] = forecast[this.condition],
      k = snap ? 100 : dt
    this.clouds = damp(this.clouds, clouds, 0.6, k)
    this.rain = damp(this.rain, rain, 0.6, k)
    this.haze = damp(this.haze, haze, 0.48, k)
    this.wind = damp(this.wind, wind, 0.8, k)
    this.wet = damp(
      this.wet,
      clamp(rain * 1.75 + (this.condition === 12 ? 0.55 : 0)),
      rain ? 0.28 : 0.045,
      k,
    )
    this.snow = damp(this.snow, reg === 8 ? 1 : snow, 0.19, k)
    const fjord = reg === FJORD
    u.landscape.value =
      fjord || reg === 1 || reg === 8 ? w.assets.textures.lago_disola : w.assets.textures.alps_field
    u.azimuth.value = fjord ? 0.591 : 0.465
    u.stretch.value = Math.max(0, (fjord ? 1.17 : 1.12) * c.peaks - 1)
    // Use the sunlit procedural ridgeline behind the parked bike on Alpine Pass.
    const photoSky = (reg === 0 && !parked) || [1, 4, 5, 8, FJORD].includes(reg)
    u.photographic.value = photoSky ? 1 : 0
    this.peaks.visible = !photoSky && reg !== 7
    this.lake.position.y = fjord ? -3.2 - c.hills * 8.65 : -32
    u.stationOffset.value = w.origin % 10000
    this.temp = Math.round([16, 7, 26, 20, 23, 14, 19, 33, -7, 15, 0, 13][reg] + day * 6 - this.rain * 5)
    u.daylight.value = daylight
    u.highSun.value = highSun
    u.clock.value = this.time
    u.storm.value = this.clouds
    u.ice.value = [0, 1, 8].includes(reg) ? 1 : 0
    u.tint.value.setHex(reg === 7 ? 0xe7835a : 0xc5c9d1)
    this.sky.position.copy(cam.position)
    this.peaks.position.copy(cam.position)
    this.peaks.scale.y = c.peaks * [0.53, 1.1, 0.53, 0.48, 0.32, 0.57, 0.56, 0.54, 0.84, 0.29, 1, 1][reg]
    this.lake.position.x = cam.position.x
    this.lake.position.z = cam.position.z
    this.fog.color
      .setHex(0xab9fac)
      .lerp(new T.Color(0xbad6eb), highSun)
      .lerp(new T.Color(this.condition === 11 ? 0xc59362 : 0x9aa8af), this.clouds)
    if (reg === 7) this.fog.color.setHex(0xce9575)
    this.fog.color.multiplyScalar(0.03 + (fjord ? 0.53 : 0.77) * daylight)
    this.fog.density = (fjord ? 0.0015 : 0.0031) + this.haze ** 2 * 0.031
    const flash = c.flash && !snap && this.condition === 6 && this.time >= this.nextFlash
    if (flash) {
      this.flash = 2
      this.nextFlash = this.time + 7 + Math.random() * 15
    }
    this.flash = damp(this.flash, 0, 15, dt)
    // Stabilise shadow samples in the sun's plane across origin changes.
    const texel = 34 / this.key.shadow.mapSize.x
    const right = this.shadowRight.set(this.sun.z, 0, -this.sun.x).normalize()
    const up = this.shadowUp.crossVectors(this.sun, right)
    const anchor = this.key.target.position.copy(focus)
    anchor.z -= w.origin
    for (const axis of [right, up]) {
      const along = anchor.dot(axis)
      anchor.addScaledVector(axis, Math.round(along / texel) * texel - along)
    }
    anchor.z += w.origin
    this.key.position.copy(anchor).addScaledVector(this.sun, 70)
    this.key.color
      .setHex(0xffbf83)
      .lerp(new T.Color(0xfff2de), highSun)
      .lerp(new T.Color(0xa0c3ff), 1 - daylight)
    this.key.intensity =
      (tunnel(s) ? 0.04 : 1) * (0.39 + daylight * (fjord ? 3.96 : 3.54)) * (1 - this.clouds * 0.82)
    this.fill.intensity = (tunnel(s) ? 0.25 : 1) * (0.24 + daylight * 0.98 + this.flash)
    this.fill.color.setHex(0xb5d5ff)
    this.fill.groundColor.setHex(0x837766)
    this.scene.environmentIntensity =
      (tunnel(s) ? 0.24 : 1) * (0.17 + 0.78 * daylight) * (1 - 0.32 * this.clouds)
    this.scene.environment = highSun > 0.5 ? w.assets.textures.day : w.assets.textures.dusk
    w.canyon.value = +(reg === 7)
    w.fjord.value = +fjord
    w.road.envMapIntensity = 1 - 0.46 * this.wet
    w.road.roughness = 0.94 - 0.61 * this.wet
    w.road.metalness = 0.025 + 0.17 * this.wet
    w.time.value = this.time
    w.wind.value = this.wind
    w.wet.value = this.wet
    w.snow.value = this.snow
    w.pine.color
      .setHex(0xffefe3)
      .multiplyScalar((0.096 + 0.79 * daylight) * (1 - 0.45 * this.clouds) + this.snow)
    w.blades.color.setScalar(0.12 + 1.46 * daylight)
    w.broad.color.copy(w.pine.color)
    this.drops.position.copy(cam.position)
    this.drops.visible = !tunnel(s) && this.rain > 0.01
    if (this.drops.visible) {
      const a = this.drops.geometry.getAttribute('position'),
        count = Math.floor(this.rain * a.count)
      this.drops.geometry.setDrawRange(0, count)
      this.drops.material.size = snow ? 0.081 : 0.193
      if (this.drops.material.userData.ice) this.drops.material.userData.ice.value = snow
      for (let i = 0; i < count; i++) {
        let y = a.getY(i) - dt * (snow ? 2.1 : 24),
          x = a.getX(i) + this.wind * dt
        a.setY(i, y < -14 ? y + 28 : y)
        a.setX(i, x > 14 ? x - 28 : x)
      }
      a.needsUpdate = true
    }
    return flash
  }
}
