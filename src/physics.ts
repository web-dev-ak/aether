import { bikes, clamp, damp, mix, smooth, type Settings } from './config'
import { Road, point, type Sample } from './road'
import { footprint, loose, offset } from './ground'
import { waterAt } from './road-water'
export const step = 1 / 120
export const idleInput = { turn: 0, gas: 0, brake: 0, rear: 0 }
export type RideInput = typeof idleInput & { reverse?: boolean }
export const blank = () => ({
  s: 0,
  d: 2,
  v: 0,
  backSpeed: 0,
  km: 0,
  heading: 0,
  lean: 0,
  gear: 1,
  rpm: 1300,
  gas: 0,
  brake: 0,
  steer: 0,
  freeTurn: 0,
  burnout: 0,
  drift: 0,
  acc: 0,
  angle: 0,
  frontAngle: 0,
  wheelF: -1,
  wheelR: -1,
  slipF: 0,
  slipR: 0,
  waterF: 0,
  waterR: 0,
  looseF: 0,
  looseR: 0,
  loadF: 0,
  loadR: 0,
  fork: 0,
  shock: 0,
  forkRate: 0,
  shockRate: 0,
  stoneF: 0,
  stoneR: 0,
  frontRise: 0,
  rearRise: 0,
  rollRate: 0,
  yawRate: 0,
  side: 0,
  bar: 0,
  frontBrake: 0,
  rearBrake: 0,
  absActive: false,
  tcActive: false,
  transfer: 0,
  lift: 0,
  airGrade: 0,
  clock: 0,
  auto: false,
})
export type State = ReturnType<typeof blank>
// Backward pass. The max entry speed for each arc is constrained by
// sustainable lateral acceleration and available deceleration to the next arc.
export function plan(road: Road, s: number, v: number, grip: number) {
  const c = road.c,
    style = c.style
  let max = c.cruise / 3.6
  const lateral = [2.5, 3.75, 5, 6.4][style] * grip
  const ds = 8,
    n = Math.ceil((110 + (v * v) / (5.2 * grip)) / ds)
  for (let i = n; i >= 0; i--) {
    const p = road.at(s + i * ds)
    const brake = Math.max(1.4, 3.5 * grip + 9 * p.grade)
    max = Math.min(
      c.cruise / 3.6,
      Math.sqrt(max * max + 2 * brake * p.k * ds),
      Math.sqrt(lateral / (Math.abs(p.curv) + 0.00001)),
    )
  }
  return max
}
// Front/rear axle distance from model origin, static front weight share,
// loaded centre of mass height and dry grip. Dimensions follow design.mjs.
export const geometry = [
  [0.72, 0.715, 0.52, 0.585, 1.23],
  [0.735, 0.73, 0.515, 0.59, 1.26],
  [0.785, 0.76, 0.482, 0.676, 1.04],
  [0.715, 0.72, 0.49, 0.603, 1.065],
  [0.711, 0.719, 0.505, 0.612, 1.15],
  [0.84, 0.82, 0.432, 0.526, 1.01],
]
const wheelbase = (bike: number) => geometry[bike][0] + geometry[bike][1]
const g = 9.81
const mf = 8.6, mr = 13.5
export const rollingRadius = 0.314
// Integrate circumferential speed u = radius * omega. Effective wheel mass
// is inertia / radius². Solve the stiff adhesive part of the tire curve
// implicitly at the end of the step, with a sliding branch past peak slip.
function contact(u: number, v: number, applied: number, limit: number, inertia: number, dt: number) {
  const delta = u + (applied * dt) / inertia - v
  const speed = Math.max(2.4, v)
  const linear = delta / ((0.105 * speed) / limit + dt / inertia)
  const slide = clamp((Math.abs(delta) - (limit * dt) / inertia) / speed - 0.105, 0, 0.55)
  return clamp(linear, -limit, limit) * (1 - 0.42 * slide)
}
function cornerMargin(lateralDemand: number, friction: number) {
  return Math.sqrt(1 - clamp(lateralDemand / (g * friction), 0, 0.94) ** 2)
}
function suspension(x: number, dx: number, target: number, rate: number, dt: number, wheel: number) {
  const speed = dx + wheel
  // Compression valves let sharp impacts through. Rebound is slower, so
  // the rear wheel settles without kicking the chassis back up.
  const damping = speed > 0 ? 1.16 : 1.52
  const valve = speed / (1 + Math.abs(speed) * 0.255)
  const bumpStop = Math.max(0, x - 0.049) * 1.75 + Math.min(0, x + 0.029) * 1.1
  return dx + ((target - x - bumpStop) * rate * rate - damping * rate * valve) * dt
}
// One absolute X/Z coordinate system for the rendered tiles and wheel contacts.
export type FreeTerrain = {
  height(x: number, z: number): number
  loose(x: number, z: number): number
  trailX(z: number): number
  trailCover?(x: number, z: number): number
  trailHeading(x: number, z: number): number
}
function freeFootprint(terrain: FreeTerrain, s: number, d: number, heading: number, front: number, rear: number) {
  const sin = Math.sin(heading), cos = Math.cos(heading)
  const height = (forward: number, right: number) =>
    terrain.height(d + forward * sin + right * cos, -s - forward * cos + right * sin)
  const hf = height(front, 0), hr = height(-rear, 0)
  const base = front + rear
  const y = (hf * rear + hr * front) / base
  return {
    x: d, y, z: -s,
    grade: (hf - hr) / base,
    bank: (height(0, 0.45) - height(0, -0.45)) / 0.9,
    curve: 2 * (y - height(0, 0)) / (front * rear),
  }
}
export class Ride {
  state = blank()
  shiftDelay = 0
  target = 0
  predict = 0
  collisions = 0
  stoneHeight?: (s: number, x: number, z: number, fx: number, fz: number) => number
  freeTerrain?: FreeTerrain
  private flight?: { y: number; vy: number; pitch: number; rate: number; clear: boolean }
  private settling?: { remaining: number; rate: number }
  private support?: {
    state: State; s: number; d: number; heading: number; speed: number; time: number; climb: number; steady: number
    road: Road; terrain?: FreeTerrain; bike: number; collisions: number
    pose: ReturnType<Ride['groundPose']>
  }

