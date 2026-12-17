// Ignition phases are degrees across two revolutions. The durations model
// acoustic paths in milliseconds, not recordings or a particular muffler.
export const motors = [
  { events: [0, 180, 360, 540], pipe: 2.8, body: 132, rasp: 0.81 },
  { events: [0, 90, 290, 380], pipe: 3.15, body: 128, rasp: 0.94 },
  { events: [0, 360], pipe: 4.36, body: 89, rasp: 0.48 },
  { events: [0, 270], pipe: 3.92, body: 111, rasp: 0.66 },
  { events: [0, 240, 480], pipe: 3.23, body: 139, rasp: 0.74 },
  { events: [0, 315], pipe: 5.34, body: 74, rasp: 0.54 },
  { events: [0, 270], pipe: 4.63, body: 96, rasp: 0.92 },
]
export interface EngineInput {
  voice: number
  rpm: number
  load: number
  revs: number
  shift: number
  brake: number
  // Runtime messages use an event counter so a newer continuous sample
  // cannot erase a shift pulse before the next audio render block.
  shiftSequence?: number
  shiftTime?: number
}
export const idleInput: EngineInput = {
  voice: 0,
  rpm: 1200,
  load: 0,
  revs: 0.1,
  shift: 0,
  brake: 0,
}

// Damped resonances with a peak-normalised band-pass response.
class Resonance {
  private a = 0
  private b = 0
  private k = 0
  private x1 = 0
  private x2 = 0
  private y1 = 0
  private y2 = 0
  tune(rate: number, hz: number, q: number) {
    const w = (2 * Math.PI * hz) / rate,
      alpha = Math.sin(w) / (2 * q)
    this.a = (2 * Math.cos(w)) / (1 + alpha)
    this.b = (alpha - 1) / (alpha + 1)
    this.k = alpha / (1 + alpha)
  }
  tick(x: number) {
    const y = this.k * (x - this.x2) + this.a * this.y1 + this.b * this.y2
    this.x2 = this.x1
    this.x1 = x
    this.y2 = this.y1
    this.y1 = y
    return y
  }
}

