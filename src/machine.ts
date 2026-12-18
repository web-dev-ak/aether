import * as T from 'three'
import {
  bikes,
  colors,
  damp,
  clamp,
  smooth,
  tunnelDistance,
  tunnelShade,
  type Settings,
} from './config'
import type { Assets } from './assets'
import { geometry, type Ride } from './physics'
import { Rider } from './rider'
import { rearViewLayer } from './mirrors'
import { Chain } from './chain'
import { drawCluster } from './instrument'
import { markVehicle, wheelMask } from './finishes'
import type { Canopy } from './canopy'
import { loose, elevation, offset as groundOffset } from './ground'
import { CameraResponse, SuspensionCamera } from './camera-motion'
const Y = new T.Vector3(0, 1, 0)
const steeringAxis = Y.clone().applyAxisAngle(new T.Vector3(1, 0, 0), 0.44)
const throttleAxis = new T.Vector3(1, -0.119, 0.526).normalize()

// The GLB stores displacements at half and full travel on both sides of
// neutral. Quadratic interpolation keeps the bends smooth through half lock.
export function flexHydraulics(weights: number[], angle: number, fork: number) {
  weights.fill(0)
  const turn = clamp(Math.abs(angle) / 0.47)
  const travel = clamp(fork > 0 ? fork / 0.078 : -fork / 0.043)
  const top = angle >= 0 ? 0 : 2
  const bottom = fork >= 0 ? 4 : 6
  weights[top] = turn * (2 * turn - 1)
  weights[top + 1] = 4 * turn * (1 - turn)
  weights[bottom] = travel * (2 * travel - 1)
  weights[bottom + 1] = 4 * travel * (1 - travel)
}

