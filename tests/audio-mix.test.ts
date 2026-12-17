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
  sound.master = sound.exhaust = sound.mechanical = sound.echo = gain()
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