// The real-time renderer and offline audition share this allocation-free DSP.
export class Engine {
  private voice = -1
  private rpm = 0
  private gas = 0
  private angle = 720
  private next = 0
  private seed = 381709
  private pressure = 0
  private flame = 0
  private air = 0
  private edge = 0
  private tick = 0
  private cut = 0
  private clunk = 0
  private wasShifting = false
  private lastShift = 0
  private crackle = 0
  private variation = 0
  private uneven = 0
  private blowdown = 0
  private induction = new Resonance()
  private rattle = new Resonance()
  private rush = 0
  private flutter = 0
  private tube = new Float32Array(4096)
  private cursor = 0
  private pipe = 0
  private reflected = 0
  private dc = 0
  private bass = new Resonance()
  private collector = new Resonance()
  private horn = new Resonance()
  private valve = new Resonance()
  private smooth: number
  private release: number
  private rise: number
  private fall: number
  private breath: number
  private ticking: number
  private settle: number
  constructor(public rate: number) {
    const pole = (tau: number) => Math.exp(-1 / (tau * rate))
    this.smooth = 1 - pole(0.024)
    this.release = 1 - pole(0.009)
    this.rise = 1 - pole(0.000134)
    this.fall = pole(0.00165)
    this.breath = pole(0.0044)
    this.ticking = pole(0.00082)
    this.settle = 1 - pole(0.006)
  }
  process(
    control: EngineInput,
    exhaust: Float32Array,
    block: Float32Array,
    start = 0,
    end = exhaust.length,
  ) {
    const profile = motors[control.voice] ?? motors[0]
    if (this.voice !== control.voice) {
      this.voice = control.voice
      this.pipe = Math.max(1, Math.round(profile.pipe * this.rate * 0.001))
      this.bass.tune(this.rate, profile.body, 1.41)
      this.collector.tune(this.rate, profile.body * 2.9, 1.23)
      this.horn.tune(this.rate, profile.body * 5.85, 1.9)
      this.valve.tune(this.rate, 2150, 1.8)
      this.induction.tune(this.rate, profile.body * 1.69, 1.21)
      this.rattle.tune(this.rate, 859, 1.32)
      this.angle = 720
      this.next = 0
      if (!this.rpm) this.rpm = control.rpm
    }
    const trigger =
      control.shiftSequence === undefined
        ? control.shift > 0 && !this.wasShifting
        : control.shiftSequence > this.lastShift
    if (control.shiftSequence !== undefined) this.lastShift = control.shiftSequence
    if (trigger) {
      this.clunk = 1
      this.cut = Math.round(this.rate * 0.067)
    }
    this.wasShifting = control.shift > 0
    const events = profile.events
    const normalise = Math.sqrt(2 / events.length)
    const red = control.revs
    const idle = Math.max(0, 1 - red * 3.5)
    const overrun = Math.min(1, Math.max(0, (red - 0.24) * 2.8)) * (1 - control.load)
    for (let i = start; i < end; i++) {
      this.rpm += (control.rpm - this.rpm) * this.smooth
      const shifting = this.cut > 0
      if (shifting) this.cut--
      this.gas += ((shifting ? 0.01 : control.load) - this.gas) * this.release
      this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
      const noise = this.seed / 2147483648 - 1
      this.angle += this.rpm * (6 / this.rate) * (1 + this.variation)
      if (this.angle >= 720) {
        this.angle -= 720
        this.next = 0
      }
      if (this.next < events.length && this.angle >= events[this.next]) {
        const second = this.next % 2
        this.next++
        this.uneven += 0.37 * (noise - this.uneven)
        this.variation = noise * (0.008 + idle * 0.037) + 0.009 * this.uneven
        const miss = red > 0.994 && noise < 0.4
        const amount =
          (1 + noise * (0.084 + idle * 0.13)) * (second ? (events.length === 2 ? 0.79 : 0.925) : 1)
        const load = Math.sqrt(this.gas)
        const pulse =
          normalise * amount * (miss ? 0.04 : shifting ? 0.09 : 0.23 + 0.8 * load + 0.14 * red)
        this.flame += pulse
        this.blowdown += pulse * (1 + this.uneven * 0.44)
        this.air += 0.28 + 0.72 * load
        this.tick += 0.5 + 0.23 * red
        if (overrun > 0.35 && noise > 0.84 && this.gas < 0.055) this.crackle = 0.24 * overrun
      }
      this.pressure += (this.flame - this.pressure) * this.rise
      this.flame *= this.fall
      this.blowdown *= this.breath
      this.edge += (noise - this.edge) * this.rise
      this.rush += (noise - this.rush) * this.settle
      this.flutter += (this.rush - this.flutter) * this.release
      const irregular = 1 + 0.47 * this.edge * profile.rasp + this.flutter * 1.64
      const source = this.pressure * irregular + this.crackle * this.edge
      this.crackle *= this.breath
      // Bidirectional reflection in the header with a lossy open end.
      const head = this.cursor
      const echo = this.tube[(head - this.pipe) & 4095]
      const tail = this.tube[(head - this.pipe * 2) & 4095]
      this.reflected += (echo - this.reflected) * this.rise
      this.tube[head] = source - 0.55 * this.reflected
      this.cursor = (head + 1) & 4095
      const puff = source + 0.69 * echo - 0.31 * tail
      this.dc += (puff - this.dc) * this.settle
      const pressure = puff - this.dc
      const low = this.bass.tick(pressure)
      const mid = this.collector.tick(pressure)
      const turbulence = this.rush * 4.7 + this.edge * 0.67
      const rough =
        this.induction.tick(this.blowdown * turbulence) +
        0.46 * this.rattle.tick(this.blowdown * this.edge)
      const raw =
        (pressure * 0.58 +
          low * 1.23 +
          mid * 0.73 +
          rough * profile.rasp * 1.56 +
          this.rush * this.gas * 0.83) *
        1.52
      exhaust[i] = raw / (1 + 0.97 * Math.abs(raw))
      const intake = this.horn.tick(this.air * (0.76 * this.edge + 0.48 * noise) + pressure * 0.33)
      const click = this.valve.tick((this.tick + this.clunk) * noise)
      block[i] =
        0.44 * intake +
        0.25 * click +
        0.096 * mid +
        0.14 * this.clunk * this.edge +
        0.05 * control.brake * this.edge
      this.tick *= this.ticking
      this.air *= this.breath
      this.clunk *= 1 - this.smooth
    }
  }
}