export class Machine {
  wheelF = 0
  wheelR = 0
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
  throttle?: T.Object3D
  private lines?: number[]
  private atlasLowerShock?: T.Object3D
  private shockBindLength = 1
  private shockPoint = new T.Vector3()
  rearPedal?: T.Object3D
  shiftPedal?: T.Object3D
  chain: Chain
  onboard = false
  pilot: Rider
  headlight = new T.SpotLight(0xffefda, 100, 110, 0.43, 0.68, 1.4)
  brake!: T.MeshStandardMaterial
  led!: T.MeshStandardMaterial
  dash = document.createElement('canvas')
  screen: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private wide = new T.PlaneGeometry(0.199, 0.099)
  private round = new T.CircleGeometry(0.076, 64)
  clock = 0
  mount = 0
  constructor(
    scene: T.Scene,
    public assets: Assets,
    public c: Settings,
    private canopy: Canopy,
  ) {
    this.root.add(this.chassis)
    scene.add(this.root)
    this.rider = assets.models.rider
    this.pilot = new Rider(this.rider)
    this.chain = new Chain(assets.models.chainlink)
    for (const part of this.pilot.parts) {
      markVehicle(part.material as T.Material)
      canopy.vehicle(part.material as T.Material)
    }
    this.chain.group.traverse((o) => {
      if (o instanceof T.Mesh) markVehicle(o.material)
    })
    this.dash.width = 520
    this.dash.height = 260
    const map = new T.CanvasTexture(this.dash)
    map.colorSpace = T.SRGBColorSpace
    this.screen = new T.Mesh(this.wide, new T.MeshBasicMaterial({ map, toneMapped: false }))
    this.screen.position.set(0, 0.089, -0.054)
    this.screen.rotation.x = -0.66
    this.headlight.position.set(0, 0.86, -0.94)
    this.headlight.layers.enable(rearViewLayer)
    this.headlight.target.position.set(0, -0.8, -29)
    this.chassis.add(this.rider, this.headlight, this.headlight.target)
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
    this.throttle = this.model.getObjectByName('throttle')
    this.lines = (this.steer.getObjectByName('hydraulics') as T.Mesh | undefined)
      ?.morphTargetInfluences
    this.rearPedal = this.model.getObjectByName('rearPedal')
    this.shiftPedal = this.model.getObjectByName('shiftPedal')
    const round = b.id === 'nomad'
    const height = round ? 520 : 260
    if (this.dash.height !== height) {
      // WebGL texture storage is immutable after the first upload.
      this.screen.material.map!.dispose()
      this.dash.height = height
      const next = new T.CanvasTexture(this.dash)
      next.colorSpace = T.SRGBColorSpace
      this.screen.material.map = next
    }
    this.screen.geometry = round ? this.round : this.wide
    if (b.id === 'atlas') {
      // Place the TFT on the tilted bezel, 37 mm toward the rider.
      this.screen.position.set(0, 1.217, -0.569)
      for (const side of ['leftCase', 'rightCase'])
        this.model.getObjectByName(side)!.visible = c.panniers
    } else if (this.throttle) this.screen.position.set(0, round ? 0.186 : 0.148, -0.075)
    else this.screen.position.set(0, 0.089, -0.054)
    this.clock = 1
    const displayMount = b.id === 'atlas' ? this.model.getObjectByName('body')! : this.steer
    displayMount.add(this.screen)
    this.chain.select(c.bike, this.swing)
    this.damper.rotation.x = (-24 * Math.PI) / 180
    this.damper.scale.y = 1
    const lowerShock = b.id === 'atlas' ? this.swing.getObjectByName('shockLower') : undefined
    this.atlasLowerShock = lowerShock?.parent === this.swing ? lowerShock : undefined
    if (this.atlasLowerShock) {
      this.shockBindLength = this.shockPoint
        .copy(this.atlasLowerShock.position)
        .add(this.swing.position)
        .distanceTo(this.damper.position)
    }
    const shell = this.damper.getObjectByName('damperShell')
    if (shell?.parent === this.damper) {
      const axis = new T.Group()
      axis.rotation.x = -this.damper.rotation.x
      this.damper.add(axis)
      axis.add(shell)
    }
    this.model.traverse((o) => {
      if (o instanceof T.Mesh) {
        const m = o.material as T.MeshStandardMaterial
        markVehicle(m, wheelMask(o))
        this.canopy.vehicle(m)
        if (m.name === 'mirror' || m.name === 'liveMirror') this.reflector = o
        if (m.name === 'brake') this.brake = m
        if (m.name === 'led') this.led = m
        if (m.name === 'paint') m.color.set(colors[c.paint])
        if (m.name === 'accent') m.color.set(c.stripe ? '#f7f1df' : colors[c.paint])
      }
    })
    // The stems are packed into the same GLB node as the mirror pair.
    // Include the mounting hardware in the rear pass, never the live glass.
    for (const part of this.reflector.parent!.children) {
      if (part instanceof T.Mesh && /^(alloy|carbon|ceramic)$/.test(part.material.name))
        part.layers.enable(rearViewLayer)
    }
  }
  update(
    ride: Ride,
    origin: number,
    dt: number,
    park: boolean,
    hide: boolean,
    onboard: boolean,
    look: number,
    originX = 0,
  ) {
    const m = ride.state,
      p = ride.frame(m.s),
      w = ride.pose(p)
    this.root.position.set(w.x - originX, w.y + 0.001, w.z + origin)
    this.root.rotation.set(Math.atan(w.grade), -p.yaw - m.heading, Math.atan(w.bank), 'YXZ')
    this.mount = damp(this.mount, park ? 1 : 0, 8, dt)
    this.chassis.rotation.z = 0.134 * this.mount - (m.lean + Math.atan(w.bank)) * (1 - this.mount)
    const [front, rear] = geometry[this.c.bike]
    const sag = (rear * m.fork + front * m.shock) / (front + rear)
    this.chassis.position.y = 0.091 * (1 - Math.cos(this.chassis.rotation.z)) - sag
    this.chassis.rotation.x = (m.shock - m.fork) / (front + rear)
    this.onboard = onboard && !park
    this.stand.visible = park
    this.rider.visible = !park && !hide
    this.wheelF = m.wheelF
    this.wheelR = m.wheelR
    this.front.rotation.x = -m.frontAngle
    this.rear.rotation.x = -m.angle
    this.swing.rotation.x = -m.shock / (rear - 0.136)
    if (this.atlasLowerShock) {
      // The GLB's upper pin and swing pivot share model coordinates. Aim the
      // core at the actual moved lower pin; leave both clevises and bolts rigid.
      const travel = this.shockPoint
        .copy(this.atlasLowerShock.position)
        .applyQuaternion(this.swing.quaternion)
        .add(this.swing.position)
        .sub(this.damper.position)
        .negate()
      const length = travel.length()
      this.damper.quaternion.setFromUnitVectors(Y, travel.multiplyScalar(1 / length))
      this.damper.scale.y = length / this.shockBindLength
    } else this.damper.scale.y = 1 - (m.shock * 0.36) / 0.282
    this.frontLever.rotation.y = -0.257 * m.frontBrake
    this.clutch.rotation.y = 0.26 * clamp(ride.shiftDelay / 0.09)
    this.throttle?.quaternion.setFromAxisAngle(throttleAxis, -0.21 * m.gas)
    if (this.rearPedal) this.rearPedal.rotation.x = -0.096 * m.rearBrake
    if (this.shiftPedal) this.shiftPedal.rotation.x = 0.105 * clamp(ride.shiftDelay / 0.16)
    this.chain.group.visible = !this.onboard
    if (this.chain.group.visible) this.chain.update(m.angle)
    this.slider.position.y = -0.593 + m.fork
    this.slider.position.z = 0.431 - front + m.fork * 0.46
    const angle = 0.19 * this.mount - (1 - this.mount) * m.bar
    this.steer.quaternion.setFromAxisAngle(steeringAxis, angle)
    if (this.lines) flexHydraulics(this.lines, angle, m.fork)
    if (this.rider.visible) this.pilot.update(ride, this.steer.quaternion, look, this.onboard)
    this.led.emissiveIntensity = this.c.lights ? 3.6 : 0.18
    this.brake.emissiveIntensity = 0.75 + m.brake * 5
    this.headlight.intensity = this.c.lights
      ? 185 -
        180 *
          smooth((Math.sin(((this.c.time - 6) * Math.PI) / 12) + 0.12) * 5) *
          (1 - (ride.freeRoam ? 0 : tunnelShade(m.s, m.d, this.c.width)))
      : 0
    this.clock += dt
    if (this.clock > (this.onboard ? 0.045 : 0.15)) {
      const d = this.dash.getContext('2d', { willReadFrequently: true })!
      drawCluster(d, ride)
      this.screen.material.map!.needsUpdate = true
      this.clock = 0
    }
  }
}
export class View {
  camera = new T.PerspectiveCamera(60, 1, 0.076, 6000)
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
  private direction = new T.Vector3()
  private eye = new T.Vector3()
  private panAxis = new T.Vector3()
  private azimuth = 0
  private range = 0
  private elevation = 0
  private aimHeight = 0
  private ahead = 0
  private firstPerson = false
  private sight = new CameraResponse()
  private lookPitch = 0
  private headPitch = new CameraResponse()
  private headRoll = new CameraResponse()
  private headHeight = new CameraResponse()
  private headLean = new CameraResponse()
  private travelYaw = new CameraResponse()
  private grade = new CameraResponse()
  private bank = new CameraResponse()
  private terrainLift = 0
  private suspension = new SuspensionCamera()
  private arrival = 1
  leaveMenu() {
    this.arrival = 0
  }
  private baseHeight = 0
  private verticalSpeed = 0
  reset() {
    this.yaw = this.pitch = this.lift = this.pan = 0
    this.zoom = 1
  }
  update(ride: Ride, bike: Machine, dt: number, mode: string, park: boolean) {
    const c = ride.c,
      cam = this.camera,
      p = ride.frame(ride.state.s),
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
      fov = c.fov + Math.min(m.v * 0.016, 1) * c.speedFov
    const onboard = (c.camera === 2 || c.camera === 3) && !still && !photo
    let offset = 0,
      yOffset = 0
    if (still || photo) {
      yaw += photo
        ? -0.76
        : garage
          ? -2.58
          : -2.41 + (c.reducedMotion ? 0 : Math.sin(this.time * 0.125) * 0.057)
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
      // Keep the rear contact patch above the bottom of the frame at rest
      // and with speed-dependent field of view turned off.
      dist = 2.94 * c.distance
      high = 1.47 * c.height
      aim = 0.69
      lead = 2
    } else if (onboard) {
      dist = c.camera === 2 ? 0.105 : -0.084
      high = c.camera === 2 ? 1.337 : 1.26
      aim = -0.16
      lead = 7
      fov += 12
    }
    const outside = !still && !photo && !onboard
    const reset =
      this.instant || this.firstPerson !== onboard || (c.reducedMotion && this.arrival === 0)
    // Stabilise the framing without changing the bike's lean, the rider's
    // contact points or the clearance checks through a corner.
    const motion = c.reducedMotion && !photo && !cinematic ? 0.2 : 1
    const follow = (from: number, to: number, rate: number) =>
      reset ? to : damp(from, to, rate, dt)
    // Look through a corner with a short preview of the road tangent. Keep
    // all filtered movement in the bike frame to survive origin changes.
    const ahead = ride.frame(m.s + clamp(m.v * 0.54, 4, 19) / p.k)
    const bend = clamp(ahead.yaw - p.yaw, -0.29, 0.29) * smooth(m.v / 10)
    const dirt = ride.freeRoam ? Math.max(0.01, ride.dirt) : loose(c, m.d)
    const ground = dirt || m.lift > 0 ? ride.pose(p) : p
    let incline = ground.grade
    if (dirt && m.lift <= 0 && !still && !photo) {
      // A rider looks across small hollows. The wheels still sample the
      // actual axle span, while the eye uses a longer, speed-dependent chord.
      const reach = clamp(m.v * 0.23, 1.55, 5.6)
      const sample = (r: number) => {
        if (ride.freeTerrain) return ride.freeTerrain.height(m.d + r * Math.sin(m.heading), -m.s - r * Math.cos(m.heading))
        const at = groundOffset(p, m.d, r * Math.cos(m.heading), r * Math.sin(m.heading))
        return elevation(ride.road, at.s, at.d)
      }
      incline = clamp((sample(reach) - sample(-reach)) / (2 * reach), -0.49, 0.49)
      const y = bike.root.position.y
      if (reset) {
        this.baseHeight = y
        this.verticalSpeed = m.v * incline
      }
      // Closed form of a critically damped spring relative to a moving
      // incline. Constant grades have no trailing positional offset.
      const speed = m.v * incline,
        frequency = onboard ? 16 : 12
      const offset = this.baseHeight - y + speed * dt
      const impulse = this.verticalSpeed - speed + frequency * offset
      const decay = Math.exp(-frequency * dt)
      const limit = onboard ? 0.09 : 0.21
      this.baseHeight = y + clamp((offset + impulse * dt) * decay, -limit, limit)
      this.verticalSpeed = speed + (this.verticalSpeed - speed - frequency * impulse * dt) * decay
    } else {
      this.baseHeight = bike.root.position.y
      this.verticalSpeed = m.v * incline
    }
    const [frontArm, rearArm] = geometry[c.bike]
    const compression = (rearArm * m.fork + frontArm * m.shock) / (frontArm + rearArm)
    const movement = this.suspension.sample(
      compression,
      m.clock,
      reset || c.reducedMotion || still || photo || cinematic,
      mode !== 'ride',
    )
    const rough = Math.max(dirt, (m.looseF + m.looseR) * 0.5, c.surface * 0.6)
    // Chase takes a little movement from the bike; in the cockpit the head
    // resists the compression already reaching it through the chassis.
    // Move eye and aim together, before checking camera-to-ground clearance.
    const isolation =
      (this.baseHeight - bike.root.position.y) * dirt +
      movement * rough * smooth((m.v - 1) / 8) * (onboard ? -0.62 : 1)
    const grade = this.grade.sample(clamp(incline, -0.48, 0.48), 7.5, dt, reset)
    const bank = this.bank.sample(clamp(ground.bank, -0.5, 0.5), 6.5, dt, reset)
    const sight = this.sight.sample(bend * (1 - dirt) * motion, 7.3, dt, reset)
    // Smooth the actual world heading across corners. Smoothing the road-
    // relative angle alone adds the curvature back as camera jitter.
    const slideYaw = outside
      ? 0.72 * Math.atan2(m.side, Math.max(3, m.v)) * smooth(Math.abs(m.drift) * 3)
      : 0
    const travelYaw = this.travelYaw.sample(
      p.yaw + m.heading + slideYaw,
      onboard ? 32 : 11.8,
      dt,
      reset,
      true,
    )
    if (onboard) yaw -= sight * (c.camera === 2 ? 0.62 : 0.27)
    else if (outside && !cinematic) yaw -= sight * 0.32 * Math.max(0, Math.cos(yaw)) ** 4
    const enclosure = outside ? smooth((105 - tunnelDistance(m.s)) / 25) * (1 - dirt) : 0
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
    let k = reset ? 1 : 1 - Math.exp(-dt * (still || photo ? 10 : onboard ? 16 : 12))
    if (reset || !outside) this.arrival = 1
    if (this.arrival < 1) {
      // Start the orbit at rest and finish on the normal tracking filter.
      const previous = smooth(this.arrival)
      this.arrival = Math.min(1, this.arrival + dt / 0.86)
      k = Math.min(k, (smooth(this.arrival) - previous) / Math.max(0.000001, 1 - previous))
    }
    this.firstPerson = onboard
    const delta = yaw - this.azimuth
    this.azimuth += Math.atan2(Math.sin(delta), Math.cos(delta)) * k
    yaw = this.azimuth
    dist = this.range += (dist - this.range) * k
    high = this.elevation += (high - this.elevation) * k
    aim = this.aimHeight += (aim - this.aimHeight) * k
    lead = this.ahead += (lead - this.ahead) * k
    const heading = outside || onboard ? travelYaw - p.yaw : m.heading
    const lateral = Math.sin(yaw - heading)
    const roadSlope = p.grade * Math.cos(yaw - heading) - p.bank * lateral
    const groundSlope = grade * Math.cos(yaw) - bank * Math.sin(yaw)
    const slope = roadSlope + dirt * (groundSlope - roadSlope)
    if (outside) {
      const clearance = Math.max(0.65, c.width * 0.5 + 0.65 - Math.sign(lateral) * m.d)
      const reach = Math.abs(lateral * dist)
      // Lift the line of sight above the 0.75 m barrier before crossing it.
      // Blend with the requested orbit instead of popping at guardrail ends.
      const lift = smooth((reach - clearance + 1.2) / 1.1) * (1 - dirt)
      const safeHeight = Math.min(4.7, 1.05 * Math.max(1, reach / clearance) + 0.23)
      high += Math.max(0, safeHeight - high) * lift
      high += Math.min(0, 2.65 - high) * enclosure
      const wall = Math.max(0.75, clearance - 0.45)
      if (reach > wall) dist *= 1 - enclosure * (1 - wall / reach)
    }
    // Probe both the camera and its line of sight on steep terrain. Lift
    // immediately to avoid clipping and settle back down more slowly.
    let lift = 0
    if (outside && dirt > 0) {
      for (const fraction of [0.5, 1]) {
        const reach = dist * fraction
        const at = groundOffset(p, m.d, -Math.cos(yaw - heading) * reach, lateral * reach)
        const floor = elevation(ride.road, at.s, at.d)
        const eye =
          bike.root.position.y + isolation + aim * (1 - fraction) + fraction * high - reach * slope
        lift = Math.max(lift, (floor + 0.42 - eye) / fraction)
      }
    }
    this.terrainLift = Math.max(lift, follow(this.terrainLift, lift, 5))
    if (outside) high += this.terrainLift
    const dir = -(p.yaw + heading),
      center = bike.root.position
    const direction = this.direction.set(0, 0, -1).applyAxisAngle(Y, dir)
    const pos = this.eye
      .set(
        Math.sin(yaw) * dist,
        Math.max(0.22, high) - dist * (outside ? slope : p.grade * Math.cos(yaw)),
        Math.cos(yaw) * dist,
      )
      .applyAxisAngle(Y, dir)
      .add(center)
    const target = this.target.copy(center)
    if (photo)
      target.addScaledVector(
        this.panAxis.set(Math.cos(yaw), 0, -Math.sin(yaw)).applyAxisAngle(Y, dir),
        this.pan,
      )
    target.y += aim + lead * (outside ? slope : p.grade + dirt * (grade - p.grade))
    direction.applyAxisAngle(Y, yaw)
    target.addScaledVector(direction, lead)
    if (onboard) {
      high += bikes[c.bike].bar - 0.94
      const rider = c.camera === 2
      const headHeight = this.headHeight.sample(
        (bike.chassis.position.y + 0.29 * bike.chassis.rotation.x - 0.018 * m.brake) * motion,
        rider ? 16 : 35,
        dt,
        reset,
      )
      const headLean = this.headLean.sample(bike.chassis.rotation.z, rider ? 26 : 60, dt, reset)
      // A new look command is held for the whole frame. Only the road and
      // bike signals interpolate from their previous presentation samples.
      this.lookPitch = follow(this.lookPitch, pitch, 13)
      const headPitch = this.headPitch.sample(
        0.42 * (ahead.grade - p.grade) * (1 - dirt) + motion * (0.011 * m.gas - 0.017 * m.brake),
        13,
        dt,
        reset,
      )
      const radius = high + headHeight
      // The upper body stabilises the eye while the forks compress.
      pos
        .set(-Math.sin(headLean) * radius, Math.cos(headLean) * radius, dist)
        .applyQuaternion(bike.root.quaternion)
        .add(center)
      target.y += Math.sin(this.lookPitch + headPitch) * lead
    }
    pos.y += isolation
    target.y += isolation
    cam.position.copy(pos)
    cam.lookAt(this.target)
    const headRoll = this.headRoll.sample(
      -m.lean * motion * (onboard ? (c.camera === 2 ? 0.28 : 0.56) : still ? 0 : 0.066),
      onboard ? 11 : 7.4,
      dt,
      reset,
    )
    cam.rotateZ(headRoll)
    cam.fov = this.arrival < 1 ? cam.fov + k * (fov - cam.fov) : follow(cam.fov, fov, 7)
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
