import { expect, it } from 'vitest'
import { Sound } from '../src/audio'
import { defaults } from '../src/config'
import { Ride } from '../src/physics'
import { Road } from '../src/road'
import type { Atmosphere } from '../src/atmosphere'

// Only the scheduled targets matter here. No browser, sound device, oscillators
// or synthesized wind are required to verify the actual game's mixing path.
function rig() {
  const ride = new Ride(new Road({ ...defaults, ambient: 1 }))
  const sound = new Sound(ride.c)
  const param = () =>
    ({
      value: 0,
      setTargetAtTime(this: AudioParam, value: number) {
        this.value = value
        return this
      },
    }) as unknown as AudioParam
  const gain = () => ({ gain: param() }) as GainNode
  const filter = () => ({ frequency: param() }) as BiquadFilterNode
  sound.ctx = { currentTime: 0, state: 'running' } as AudioContext
  sound.master = sound.exhaust = sound.mechanical = gain()
  sound.echo = gain()
  sound.helmet = filter()
  sound.noise = Array.from({ length: 2 }, () => ({ g: gain(), filter: filter() }))
  const update = (paused = false) => sound.update(ride, { rain: 0.5 } as Atmosphere, paused, false)
  return { ride, sound, update }
}

it('mixes tire hiss from both axle contacts and retains water and gravel settings', () => {
  const { ride, sound, update } = rig()
  const tire = sound.noise[1]
  const contact = (looseF: number, looseR: number, waterF = 0) => {
    Object.assign(ride.state, { v: 33, d: 0, looseF, looseR, waterF })
    update()
    return [tire.g.gain.value, tire.filter.frequency.value]
  }
  const dry = contact(0, 0)
  const split = contact(0, 1)
  const dirt = contact(1, 1)
  expect(contact(1, 0)).toEqual(split)
  expect(dry[0]).toBeCloseTo(0.152)
  expect(dirt[0]).toBeGreaterThan(dry[0])
  expect(dirt[1]).toBeLessThan(dry[1])
  for (let i = 0; i < 2; i++) expect(split[i]).toBeCloseTo((dry[i] + dirt[i]) * 0.5)
  const wet = contact(0, 1, 1)
  expect(wet[0] - split[0]).toBeCloseTo(0.08)
  expect(wet[1] - split[1]).toBeCloseTo(825)
  ride.c.surface = 1
  expect(contact(0, 0)).toEqual(dirt)
})

it('uses free-roam tire contacts without inherited road gravel or gallery echoes', () => {
  const { ride, sound, update } = rig()
  const tire = sound.noise[1]
  ride.c.surface = 1
  // 1936/0 is under a paved-route gallery, but is just open terrain off road.
  Object.assign(ride.state, { v: 33, s: 1936, d: 0, looseF: 0.2, looseR: 0.6 })
  update()
  expect(sound.echo.gain.value).toBeCloseTo(0.28)
  expect(tire.g.gain.value).toBeCloseTo(0.262)
  for (const map of [1, 2, 3, 4]) {
    ride.c.offroad = map
    update()
    expect(sound.echo.gain.value).toBe(0)
    expect(tire.g.gain.value).toBeCloseTo(0.196)
    expect(tire.filter.frequency.value).toBeCloseTo(804)
  }
  ride.c.offroad = 0
  update()
  expect(sound.echo.gain.value).toBeCloseTo(0.28)
  expect(tire.g.gain.value).toBeCloseTo(0.262)
})

it('retires outstanding shifts on pause, recovery, bike changes and device interruption', () => {
  const { ride, sound, update } = rig()
  ride.state.clock = 1
  update()
  sound.shift(1)
  update(true)
  expect(sound.input.discardThrough).toBe(1)
  sound.shift(1.2)
  ride.recover()
  update()
  expect(sound.input.discardThrough).toBe(2)
  ride.state.clock = 0.3
  sound.shift(0.3)
  ride.c.bike = (ride.c.bike + 1) % 6
  update()
  expect(sound.input.discardThrough).toBe(3)
  sound.mode = 'fallback'
  sound.ctx = { currentTime: 0.4, state: 'suspended' } as AudioContext
  sound.shift(0.5)
  expect(sound.input.discardThrough).toBe(4)
})
