import * as T from 'three'
import { Range } from './range'
import { Lake } from './lake'
import { rearViewLayer } from './mirrors'
import { skyShader, weatherNoise } from './sky'
import { FJORD, tunnel, clamp, damp, region, smooth, type Settings } from './config'
import { waterLevel } from './ground'
import type { Landscape } from './world'
const vert = `varying vec3 v;
void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w; }`
const clearSky = new T.Color(0xbad6eb),
  overcast = new T.Color(0x9aa8af),
  dust = new T.Color(0xc59362)
const noon = new T.Color(0xfff2de),
  twilight = new T.Color(0xa0c3ff)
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
  private drift = { value: new T.Vector2() }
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
      massif: { value: tex.massif },
      crag: { value: tex.gneiss },
      rockNormal: { value: tex['gneiss-nor'] },
      weather: { value: weatherNoise() },
      economy: { value: 0 },
      frost: world.snow,
      veil: { value: 0 },
      waterY: { value: 0 },
      wind: world.wind,
      stationOffset: { value: 0 },
      sun: { value: this.sun },
      clock: { value: 0 },
      rock: { value: tex.rock },
      storm: { value: 0 },
      fog: { value: this.fog.color },
      daylight: { value: 1 },
      highSun: { value: 0 },
      ice: { value: 1 },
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
    this.key.layers.enable(2)
    this.fill.layers.enable(2)
    this.sky.layers.enable(2)
    this.sky.layers.enable(4)
    // Keep the lighting layout identical in both reflection passes so
    // reducing detail does not compile another program during the ride.
    this.key.layers.enable(4)
    this.fill.layers.enable(4)
    this.peaks = new Range(u, c)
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
      shader.uniforms.drift = this.drift
      shader.vertexShader =
        'uniform vec2 drift;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        transformed.xy = mod(position.xy + drift + 14., 28.) - 14.;`,
        )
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
    this.lake = new Lake(u)
    for (const o of [this.key, this.fill, this.sky, this.peaks.batch, this.lake])
      o.layers.enable(rearViewLayer)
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
    this.key.shadow.radius = 1.6
    scene.environment = tex.dusk
    scene.fog = this.fog
    scene.add(this.key, this.key.target, this.fill, this.sky, this.peaks, this.drops, this.lake)
  }
  reseed() {
    this.peaks.reseed(this.c.seed)
  }
  update(dt: number, cam: T.Camera, focus: T.Vector3, s: number, snap = false, low = false) {
    const { c, u, world: w } = this,
      reg = region(s, c),
      t = c.time
    this.time += dt
    const day = Math.sin(((t - 6) * Math.PI) / 12),
      daylight = smooth((day + 0.14) / 0.21),
      highSun = smooth((day - 0.125) * 2.4)
    const az = daylight < 0.1 ? 2.9 : (reg === FJORD ? 2.48 : 1.14) + (t - 17.7) * 0.18
    const elevation = 0.192 + Math.abs(day) * 0.83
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
    this.lake.position.y = w.waterY.value = u.waterY.value = waterLevel(c)
    u.stationOffset.value = w.origin % 32768
    u.veil.value = this.haze
    u.economy.value = +(low || c.quality === 0)
    this.temp = Math.round(
      [16, 7, 26, 20, 23, 14, 19, 33, -7, 15, 0, 13][reg] + day * 6 - this.rain * 5,
    )
    u.daylight.value = daylight
    u.highSun.value = highSun
    u.clock.value = this.time
    u.storm.value = this.clouds
    const mountain = (r: number) =>
      [1, 1.36, 0.68, 0.73, 0.47, 0.85, 0.75, 0.72, 1, 0.55, 1, 0.9][r]
    const ice = (r: number) => ([0, 1, 8].includes(r) ? 1 : r === FJORD ? 0.35 : 0)
    const blend = c.biome === 10 ? smooth((((((s + 500) % 3800) + 3800) % 3800) - 3250) / 550) : 0
    const next = region(s + 550, c)
    u.ice.value = ice(reg) * (1 - blend) + ice(next) * blend
    this.sky.position.copy(cam.position)
    this.peaks.update(
      w.origin,
      cam,
      low || c.quality === 0,
      c.peaks * (mountain(reg) * (1 - blend) + mountain(next) * blend),
      +(reg === 7) * (1 - blend) + +(next === 7) * blend,
    )
    this.lake.position.x = cam.position.x
    this.lake.position.z = cam.position.z
    this.fog.color
      .setHex(0x9caec4)
      .lerp(clearSky, highSun)
      .lerp(this.condition === 11 ? dust : overcast, this.clouds)
    if (reg === 7) this.fog.color.setHex(0xce9575)
    this.fog.color.multiplyScalar(0.03 + (fjord ? 0.53 : 0.77) * daylight)
    this.fog.density = (low ? 0.00174 : fjord ? 0.00084 : 0.00093) + this.haze ** 2 * 0.031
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
      .lerp(noon, highSun)
      .lerp(twilight, 1 - daylight)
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
    w.blades.color.setScalar(0.043 + 1.21 * daylight * (1 - 0.6 * this.clouds))
    w.broad.color.copy(w.pine.color)
    w.firReach.value = low || c.quality < 2 ? 0 : 60
    w.firs.material.color.copy(w.pine.color)
    w.firs.sun.value.copy(this.sun)
    w.firs.update(w.chunks, w.origin, w.canopyVersion, cam.position, w.firReach.value)
    this.drops.position.copy(cam.position)
    this.drops.visible = !tunnel(s) && this.rain > 0.01
    if (this.drops.visible) {
      const a = this.drops.geometry.getAttribute('position'),
        count = Math.floor(this.rain * a.count)
      this.drops.geometry.setDrawRange(0, count)
      this.drops.material.size = snow ? 0.081 : 0.193
      if (this.drops.material.userData.ice) this.drops.material.userData.ice.value = snow
      // All drops share the same velocity. Keep their seeds on the GPU.
      const drift = this.drift.value
      drift.x = (drift.x + this.wind * dt) % 28
      drift.y = (drift.y - dt * (snow ? 2.1 : 24)) % 28
    }
    return flash
  }
}
