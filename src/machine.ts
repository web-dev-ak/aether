import * as T from 'three'
import { bikes, colors, damp, clamp, smooth, type Settings } from './config'
import type { Assets } from './assets'
import { geometry, type Ride } from './physics'
import { Rider } from './rider'
import { Chain } from './chain'
import { point } from './road'
const Y = new T.Vector3(0, 1, 0)
const steeringAxis = Y.clone().applyAxisAngle(new T.Vector3(1, 0, 0), 0.44)

export class Machine {
  root = new T.Group()
  chassis = new T.Group()
  reflector!: T.Mesh
  model!: T.Group
  rider: T.Group
  front!: T.Object3D
  rear!: T.Object3D
  steer!: T.Object3D
  swing!: T.Object3D
  slider!: T.Object3D
  stand!: T.Object3D
  damper!: T.Object3D
  frontLever!: T.Object3D
  clutch!: T.Object3D
  chain: Chain
  onboard = false
  pilot: Rider
  tires: T.Mesh[] = []
  headlight = new T.SpotLight(0xffefda, 100, 110, 0.43, 0.68, 1.4)
  brake!: T.MeshStandardMaterial
  led!: T.MeshStandardMaterial
  dash = document.createElement('canvas')
  screen
  clock = 0
  mount = 0
  constructor(
    scene: T.Scene,
    public assets: Assets,
    public c: Settings,
  ) {
    this.root.add(this.chassis)
    scene.add(this.root)
    this.rider = assets.models.rider
    this.pilot = new Rider(this.rider)
    this.chain = new Chain(assets.models.chainlink)
    this.dash.width = 384
    this.dash.height = 198
    const map = new T.CanvasTexture(this.dash)
    map.colorSpace = T.SRGBColorSpace
    this.screen = new T.Mesh(
      new T.PlaneGeometry(0.199, 0.099),
      new T.MeshBasicMaterial({ map, toneMapped: false }),
    )
    this.screen.position.set(0, 0.089, -0.054)
    this.screen.rotation.x = -0.66
    this.headlight.position.set(0, 0.86, -0.94)
    this.headlight.target.position.set(0, -0.8, -29)
    this.chassis.add(this.rider, this.headlight, this.headlight.target)
    const ctx = document.createElement('canvas')
    ctx.width = ctx.height = 128
    const context = ctx.getContext('2d')!,
      grad = context.createRadialGradient(64, 64, 1, 64, 64, 64)
    grad.addColorStop(0, 'rgba(0,0,0,.91)')
    grad.addColorStop(0.45, 'rgba(0,0,0,.49)')
    grad.addColorStop(1, 'transparent')
    context.fillStyle = grad
    context.fillRect(0, 0, 128, 128)
    const shadow = new T.Mesh(
      new T.PlaneGeometry(1.12, 2.95),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(ctx), transparent: true, depthWrite: false }),
    )
    shadow.position.y = 0.012
    shadow.rotation.x = -Math.PI / 2
    this.root.add(shadow)
    for (const z of [0.728, -0.708]) {
      const tire = shadow.clone()
      tire.scale.set(0.42, 0.23, 1)
      tire.position.set(0, 0.017, z)
      this.tires.push(tire)
      this.root.add(tire)
    }
    this.select()
  }
  select() {
    this.model?.removeFromParent()
    const c = this.c,
      b = bikes[c.bike]
    this.model = this.assets.models[b.id]
    this.chassis.add(this.model)
    for (const key of [
      'front',
      'rear',
      'steer',
      'swing',
      'slider',
      'stand',
      'damper',
      'frontLever',
      'clutch',
    ] as const)
      this[key] = this.model.getObjectByName(key)!
    this.steer.add(this.screen)
    this.chain.select(c.bike, this.swing)
    this.damper.rotation.x = (-24 * Math.PI) / 180
    const shell = this.damper.children[0]
    if (!shell.userData.aligned) {
      const axis = new T.Group()
      axis.rotation.x = -this.damper.rotation.x
      axis.userData.aligned = true
      this.damper.add(axis)
      axis.add(shell)
    }
    const [front, rear] = geometry[c.bike]
    this.tires[0].position.z = rear
    this.tires[1].position.z = -front
    this.model.traverse((o) => {
      if (o instanceof T.Mesh) {
        const m = o.material as T.MeshStandardMaterial
        if (m.name === 'mirror') this.reflector = o
        if (m.name === 'brake') this.brake = m
        if (m.name === 'led') this.led = m
        if (m.name === 'paint') m.color.set(colors[c.paint])
        if (m.name === 'accent') m.color.set(c.stripe ? '#f7f1df' : colors[c.paint])
      }
    })
  }
  update(
    ride: Ride,
    origin: number,
    dt: number,
    park: boolean,
    hide: boolean,
    onboard: boolean,
    look: number,
  ) {
    const m = ride.state,
      p = ride.road.at(m.s),
      w = point(p, m.d),
      b = ride.bike
    this.root.position.set(w.x, w.y + 0.001, w.z + origin)
    this.root.rotation.set(Math.atan(p.grade), -p.yaw - m.heading, Math.atan(p.bank), 'YXZ')
    this.mount = damp(this.mount, park ? 1 : 0, 8, dt)
    this.chassis.rotation.z = 0.134 * this.mount - (m.lean + Math.atan(p.bank)) * (1 - this.mount)
    const [front, rear] = geometry[this.c.bike]
    const sag = (rear * m.fork + front * m.shock) / (front + rear)
    this.chassis.position.y = 0.091 * (1 - Math.cos(this.chassis.rotation.z)) - sag
    this.chassis.rotation.x = (m.shock - m.fork) / (front + rear)
    this.onboard = onboard && !park
    this.stand.visible = park
    this.rider.visible = !park && !hide
    this.front.rotation.x = -m.frontAngle
    this.rear.rotation.x = -m.angle
    this.swing.rotation.x = -m.shock / (rear - 0.136)
    this.damper.scale.y = 1 - (m.shock * 0.36) / 0.282
    this.frontLever.rotation.y = -0.257 * m.frontBrake
    this.clutch.rotation.y = 0.26 * clamp(ride.shiftDelay / 0.09)
    this.chain.group.visible = !this.onboard
    if (this.chain.group.visible) this.chain.update(m.angle)
    this.slider.position.y = -0.593 + m.fork
    this.slider.position.z = 0.431 - front + m.fork * 0.46
    this.steer.quaternion.setFromAxisAngle(steeringAxis, 0.19 * this.mount - (1 - this.mount) * m.bar)
    if (this.rider.visible) this.pilot.update(ride, this.steer.quaternion, look, this.onboard)
    this.led.emissiveIntensity = this.c.lights ? 3.6 : 0.18
    this.brake.emissiveIntensity = 0.75 + m.brake * 5
    this.headlight.intensity = this.c.lights
      ? 185 - 158 * smooth(Math.sin(((this.c.time - 6) * Math.PI) / 12) * 3)
      : 0
    this.clock += dt
    if (this.clock > 0.065) {
      const d = this.dash.getContext('2d')!
      d.fillStyle = '#08121a'
      d.fillRect(0, 0, 384, 198)
      d.fillStyle = colors[(this.c.bike + 1) % colors.length]
      d.fillRect(22, 19, (338 * m.rpm) / b.red, 13)
      d.font = 'bold 27px Arial'
      d.fillStyle = '#b5d9da'
      d.fillText(b.name.toUpperCase(), 21, 69)
      d.font = 'bold 90px Arial'
      d.fillStyle = 'white'
      d.fillText(String(Math.round(m.v * 3.6)), 24, 166)
      d.fillStyle = '#d2fa75'
      d.fillText(String(m.gear), 295, 166)
      d.font = 'bold 21px Arial'
      d.fillStyle = m.absActive || m.tcActive ? '#ffae44' : '#99bfc7'
      d.fillText(m.absActive ? 'ABS' : m.tcActive ? 'TC' : 'km/h', 206, 163)
      this.screen.material.map!.needsUpdate = true
      this.clock = 0
    }
  }
}
export class View {
  camera = new T.PerspectiveCamera(60, 1, 0.028, 6000)
  yaw = 0
  pitch = 0
  zoom = 1
  look = 0
  time = 0
  frame = 0
  instant = true
  photoFov = 45
  aperture = 0
  lift = 0
  pan = 0
  target = new T.Vector3()
  private azimuth = 0
  private range = 0
  private elevation = 0
  private aimHeight = 0
  private ahead = 0
  private firstPerson = false
  private sight = 0
  private headPitch = 0
  private headRoll = 0
  private headHeight = 0
  private headLean = 0
  private travelYaw = 0
  reset() {
    this.yaw = this.pitch = this.lift = this.pan = 0
    this.zoom = 1
  }
  update(ride: Ride, bike: Machine, dt: number, mode: string, park: boolean) {
    const c = ride.c,
      cam = this.camera,
      p = ride.road.at(ride.state.s),
      m = ride.state
    const portrait = cam.aspect <= 1,
      garage = mode === 'garage',
      photo = mode === 'photo',
      still = park || garage
    this.time += dt
    const cinematic = c.camera === 4 && !photo && !still
    let yaw = this.yaw + this.look,
      pitch = this.pitch,
      dist = 4.32 * c.distance,
      high = 1.92 * c.height,
      aim = 1.08,
      lead = 3.2,
      fov = c.fov + Math.min(m.v * 0.16, 10)
    const onboard = (c.camera === 2 || c.camera === 3) && !still && !photo
    let offset = 0,
      yOffset = 0
    if (still || photo) {
      yaw += photo ? -0.76 : garage ? -2.58 : -2.41 + Math.sin(this.time * 0.125) * 0.057
      fov = photo ? this.photoFov : garage ? 38 : 36
      dist =
        (garage ? 4.25 : photo ? 4.15 : 3.95) *
        (portrait
          ? (garage || photo ? 1.64 : 1.27) / cam.aspect ** 0.48
          : Math.max(0.9, 1.52 / cam.aspect))
      high = garage ? 1.48 : photo ? 0.691 : 0.495
      aim = 0.63 + this.lift
      lead = 0
      // Slide the bike clear of the side panel when leaving the home screen.
      offset = portrait || photo ? 0 : mode === 'menu' ? 0.185 : -0.145
      yOffset = photo ? 0 : garage ? (portrait ? -0.165 : 0) : portrait ? -0.145 : -0.006
      if (!portrait && mode === 'menu') {
        // Keep the tires above the navigation row on short landscape screens.
        const compact = clamp((530 - innerHeight) / 180)
        dist *= 1 + 0.1 * compact
        yOffset -= 0.04 * compact
      }
    } else if (cinematic) {
      const a = this.time * 0.24
      yaw += Math.sin(a) * 1.34
      dist = 6 + Math.cos(a * 0.61) * 2
      high = 1.8 + Math.pow(Math.sin(a * 0.5), 6) * 6
      lead = 0.6
      aim = 0.77
    } else if (c.camera === 1) {
      dist = 2.75 * c.distance
      high = 1.47 * c.height
      lead = 2
    } else if (onboard) {
      dist = c.camera === 2 ? 0.105 : -0.084
      high = c.camera === 2 ? 1.337 : 1.26
      aim = -0.16
      lead = 7
      fov += 12
    }
    const outside = !still && !photo && !onboard
    const reset = this.instant || this.firstPerson !== onboard
    const follow = (from: number, to: number, rate: number) => (reset ? to : damp(from, to, rate, dt))
    // Look through a corner with a short preview of the road tangent. Keep
    // all filtered movement in the bike frame to survive origin changes.
    const ahead = ride.road.at(m.s + clamp(m.v * 0.54, 4, 19) / p.k)
    const bend = clamp(ahead.yaw - p.yaw, -0.29, 0.29) * smooth(m.v / 10)
    this.sight = follow(this.sight, bend, 6.9)
    this.travelYaw = follow(this.travelYaw, m.heading, 12)
    if (onboard) yaw -= this.sight * (c.camera === 2 ? 0.62 : 0.27)
    else if (outside && !cinematic) yaw -= this.sight * 0.32 * Math.max(0, Math.cos(yaw)) ** 4
    const tunnelDistance = Math.abs(((((m.s - 1936) % 2240) + 3360) % 2240) - 1120)
    const enclosure = outside ? smooth((105 - tunnelDistance) / 25) : 0
    if (cinematic) {
      yaw *= 1 - 0.77 * enclosure
      dist += (4 - dist) * enclosure
      high += (1.63 - high) * enclosure
    }
    if (!onboard) {
      dist *= this.zoom
      high += dist * Math.sin(pitch)
      dist *= Math.cos(pitch)
    }
    // Smooth orbit parameters, never the absolute positions. Otherwise the bike
    // advances between ticks while the camera chases a stale world-space point.
    const k = reset ? 1 : 1 - Math.exp(-dt * (still || photo ? 10 : onboard ? 16 : 12))
    this.firstPerson = onboard
    const delta = yaw - this.azimuth
    this.azimuth += Math.atan2(Math.sin(delta), Math.cos(delta)) * k
    yaw = this.azimuth
    dist = this.range += (dist - this.range) * k
    high = this.elevation += (high - this.elevation) * k
    aim = this.aimHeight += (aim - this.aimHeight) * k
    lead = this.ahead += (lead - this.ahead) * k
    const heading = outside ? this.travelYaw : m.heading
    const lateral = Math.sin(yaw - heading)
    const slope = p.grade * Math.cos(yaw - heading) - p.bank * lateral
    if (outside) {
      const clearance = Math.max(0.65, c.width * 0.5 + 0.65 - Math.sign(lateral) * m.d)
      const reach = Math.abs(lateral * dist)
      // Lift the line of sight above the 0.75 m barrier before crossing it.
      // Blend with the requested orbit instead of popping at guardrail ends.
      const lift = smooth((reach - clearance + 1.2) / 1.1)
      const safeHeight = Math.min(4.7, 1.05 * Math.max(1, reach / clearance) + 0.23)
      high += Math.max(0, safeHeight - high) * lift
      high += Math.min(0, 2.65 - high) * enclosure
      const wall = Math.max(0.75, clearance - 0.45)
      if (reach > wall) dist *= 1 - enclosure * (1 - wall / reach)
    }
    const dir = -(p.yaw + heading),
      center = bike.root.position
    const direction = new T.Vector3(0, 0, -1).applyAxisAngle(Y, dir)
    const pos = new T.Vector3(
      Math.sin(yaw) * dist,
      Math.max(0.22, high) - dist * (outside ? slope : p.grade * Math.cos(yaw)),
      Math.cos(yaw) * dist,
    )
      .applyAxisAngle(Y, dir)
      .add(center)
    const target = center.clone()
    if (photo)
      target.addScaledVector(
        new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).applyAxisAngle(Y, dir),
        this.pan,
      )
    target.y += aim + lead * (outside ? slope : p.grade)
    direction.applyAxisAngle(Y, yaw)
    target.addScaledVector(direction, lead)
    if (onboard) {
      high += bikes[c.bike].bar - 0.94
      const rider = c.camera === 2
      this.headHeight = follow(
        this.headHeight,
        bike.chassis.position.y + 0.29 * bike.chassis.rotation.x - 0.018 * m.brake,
        rider ? 14 : 29,
      )
      this.headLean = follow(this.headLean, bike.chassis.rotation.z, rider ? 22 : 50)
      this.headPitch = follow(
        this.headPitch,
        pitch + 0.42 * (ahead.grade - p.grade) - 0.017 * m.brake + 0.011 * m.gas,
        12,
      )
      const radius = high + this.headHeight
      // The upper body stabilises the eye while the forks compress.
      pos
        .set(-Math.sin(this.headLean) * radius, Math.cos(this.headLean) * radius, dist)
        .applyQuaternion(bike.root.quaternion)
        .add(center)
      target.y += Math.sin(this.headPitch) * lead
    }
    cam.position.copy(pos)
    this.target.copy(target)
    cam.lookAt(this.target)
    this.headRoll = follow(
      this.headRoll,
      -m.lean * (onboard ? (c.camera === 2 ? 0.28 : 0.56) : still ? 0 : 0.066),
      onboard ? 10 : 7,
    )
    cam.rotateZ(this.headRoll)
    cam.fov = follow(cam.fov, fov, 7)
    this.frame += k * (offset - this.frame)
    cam.setViewOffset(
      innerWidth,
      innerHeight,
      -innerWidth * this.frame,
      -innerHeight * yOffset,
      innerWidth,
      innerHeight,
    )
    this.instant = false
  }
}