  cancelFlight() {
    this.settling = this.flight = this.support = undefined
    this.state.lift = this.state.airGrade = 0
    this.state.stoneF = this.state.stoneR = 0
  }

  constructor(public road: Road) {}
  get c() {
    return this.road.c
  }
  get bike() {
    return bikes[this.c.bike]
  }
  get freeRoam() {
    return Boolean(this.freeTerrain)
  }
  get onTrail() {
    const { freeTerrain, state: { s, d } } = this
    return Boolean(freeTerrain && this.c.trail && (freeTerrain.trailCover
      ? freeTerrain.trailCover(d, -s) > 0.55 : Math.abs(d - freeTerrain.trailX(-s)) <= 2.1))
  }
  get offRoad() {
    return this.freeRoam || Math.abs(this.state.d) > this.c.width / 2
  }
  get dirt() {
    return this.freeTerrain ? this.freeTerrain.loose(this.state.d, -this.state.s)
      : Math.max(this.c.surface, loose(this.c, this.state.d))
  }
  frame(s: number): Sample {
    return this.freeTerrain
      ? { x: 0, y: 0, s, k: 1, curv: 0, grade: 0, yaw: 0, nx: 1, nz: 0, bank: 0 }
      : this.road.at(s)
  }
  pose(p = this.frame(this.state.s)) {
    const ground = this.groundPose(p)
    const { lift, airGrade, stoneF, stoneR } = this.state
    // Wheel support shifts the axle chord. The model already subtracts
    // suspension compression from that chord, so apply no second body kick.
    if (stoneF || stoneR) {
      const [front, rear] = geometry[this.c.bike]
      ground.y += (rear * stoneF + front * stoneR) / (front + rear)
      ground.grade += (stoneF - stoneR) / (front + rear)
    }
    const grade = ground.grade + airGrade
    // During touchdown rotate about the supported axle. The same pose is
    // reconstructed for interpolated frames without saving transient dynamics.
    if (!airGrade) return { ...ground, y: ground.y + lift, grade }
    const [front, rear] = geometry[this.c.bike]
    const delta = Math.sin(Math.atan(grade)) - Math.sin(Math.atan(ground.grade))
    return { ...ground, y: ground.y + Math.max(lift, -front * delta, rear * delta), grade }
  }
  private groundPose(p = this.frame(this.state.s)) {
    return this.groundPoseAt(p.s, this.state.d, this.state.heading, p)
  }
  private groundPoseAt(s: number, d: number, heading: number, p = this.frame(s)) {
    const [front, rear] = geometry[this.c.bike]
    if (this.freeTerrain) return freeFootprint(this.freeTerrain, p.s, d, heading, front, rear)
    if (Math.abs(d) + Math.abs(Math.sin(heading)) * Math.max(front, rear) > this.c.width * 0.5)
      return footprint(this.road, p, d, heading, front, rear)
    return { ...point(p, d), grade: p.grade, bank: p.bank, curve: 0 }
  }
  recover() {
    const m = this.state
    Object.assign(m, blank(), this.freeTerrain
      ? { s: m.s, d: m.d, km: m.km, heading: m.heading, clock: m.clock }
      : { s: m.s, km: m.km, d: this.c.width * 0.25, auto: m.auto })
    this.cancelFlight()
    this.shiftDelay = this.predict = 0
  }
  shift(by: number) {
    const m = this.state,
      next = clamp(m.gear + by, 1, 6)
    if (
      this.shiftDelay > 0 ||
      m.gear === next ||
      m.v * this.bike.ratios[next - 1] * 30.41 > this.bike.red * 1.035
    )
      return
    m.gear = next
    this.shiftDelay = 0.16
  }
  tick(input: RideInput, wet: number, snow: number, dt = step) {
    const m = this.state, p = this.frame(m.s), prior = this.support
    const continuous = prior?.state === m && prior.s === m.s && prior.d === m.d &&
      prior.heading === m.heading && prior.collisions === this.collisions && prior.bike === this.c.bike &&
      prior.road === this.road && prior.terrain === this.freeTerrain
    if (!continuous) this.cancelFlight()
    const before = continuous ? prior.pose : this.groundPose(p)
    let after: typeof before
    const flight = this.flight
    const v = m.v
    const heading = m.heading
    const sin = Math.sin(heading), cos = Math.cos(heading)
    let rise = 0
    let time = 0
    let climb = 0, steady = 0
    if (flight) {
      // In flight wheel torque can change wheel spin, not the bike trajectory.
      // Preserve tangential world velocity by adjusting the road-frame heading.
      const forward = v * cos - m.side * sin, across = v * sin + m.side * cos
      const move = this.freeTerrain
        ? { s: m.s + forward * dt, d: m.d + across * dt }
        : offset(p, m.d, forward * dt, across * dt)
      m.s = move.s
      m.d = move.d
      if (!this.freeTerrain) m.heading -= this.frame(m.s).yaw - p.yaw
      m.clock += dt
      this.shiftDelay -= dt
      if (this.freeTerrain || Math.abs(input.turn) > 0.06 || input.brake > 0.04 || input.rear) m.auto = false
      m.gas = damp(m.gas, input.gas, 7, dt)
      m.frontBrake = damp(m.frontBrake, input.brake, 13, dt)
      m.rearBrake = damp(m.rearBrake, input.rear, 16, dt)
      m.brake = Math.max(m.frontBrake, m.rearBrake)
      m.burnout = m.drift = m.acc = m.yawRate = 0
      m.absActive = m.tcActive = false
      m.loadF = m.loadR = m.waterF = m.waterR = 0
      m.bar = damp(m.bar, input.turn * 0.12, 15, dt)
      m.rollRate = damp(m.rollRate, 0, 12, dt)
      m.lean = damp(m.lean, 0, 3, dt)
      m.fork = damp(m.fork, -0.04, 12, dt)
      m.shock = damp(m.shock, -0.035, 12, dt)
      m.forkRate = m.shockRate = 0
      const ratio = this.bike.ratios[m.gear - 1]
      const spin = this.bike.red / (30.41 * ratio)
      const oldF = m.wheelF, oldR = m.wheelR
      m.wheelF *= Math.exp(-7 * m.frontBrake * dt)
      m.wheelR = damp(m.wheelR, Math.max(m.wheelR, spin), 0.6 * m.gas * (1 - m.rearBrake), dt)
      m.wheelR *= Math.exp(-9 * m.rearBrake * dt)
      m.slipF = m.slipR = 0
      m.rpm = damp(m.rpm, clamp(m.wheelR * ratio * 30.41, this.bike.idle, this.bike.red), 21, dt)
      m.frontAngle = (m.frontAngle + m.wheelF * dt / rollingRadius) % (2 * Math.PI)
      m.angle = (m.angle + m.wheelR * dt / rollingRadius) % (2 * Math.PI)
      m.km += Math.hypot(v, m.side) * dt / 1000
      flight.y += (flight.vy - g * dt * 0.5) * dt
      flight.vy -= g * dt
      after = this.groundPose()
      const [front, rear, bias] = geometry[this.c.bike]
      const mass = this.bike.mass + 77
      // Wheel inertia is effective mass times radius squared. Positive drive
      // reacts nose-up. Gravity changes the velocity, not the pitch rate.
      const spinChange = mf * (m.wheelF - oldF) + mr * (m.wheelR - oldR)
      const pitchInertia = mass * (front + rear) ** 2 * 0.253
      flight.rate = clamp(flight.rate + rollingRadius * spinChange / pitchInertia, -0.75, 0.75)
      const gap = flight.y - after.y
      // The rear tire can still track the lip as the front clears. Release
      // this constraint permanently once there is clearance at both axles.
      const pitch = clamp(flight.pitch + flight.rate * dt, -0.55, 0.55)
      const groundPitch = Math.atan(after.grade)
      const offsetY = Math.sin(pitch) - Math.sin(groundPitch)
      if (gap > Math.max(-front * offsetY, rear * offsetY) + 0.06) flight.clear = true
      if (!flight.clear && gap > 0 && flight.vy > 0) {
        // Limit departure attitude only as far as needed to clear the lip.
        const allowed = Math.max(0, gap - 0.001)
        flight.pitch = Math.asin(Math.sin(groundPitch) + clamp(offsetY, -allowed / front, allowed / rear))
      } else flight.pitch = pitch
      const grade = Math.tan(flight.pitch)
      const angle = Math.sin(flight.pitch) - Math.sin(groundPitch)
      // Stop at the first wheel contact, rather than letting a pitched bike
      // sink until the centre of its axle chord reaches the ground.
      const contact = Math.max(-front * angle, rear * angle)
      if (flight.y <= after.y + contact) {
        this.flight = undefined
        const scale = Math.hypot(1, after.grade)
        const impact = clamp(((after.y - before.y) / dt - flight.vy) / scale, 0, 9)
        const supported = mass * g / scale
        const split = Math.abs(angle) * (front + rear) > 0.005
        m.lift = 0
        m.airGrade = split ? grade - after.grade : 0
        m.loadF = supported * (split ? (angle < 0 ? 1 : 0) : bias)
        m.loadR = supported - m.loadF
        if (m.loadF) m.forkRate = impact * 0.55
        if (m.loadR) m.shockRate = impact * 0.55
        if (split) {
          const separation = Math.abs(angle) * (front + rear)
          this.settling = {
            remaining: clamp(separation / Math.max(1, impact), dt * 2, 0.12),
            rate: impact * 0.3,
          }
        }
        // Inelastic projection onto the landing slope. Ground travel uses
        // horizontal speed on pavement, along-surface speed on loose soil.
        const tangent = Math.max(0, (m.v + flight.vy * after.grade) / scale)
        m.v = tangent / scale * Math.hypot(1, after.grade * (this.freeRoam ? 1 : this.dirt))
        m.frontRise = m.rearRise = (after.y - before.y) / dt
      } else {
        m.lift = flight.y - after.y
        m.airGrade = grade - after.grade
      }
    } else {
      if (this.settling) {
        const { remaining, rate } = this.settling
        if (remaining <= dt) {
          if (m.airGrade > 0) m.forkRate = rate
          else m.shockRate = rate
          m.airGrade = 0
          this.settling = undefined
        } else {
          m.airGrade *= (remaining - dt) / remaining
          this.settling.remaining -= dt
        }
      }
      after = this.driveGround(input, wet, snow, dt, p, before) ?? this.groundPose()
      rise = (after.y - before.y) / dt
      time = continuous ? prior.time + dt : dt
      const distance = Math.hypot(after.x - before.x, after.z - before.z)
      climb = distance > 0 && rise * dt >= distance * 0.1 ? (continuous ? prior.climb : 0) + distance : 0
      // Allow a longer flight only off a sustained, planar ramp. Preserve
      // the tighter rough-terrain preview everywhere else.
      if (climb && Math.abs(after.grade - before.grade) < 0.001)
        steady = (continuous ? prior.steady : 0) + distance
      // Compare the real ground under both axles to a ballistic continuation
      // of the supported path. Requiring sustained approach, a downhill
      // curvature change, and measurable projected clearance rejects spawn/
      // reset transients and tiny ripples. An upward wall cannot satisfy this.
      if (!m.stoneF && !m.stoneR && continuous && time > 0.14 && prior.climb >= wheelbase(this.c.bike) + 1.1 && v > 12
        && before.grade > 0.055 && before.grade < 0.55 && Math.abs(after.grade) < 0.55
        && rise < prior.speed - (g + 4.5) * dt
        && prior.speed > 2.55 && prior.speed < Math.min(7.5, v * 0.54)) {
        const horizon = 0.12
        const forward = v * cos - m.side * sin, across = v * sin + m.side * cos
        const nextFrame = this.frame(m.s)
        const inTime = (t: number) => {
          const next = this.freeTerrain
            ? { s: m.s + forward * t, d: m.d + across * t }
            : offset(nextFrame, m.d, forward * t, across * t)
          return this.groundPoseAt(next.s, next.d, m.heading)
        }
        const ahead = inTime(horizon)
        const ballistic = before.y + (prior.speed - g * (horizon + dt) * 0.5) * (horizon + dt)
        const gap = ballistic - ahead.y
        // Don't treat a tessellated cliff wall as a designed ramp. An
        // ordinary crest must have a plausible runout in the next few metres.
        if (gap > 0.12 && ahead.grade > -0.38) {
          const ramp = prior.steady > 3.5
          let landable = false
          for (let t = 0.22; t <= (ramp ? 2.1 : 1.71); t += 0.1) {
            const runout = inTime(t)
            const arrival = t + dt
            const clearance = before.y + (prior.speed - g * arrival * 0.5) * arrival - runout.y
            if (clearance > (ramp ? 3 : 1.6) || Math.abs(runout.grade) > 0.52) break
            if (clearance <= 0) {
              landable = true
              break
            }
          }
          if (landable) {
            const vy = prior.speed - g * dt
            const y = before.y + (prior.speed - g * dt * 0.5) * dt
            m.lift = Math.max(0, y - after.y)
            m.airGrade = 0
            m.loadF = m.loadR = 0
            m.v /= Math.hypot(1, before.grade * (this.freeRoam ? 1 : this.dirt))
            // A sharp mesh corner is not an instantaneous chassis rotation.
            const pitch = Math.atan(after.grade)
            const rate = clamp((pitch - Math.atan(before.grade)) / dt, -0.32, 0.32)
            this.flight = { y, vy, pitch, rate, clear: false }
          }
        }
      }
    }
    this.support = {
      state: m, s: m.s, d: m.d, heading: m.heading, speed: rise, time, climb, steady,
      road: this.road, terrain: this.freeTerrain, bike: this.c.bike, collisions: this.collisions, pose: after,
    }
  }
  private driveGround(input: RideInput, wet: number, snow: number, dt: number, p: Sample, before: ReturnType<Ride['groundPose']>) {
    const m = this.state,
      c = this.c,
      bike = this.bike,
      free = this.freeTerrain
    const grip = (1 - 0.32 * wet - 0.27 * snow) * (!free && c.surface === 1 ? 0.76 : 1)
    if (free || (input.reverse && m.v < 0.5) || Math.abs(input.turn) > 0.06 || input.brake > 0.04 || input.rear) m.auto = false
    const auto = m.auto,
      v = m.v,
      h = c.handling
    let gas = input.gas,
      brake = input.brake
    this.predict -= dt
    this.shiftDelay -= dt
    if (auto) {
      if (this.predict <= 0) {
        this.target = plan(this.road, m.s, v, grip)
        this.predict = 0.075
      }
      const diff = this.target - v
      gas = clamp(diff * 0.32 + 0.13 + p.grade * 0.86, 0, [0.36, 0.51, 0.7, 1][c.style])
      brake = clamp(-diff * 0.26 - 0.02)
    } else this.predict = 0
    m.gas = damp(m.gas, gas, gas > m.gas ? 5 : 12, dt)
    m.clock += dt
    m.frontBrake = damp(m.frontBrake, brake, 13, dt)
    m.rearBrake = damp(m.rearBrake, input.rear, 16, dt)
    m.brake = Math.max(m.frontBrake, m.rearBrake)
    // A deliberate two-control hold at rest locks only the front contact.
    // Never convert an ordinary braking manoeuvre at speed into wheelspin.
    const holding = !auto && v < 0.55 && brake > 0.7 && gas > 0.55 && !input.rear && m.gear === 1
    m.burnout = damp(m.burnout, +holding, holding ? 8 : 15, dt)
    // Rear pedal + steering initiates a slide. Straight-line rear braking
    // retains the selected ABS setting. Release either control to recover.
    const driftInput =
      auto || brake > 0.1
        ? 0
        : input.rear *
          smooth((v - 4) / 4) *
          Math.sign(input.turn) *
          smooth((Math.abs(input.turn) - 0.16) / 0.55)
    m.drift = damp(m.drift, driftInput, driftInput ? 6.5 : 5.8, dt)
    if (Math.abs(m.drift) < 0.0001 && !driftInput) m.drift = 0
    const slide = Math.abs(m.drift)
    const mass = bike.mass + 77,
      [front, rear, bias, height, mu] = geometry[c.bike],
      base = front + rear
    const a = base * (1 - bias),
      b = base * bias
    if (m.wheelF < 0 || m.wheelR < 0) m.wheelF = m.wheelR = v
    const ratio = bike.ratios[m.gear - 1]
    const rpmFree = bike.idle + 1800 * m.gas
    m.rpm = damp(m.rpm, clamp(m.wheelR * ratio * 30.41, rpmFree, bike.red * 1.015), 21, dt)
    const load = m.rpm / bike.red
    if ((!c.manual || auto) && m.burnout < 0.05 && slide < 0.1 && m.slipR < 0.23) {
      // On the roadster, settle into taller gears when maintaining speed.
      // Leave enough separation to avoid hunting after the ratio change.
      const touring = auto && c.bike === 3
      const up = touring ? 0.565 + 0.23 * m.gas : auto ? 0.79 : 0.94
      if (load > up) this.shift(1)
      else if (load < (touring ? 0.32 : 0.36)) this.shift(-1)
    }
    const peak = [0.75, 0.72, 0.58, 0.62, 0.69, 0.49][c.bike]
    const torque = bike.torque * clamp(1 - 1.24 * (load - peak) ** 2, 0.43, 1)
    const drive =
      load >= 1
        ? 0
        : ((m.gas * torque * ratio * 0.91) / rollingRadius) *
          (1 - 0.88 * smooth((0.16 - this.shiftDelay) / 0.032) * smooth(this.shiftDelay / 0.075)) *
          (h === 0 ? 0.76 : 1)
    const dirt = free ? free.loose(m.d, -m.s) : loose(c, m.d)
    const sin = Math.sin(m.heading),
      cos = Math.cos(m.heading)
    // A bike can straddle the road edge. Sample the two tire tracks, not
    // the centre of the chassis, and keep the inexpensive dry-pavement path.
    m.waterF = m.waterR = m.looseF = m.looseR = 0
    if (free) {
      m.looseF = free.loose(m.d + front * sin, -m.s - front * cos)
      m.looseR = free.loose(m.d - rear * sin, -m.s + rear * cos)
    } else if (wet > 0.0001 || Math.abs(m.d) + Math.abs(sin) * Math.max(front, rear) > c.width * 0.5) {
      const f = offset(p, m.d, front * cos, front * sin)
      const r = offset(p, m.d, -rear * cos, -rear * sin)
      m.looseF = loose(c, f.d)
      m.looseR = loose(c, r.d)
      if (wet > 0.0001) {
        const paved = c.surface === 1 ? 0 : 1 - snow
        m.waterF = waterAt(this.road.at(f.s), f.s, f.d, c.width, wet, paved * (1 - m.looseF))
        m.waterR = waterAt(this.road.at(r.s), r.s, r.d, c.width, wet, paved * (1 - m.looseR))
      }
    }
    const terrain = free
      ? before
      : Math.max(dirt, m.looseF, m.looseR) > 0
        ? footprint(this.road, p, m.d, m.heading, front, rear)
        : undefined
    const terrainWeight = free ? 1 : dirt
    const grade = terrain ? mix(p.grade, clamp(terrain.grade, -0.5, 0.5), terrainWeight) : p.grade
    const bank = terrain ? mix(p.bank, clamp(terrain.bank, -0.32, 0.32), terrainWeight) : p.bank
    // Tread on loose ground loses grip progressively over the gravel apron.
    const shoulder = free ? 0.59 : c.surface ? 0.83 : 0.65
    const frictionF = mu * grip * mix(1, shoulder, m.looseF)
    const frictionR = mu * grip * mix(1, shoulder, m.looseR)
    const friction = mix(frictionR, frictionF, bias)
    const resistance = 0.125 + dirt * (0.46 + 0.00195 * v * v)
    const drag = 0.6125 * bike.drag * v * v + mass * (resistance + g * grade)
    const engineBrake = mass * (1 - m.gas) * (0.31 + load * 1.48) * clamp(v / 3)
    // Road vertical curvature changes total normal load on crests and in dips.
    const pf = this.frame(m.s + front / p.k),
      pr = this.frame(m.s - rear / p.k)
    const vertical = terrain ? clamp(v * v * terrain.curve * 0.28, -2.7, 3.4) : 0
    const normal =
      mass *
      clamp(
        g / Math.hypot(1, grade) + mix((v * v * (pf.grade - pr.grade)) / base, vertical, terrainWeight),
        3,
        16,
      )
    m.transfer = damp(m.transfer, (-mass * height * (m.acc + g * grade)) / base, 14, dt)
    m.loadF = clamp(normal * bias + m.transfer, 0.045 * normal, 0.963 * normal)
    if (this.settling) m.loadF = m.airGrade < 0 ? normal : 0
    m.loadR = normal - m.loadF
    // Keep the planner on the weather average. Modulate only the contact
    // limits, so passing through a dip cannot jerk the cruise target.
    const capF = m.loadF * frictionF * (1 + 0.15 * (wet - m.waterF)),
      capR = m.loadR * frictionR * (1 + 0.15 * (wet - m.waterR))
    const split = clamp(m.loadF / normal + 0.04, 0.6, 0.94)
    const service = m.frontBrake * mass * bike.brakes
    const demandF = service * split,
      demandR = Math.max(service * (1 - split), m.rearBrake * mass * 5.9)
    const lateralDemand = Math.abs(m.yawRate * v)
    const marginF = cornerMargin(lateralDemand, frictionF),
      marginR = frictionR === frictionF ? marginF : cornerMargin(lateralDemand, frictionR)
    const abs = c.abs && v > 1.2,
      tc = c.traction || auto
    const stopF = abs ? Math.min(demandF, capF * marginF * 0.975) : demandF
    const rearLimit = abs ? Math.min(demandR, Math.max(0, capR * marginR * 0.955 - engineBrake)) : demandR
    const stopR = holding ? 0 : rearLimit * (1 - slide * smooth(m.gas / 0.5))
    const assisted = tc
      ? Math.min(drive, capR * marginR * 0.975) * (1 - smooth((m.slipR - 0.13) / 0.28))
      : drive
    // Feed torque to the rear contact while the front patch is held. The
    // speed governor represents clutch modulation below the rev limiter.
    const spinSpeed = (0.87 * bike.red) / (ratio * 30.41)
    const motor = holding
      ? Math.min(drive, Math.max(0, capR * 0.77 + (spinSpeed - m.wheelR) * 290))
      : mix(assisted, drive, slide)
    m.absActive = abs && (stopF < demandF - 2 || (!holding && rearLimit < demandR - 2))
    m.tcActive = tc && !holding && drive > motor + 2
    const appliedR = motor - stopR - engineBrake
    // Couple axle inertia to chassis speed with two predictor/corrector passes.
    let fxF = 0,
      fxR = 0,
      next = v
    for (let j = 0; j < 2; j++) {
      fxF = contact(m.wheelF, next, -stopF, capF, mf, dt)
      fxR = contact(m.wheelR, next, appliedR, capR, mr, dt)
      next = Math.max(0, v + ((fxF + fxR - drag) * dt) / mass)
    }
    m.wheelF = Math.max(0, m.wheelF + ((-stopF - fxF) * dt) / mf)
    m.wheelR = clamp(m.wheelR + ((appliedR - fxR) * dt) / mr, 0, (1.04 * bike.red) / (ratio * 30.41))
    m.v = Math.min(90, next)
    if (holding || ((m.brake > 0.05 || gas < 0.01) && m.v < 0.1)) {
      m.v = m.wheelF = 0
      if (!holding && m.wheelR < 0.4) m.wheelR = 0
    }
    // Walking assist is independent of the forward gears. Never engage
    // while riding at speed. Gravity can roll a stalled bike down a hill,
    // while either brake holds it and throttle takes up drive after stopping.
    const back = m.backSpeed
    const stop = brake > 0.04 || input.rear > 0.04
    const request = !auto && input.reverse && v < 0.5 && gas < 0.05 && !stop
    if (request && v > 0) {
      // Take up the last few centimetres of forward motion before changing direction.
      m.v = m.wheelF = m.wheelR = Math.max(0, v - 4 * dt)
    }
    const reverse = request && v === 0
    const slope = terrain ? before.grade : p.grade * cos + p.bank * sin
    const rollback = !auto && !stop && gas < 0.01 && v === 0 && slope > 0.12
      && (back > 0 || Math.abs(input.turn) < 0.06)
    const walking = back > 0 || reverse || rollback
    if (walking) {
      const gravity = g * slope / Math.hypot(1, slope)
      let rate = -2.5
      if (stop) rate = -6
      else if (gas > 0.04 || auto) rate = -4
      else if (reverse) rate = clamp(2 + gravity, 0.75, 3.5)
      else if (rollback) rate = gravity - 0.7
      m.backSpeed = clamp(back + rate * dt, 0, 1.8)
      m.v = m.side = m.burnout = m.drift = m.gas = 0
      m.wheelF = m.wheelR = -m.backSpeed
      m.absActive = m.tcActive = false
    }
    const linear = m.v - m.backSpeed
    m.acc = (linear - (v - back)) / dt
    m.slipF = (m.wheelF - linear) / Math.max(m.v, 2.4)
    m.slipR = (m.wheelR - linear) / Math.max(m.v, 2.4)
    const motion = walking ? -(back + m.backSpeed) * 0.5 : v
    m.angle = (m.angle + ((walking ? motion : m.wheelR) * dt) / rollingRadius) % (2 * Math.PI)
    m.frontAngle = (m.frontAngle + ((walking ? motion : m.wheelF) * dt) / rollingRadius) % (2 * Math.PI)

    // Road-frame velocity includes lateral tire slip. The rider requests roll
    // through a damped steering input, never an instantaneous heading change.
    const forward = motion * cos - m.side * sin
    const across = motion * sin + m.side * cos
    const travel = 1 / Math.hypot(1, walking ? slope : grade * terrainWeight)
    const move = free
      ? { s: m.s + forward * travel * dt, d: m.d + across * travel * dt }
      : offset(p, m.d, forward * travel * dt, across * travel * dt)
    const ds = (move.s - m.s) / dt
    const fast = smooth((v - 6) / 25)
    const steering = input.turn * (0.74 + 0.26 * Math.abs(input.turn))
    m.steer = damp(m.steer, auto ? 0 : steering, (steering ? 5.7 : 9) + h * 0.65 - fast, dt)
    m.freeTurn = Math.abs(input.turn) > 0.09 ? 1 : Math.max(0, m.freeTurn - dt * 1.7)
    const maxLat = Math.min(
      g * Math.tan(((bike.lean - (h === 0 && !auto ? 6 : 0)) * Math.PI) / 180),
      g * friction * 0.96,
    )
    const omega = auto ? 2.55 : 2.1
    const lane = clamp(m.d, -c.width / 2, c.width / 2)
    const follow = (v * v * p.curv) / (1 - p.curv * lane)
    const preview = auto ? this.road.at(m.s + ds * 0.19).curv : p.curv
    const tracking =
      (v * v * preview) / (1 - preview * lane) -
      omega * omega * (m.d - c.width * 0.25) -
      2 * omega * across
    // A deliberate steering input takes priority over edge assist. Release
    // the road-relative damping on the shoulder so a rider can turn around.
    const facing = smooth((Math.cos(m.heading) - 0.35) / 0.45)
    const aligned =
      (1 - dirt) * facing * (1 - smooth(m.freeTurn)) * (1 - smooth((Math.abs(m.heading) - 0.035) / 0.13))
    const edge =
      !free && c.assist && m.d * across > 0 ? smooth((Math.abs(m.d) - c.width * 0.32) / (c.width * 0.155)) : 0
    // Only nudge an unintended outward drift. A released bar requests
    // upright travel, never a return to a particular lane or heading.
    const correction = (h === 0 && c.assist ? follow : 0) - edge * clamp(across * 1.3, -2, 2)
    const manual =
      m.steer * maxLat * (1 - (0.14 - h * 0.045) * fast - 0.12 * slide) + (free ? 0 : aligned * correction)
    // When taking over far from the lane, leave space to unwind the lean
    // and brake lateral motion before the opposite shoulder.
    const error = c.width * 0.25 - m.d
    const approach =
      Math.sign(error) *
      Math.min(0.35 * v, Math.sqrt(maxLat * 0.74 * Math.abs(error)), Math.abs(error) * 1.15)
    const rejoin = follow + 3.2 * (approach - across)
    const guide = mix(tracking, rejoin, smooth((Math.abs(error) - 0.7) / 1.9))
    const demand = clamp(auto ? guide : manual, -maxLat, maxLat)
    const targetRoll = Math.atan(clamp(demand, -v * v * 0.32, v * v * 0.32) / g)
    const response = auto ? 8.8 + bike.rate * 0.68 : 6.8 + bike.rate * 0.27 + 0.45 * h - 1.4 * fast
    const rollAccel =
      (targetRoll - m.lean) * response ** 2 - (auto ? 1.79 : 1.94) * response * m.rollRate
    const maxRate = 1.35 + 0.22 * h + bike.rate * 0.031 - 0.37 * fast
    m.rollRate = auto
      ? m.rollRate + rollAccel * dt
      : clamp(m.rollRate + clamp(rollAccel, -12, 12) * dt, -maxRate, maxRate)
    m.lean += m.rollRate * dt
    const ay = g * Math.tan(m.lean)
    const desiredYaw = clamp(ay / Math.max(2, v), -0.34 * v, 0.34 * v)
    const speed = Math.max(3.5, v)
    const availableF =
      Math.sqrt(Math.max(0, capF * capF - fxF * fxF)) * clamp(1.14 - Math.abs(m.slipF), 0.08, 1)
    const availableR =
      Math.sqrt(Math.max(0, capR * capR - fxR * fxR)) *
      clamp(1.14 - Math.abs(m.slipR), 0.08, 1) *
      (1 - 0.56 * slide)
    // Linear bicycle model with camber thrust, finite yaw inertia and
    // friction-circle saturation. Solve lateral velocity and yaw together.
    const cf = 15.2 * m.loadF,
      cr = 16.6 * m.loadR,
      inertia = mass * base * base * 0.253
    const camber = m.lean * 0.039
    const alphaR = cr ? ((ay + g * bank) * mass * (1 - bias)) / cr : 0,
      alphaF = cf ? ((ay + g * bank) * mass * bias) / cf : 0
    const sideError = (m.side - b * m.yawRate) / speed + alphaR - camber
    const steer =
      (base * desiredYaw) / speed + alphaF - alphaR + 0.21 * (desiredYaw - m.yawRate) + sideError * 0.89
    // Balance a slide by steering toward the velocity vector. Rear grip
    // breaks first, then countersteer as the chassis rotates into the turn.
    const slipAngle = Math.atan2(m.side, speed)
    const driftYaw = desiredYaw * 0.63 + 3.2 * (m.drift * 0.21 + slipAngle)
    const balance =
      (m.side + a * m.yawRate) / speed - camber + 0.17 * (driftYaw - m.yawRate) + alphaF * 0.32
    const slideAssist = smooth(slide / 0.45)
    const counter = clamp((targetRoll - m.lean) * 0.041, -0.032, 0.032) * clamp(v / 8)
    m.bar = damp(m.bar, clamp(mix(steer - counter, balance, slideAssist), -0.47, 0.47), 28, dt)
    const kf = cf / speed,
      kr = cr / speed
    const u = m.side - dt * (v * m.yawRate + g * bank)
    const lf = cf * (m.bar + camber) - kf * (u + a * m.yawRate),
      lr = cr * camber - kr * (u - b * m.yawRate)
    const aa = 1 + kf * dt * (1 / mass + (a * a) / inertia),
      bb = kf * dt * (1 / mass - (a * b) / inertia)
    const cc = kr * dt * (1 / mass - (a * b) / inertia),
      dd = 1 + kr * dt * (1 / mass + (b * b) / inertia)
    const det = aa * dd - bb * cc
    const fyF = clamp((dd * lf - bb * lr) / det, -availableF, availableF)
    const fyR = clamp((aa * lr - cc * lf) / det, -availableR, availableR)
    const rolling = clamp((v - 1) / 3)
    m.yawRate = mix(
      desiredYaw,
      clamp(m.yawRate + (dt * (a * fyF - b * fyR)) / inertia, -1.45, 1.45),
      rolling,
    )
    m.side = clamp(u + (dt * (fyF + fyR)) / mass, -0.28 * v, 0.28 * v) * rolling
    // Below balancing speed the rider can paddle a stalled bike around.
    // When backing up the steering curvature reverses with wheel travel.
    if (walking) {
      m.side = 0
      m.bar = m.steer * 0.48
      m.yawRate = motion * Math.tan(m.bar) / base
    } else if (!auto && !holding && Math.abs(input.turn) > 0.06 && v < 1) {
      const pivot = 1 - smooth(v)
      m.bar = mix(m.bar, m.steer * 0.48, pivot)
      m.yawRate = mix(m.yawRate, m.steer * 0.72, pivot)
    }
    m.heading += m.yawRate * dt - (free ? 0 : terrain ? this.road.at(move.s).yaw - p.yaw : p.curv * p.k * ds * dt)
    if (free && Math.abs(m.heading) > Math.PI) m.heading = Math.atan2(Math.sin(m.heading), Math.cos(m.heading))
    m.d = move.d
    m.s = move.s
    m.km += (Math.hypot(motion, m.side) * dt) / 1000
    // Wheel travel about static sag. Road texture reaches each axle in turn.
    const rough = mix(c.surface === 1 ? 0.0035 : 0.00135, 0.0018, dirt)
    const bump = (s: number) =>
      rough *
      (Math.sin(s * 1.67 + Math.sin(s * 0.417) * 2) +
        0.35 * Math.sin(s * 3.29 + 0.8 * Math.cos(0.292 * s))) *
      clamp(v * 0.42)
    let wheelF = 0,
      wheelR = 0
    let after: typeof before | undefined
    if (terrain) {
      after = free
        ? freeFootprint(free, m.s, m.d, m.heading, front, rear)
        : footprint(this.road, this.road.at(m.s), m.d, m.heading, front, rear)
      const rise = (after.y - terrain.y) / dt
      const rotation = (after.grade - terrain.grade) / dt
      // Remove sustained climbing speed. Only the change in vertical
      // velocity between the axle and sprung mass compresses the springs.
      const vf = rise + front * rotation,
        vr = rise - rear * rotation
      m.frontRise = damp(m.frontRise, vf, 9, dt)
      m.rearRise = damp(m.rearRise, vr, 9, dt)
      wheelF = clamp((vf - m.frontRise) * m.looseF, -3.5, 3.5)
      wheelR = clamp((vr - m.rearRise) * m.looseR, -3.2, 3.2)
    } else {
      m.frontRise = m.rearRise = v * p.grade
    }
    // Keep discontinuous props out of the sustained-ramp detector. Query the
    // same absolute X/Z footprint before and after a render-origin rebase.
    if (!free && this.stoneHeight && (terrain || m.stoneF || m.stoneR)) {
      const pose = after ?? this.groundPose()
      const yaw = this.road.at(m.s).yaw + m.heading
      const fx = Math.sin(yaw), fz = -Math.cos(yaw)
      const f = m.loadF ? this.stoneHeight(m.s, pose.x + fx * front, pose.z + fz * front, fx, fz) : 0
      const r = m.loadR ? this.stoneHeight(m.s, pose.x - fx * rear, pose.z - fz * rear, fx, fz) : 0
      const df = f - m.stoneF, dr = r - m.stoneR
      m.stoneF = f
      m.stoneR = r
      wheelF += clamp(df / dt, -4, 4)
      wheelR += clamp(dr / dt, -4, 4)
      // Charge positive climb work once per axle. Smooth the low-speed
      // limit so a throttle input can crawl across without a stop impulse.
      const work = g * (bias * Math.max(0, df) + (1 - bias) * Math.max(0, dr))
      if (work > 0 && !walking) {
        const beforeSpeed = m.v
        m.v /= Math.sqrt(1 + 2 * work / Math.max(1, m.v ** 2))
        m.acc += (m.v - beforeSpeed) / dt
        // Wheel inertia carries through the bump. Report the resulting slip
        // to the next traction-control step instead of the pre-climb slip.
        m.slipF = (m.wheelF - m.v) / Math.max(m.v, 2.4)
        m.slipR = (m.wheelR - m.v) / Math.max(m.v, 2.4)
      }
    }
    const rate = (16 + bike.rate * 0.74) * (1 - 0.19 * dirt),
      spring = mass * rate * rate * 0.5
    const phase = free ? m.s * 0.74 + m.d * 0.67 : m.s
    const projected = cos * 0.74 + sin * 0.67
    const dive = (m.loadF - mass * g * bias) / spring + bump(free ? phase + front * projected : pf.s)
    const squat = (m.loadR - mass * g * (1 - bias)) / (spring * 1.24) + bump(free ? phase - rear * projected : pr.s)
    if (!m.loadF) wheelF = 0
    if (!m.loadR) wheelR = 0
    m.forkRate = suspension(m.fork, m.forkRate, dive, rate, dt, wheelF)
    m.shockRate = suspension(m.shock, m.shockRate, squat, rate * 1.1, dt, wheelR)
    m.fork = clamp(m.fork + (m.forkRate + wheelF) * dt, -0.043, 0.078)
    m.shock = clamp(m.shock + (m.shockRate + wheelR) * dt, -0.038, 0.068)
    // In free roam the terrain axle solver and presentation share one pose.
    return free ? after : undefined
  }
}
