import { idleInput } from './engine'
import { MotorEvents, shiftCapacity, type MotorSample } from './motor-events'
import motorUrl from './motor.worklet?worker&url'
import type { Ride } from './physics'
import type { Settings } from './config'
import { clamp, tunnelShade } from './config'
import type { Atmosphere } from './atmosphere'
export class Sound {
  ctx?: AudioContext
  private standby?: AudioContext
  output!: DynamicsCompressorNode
  master!: GainNode
  buffer!: AudioBuffer
  worklet?: AudioWorkletNode
  mode: 'loading' | 'worklet' | 'fallback' = 'loading'
  input: MotorSample = {
    ...idleInput,
    shiftSequence: 0,
    shiftTime: 0,
    shiftAt: 0,
    discardThrough: 0,
  }
  private fallback?: MotorEvents
  private startup: MotorSample[] = []
  private lastBike = -1
  exhaust!: GainNode
  mechanical!: GainNode
  helmet!: BiquadFilterNode
  drones: { o: OscillatorNode; g: GainNode }[] = []
  noise: { filter: BiquadFilterNode; g: GainNode }[] = []
  rev = 0
  bird = 0
  echo!: GainNode
  constructor(public c: Settings) {}
  // Opening the output device can block the input handler for a full frame
  // or more. Keep it silent and disconnected until the first gesture.
  prepare() {
    if (this.ctx || this.standby || typeof AudioContext === 'undefined') return
    try {
      this.standby = new AudioContext({ latencyHint: 'interactive' })
      void this.standby.suspend()
    } catch {
      // Browsers which require a gesture for construction retry in boot().
    }
  }
  boot() {
    if (this.ctx) {
      void this.ctx.resume()
      return
    }
    const ctx = (this.ctx = this.standby ?? new AudioContext({ latencyHint: 'interactive' }))
    this.standby = undefined
    void ctx.resume()
    const limiter = (this.output = ctx.createDynamicsCompressor())
    limiter.threshold.value = -10
    limiter.ratio.value = 14
    limiter.attack.value = 0.004
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(limiter).connect(ctx.destination)
    this.helmet = ctx.createBiquadFilter()
    this.helmet.type = 'lowpass'
    this.helmet.frequency.value = 8000
    this.helmet.Q.value = -2
    this.helmet.connect(this.master)
    this.exhaust = ctx.createGain()
    this.mechanical = ctx.createGain()
    this.exhaust.gain.value = this.mechanical.gain.value = 0
    const rumble = ctx.createBiquadFilter()
    rumble.type = 'highpass'
    rumble.frequency.value = 32
    this.exhaust.connect(rumble).connect(this.helmet)
    this.mechanical.connect(this.helmet)
    ctx.addEventListener('statechange', () => {
      if (ctx.state !== 'running') {
        this.discardShifts()
        this.send()
      }
    })
    void this.startMotor(ctx)
    const delay = ctx.createDelay()
    delay.delayTime.value = 0.127
    // Early reflections on each side of the listening position.
    for (const pan of [-0.65, 0.65]) {
      const tap = ctx.createDelay(0.08),
        filter = ctx.createBiquadFilter(),
        level = ctx.createGain(),
        out = ctx.createStereoPanner()
      tap.delayTime.value = pan < 0 ? 0.023 : 0.036
      level.gain.value = pan < 0 ? 0.14 : 0.091
      filter.type = 'lowpass'
      filter.frequency.value = 1680
      out.pan.value = pan
      this.helmet.connect(tap).connect(filter).connect(level).connect(out).connect(this.master)
    }
    this.echo = ctx.createGain()
    this.echo.gain.value = 0
    this.master.connect(delay).connect(this.echo).connect(limiter)
    this.buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const channel = this.buffer.getChannelData(0)
    for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
    for (let i = 0; i < 3; i++) {
      const o = ctx.createOscillator(),
        g = ctx.createGain()
      o.frequency.value = [110, 164.81, 220.1][i]
      g.gain.value = 0
      o.connect(g).connect(this.master)
      o.start()
      this.drones.push({ o, g })
    }
    for (const f of [440, 1800, 3500, 840, 110]) {
      const s = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        g = ctx.createGain()
      s.buffer = this.buffer
      s.loop = true
      filter.type = 'lowpass'
      filter.frequency.value = f
      g.gain.value = 0
      s.connect(filter).connect(g).connect(this.master)
      s.start(0, Math.random() * 3)
      this.noise.push({ g, filter })
    }
  }
  private async startMotor(ctx: AudioContext) {
    try {
      await ctx.audioWorklet.addModule(motorUrl)
      const node = new AudioWorkletNode(ctx, 'aether-combustion', {
        numberOfInputs: 0,
        numberOfOutputs: 2,
        outputChannelCount: [1, 1],
      })
      node.connect(this.exhaust, 0)
      node.connect(this.mechanical, 1)
      this.worklet = node
      this.mode = 'worklet'
    } catch {
      // An HTTP LAN preview may lack AudioWorklet. Retain both mix controls.
      const motor = (this.fallback = new MotorEvents(ctx.sampleRate))
      const source = ctx.createScriptProcessor(2048, 0, 2),
        split = ctx.createChannelSplitter(2)
      source.onaudioprocess = (e) =>
        motor.render(
          Math.round(e.playbackTime * ctx.sampleRate),
          e.outputBuffer.getChannelData(0),
          e.outputBuffer.getChannelData(1),
        )
      source.connect(split)
      split.connect(this.exhaust, 0)
      split.connect(this.mechanical, 1)
      this.mode = 'fallback'
    }
    for (const event of this.startup) this.send(event)
    this.startup.length = 0
    this.send()
  }
  private send(sample = this.input) {
    this.worklet?.port.postMessage(sample)
    this.fallback?.post(sample)
  }
  private discardShifts() {
    this.startup.length = 0
    this.input.discardThrough = this.input.shiftSequence
  }
  tone(from: number, to: number, duration: number, gain: number, delay = 0) {
    if (!this.ctx) return
    const ctx = this.ctx,
      s = ctx.createOscillator(),
      g = ctx.createGain(),
      t = ctx.currentTime + delay
    s.frequency.setValueAtTime(from, t)
    s.frequency.exponentialRampToValueAtTime(to, t + duration)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gain, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    s.connect(g).connect(this.master)
    s.start(t)
    s.stop(t + duration + 0.02)
  }
  click() {
    this.boot()
    this.tone(580, 340, 0.088, 0.055 * this.c.ui)
  }
  shift(clock: number) {
    this.input.shiftSequence++
    this.input.shiftTime = clock
    this.input.shiftAt = this.ctx?.currentTime ?? 0
    if (this.ctx?.state !== 'running' && this.mode !== 'loading') this.discardShifts()
    if (this.mode === 'loading') {
      if (this.startup.length === shiftCapacity) this.startup.shift()
      this.startup.push({ ...this.input })
    } else this.send()
  }
  update(ride: Ride, weather: Atmosphere, paused: boolean, flash: boolean) {
    if (!this.ctx) return
    const t = this.ctx.currentTime,
      c = this.c,
      b = ride.bike,
      m = ride.state,
      rpm = Math.max(b.idle, m.rpm, this.rev)
    const helmet = c.camera === 2 || c.camera === 3
    const free = c.offroad > 0
    const tireWater = (m.waterF + m.waterR) * 0.5
    const loose = (m.looseF + m.looseR) * 0.5
    const tireDirt = free ? loose : Math.max(c.surface, loose)
    const set = (v: AudioParam, a: number) => v.setTargetAtTime(a, t, 0.03)
    set(this.master.gain, c.mute ? 0 : paused ? 0.16 : 0.88)
    set(this.echo.gain, free ? 0 : tunnelShade(m.s, m.d, c.width) * 0.28)
    set(this.helmet.frequency, helmet ? 4150 : 8500)
    set(this.exhaust.gain, c.exhaust * (helmet ? 1.08 : 1.24))
    set(this.mechanical.gain, c.engine * (helmet ? 1.38 : 1.06))
    const sample = this.input
    if (paused || m.clock < sample.shiftTime || (this.lastBike >= 0 && this.lastBike !== c.bike))
      this.discardShifts()
    this.lastBike = c.bike
    sample.voice = c.voice === 1 ? 6 : c.bike
    sample.rpm = rpm
    sample.load = clamp(Math.max(m.tcActive ? m.gas * 0.7 : m.gas, this.rev / b.red))
    sample.revs = rpm / b.red
    sample.brake = m.brake
    sample.shift = ride.shiftDelay
    this.send()
    this.drones.forEach(({ g }, i) =>
      set(g.gain, 0.045 * c.music * (0.52 + 0.41 * Math.sin(t * 0.41 + i))),
    )
    const gains = [
      clamp(m.v / 46) ** 1.55 * c.wind * (helmet ? 0.35 : 0.26),
      (m.lift > 0 ? 0 : c.ambient) *
        clamp((m.v + m.burnout * m.wheelR) / 4) *
        (0.032 +
          (0.12 + 0.16 * tireWater + 0.11 * tireDirt) * clamp(m.v / 33) +
          0.32 *
            clamp(
              (Math.max(Math.abs(m.slipF), Math.abs(m.slipR)) - 0.11) * 2 +
                Math.abs(m.drift) * 0.55,
            )),
      weather.rain * c.rain * 0.35,
      c.ambient * (0.066 + 0.022 * Math.sin(t * 0.63)),
      sample.load * c.engine * 0.14,
    ]
    this.noise.forEach(({ g, filter }, i) => {
      set(g.gain, gains[i])
      if (i === 1)
        set(
          filter.frequency,
          970 - 415 * tireDirt + tireWater * 1650 + Math.min(1, Math.abs(m.slipR)) * 620,
        )
      if (!i) set(filter.frequency, 180 + m.v * (helmet ? 9 : 17))
    })
    if (t > this.bird && weather.rain < 0.3 && c.time > 5 && c.time < 20 && m.v < 19) {
      this.bird = t + 6 + Math.random() * 10
      this.tone(2100, 3250, 0.19, 0.019 * c.ambient)
      this.tone(2700, 2180, 0.26, 0.014 * c.ambient, 0.22)
    }
    if (flash) {
      this.tone(98, 31, 2, 0.24 * c.rain, 1.2)
      this.tone(66, 38, 2.9, 0.3 * c.rain, 1.35)
    }
  }
}
