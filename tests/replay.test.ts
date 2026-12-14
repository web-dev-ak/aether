import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { defaults } from '../src/config'
import { Ride, step, idleInput } from '../src/physics'
import { Road } from '../src/road'
import { Presentation } from '../src/presentation'
import { contactSolver, Obstacles } from '../src/contact'
import { generate } from '../src/terrain'

type Command = typeof idleInput & { tick: number; auto: boolean; weather: number }
const tape: Command[] = JSON.parse(readFileSync('docs/benchmarks/m0-01/alpine-input.json', 'utf8'))

test('recorded turnout, brake and shift replay at identical ticks under six frame schedules', async () => {
  const config = { ...defaults, cruise: 132 }
  const solve = await contactSolver()
  const tiles = [-1, 0, 1].map((i) => new Obstacles(generate(config, i)))
  function replay(schedule: number[]) {
    const ride = new Ride(new Road({ ...config }))
    const view = new Presentation(ride)
    const m = ride.state
    Object.assign(m, { v: 4, d: config.width * 0.25, rpm: 1800 })
    let index = 0,
      tick = 0,
      frame = 0,
      accumulator = 0
    const checkpoints = []
    while (tick < 2880) {
      accumulator += Math.min(0.115, schedule[frame++ % schedule.length] * 0.001)
      while (accumulator >= step && tick < 2880) {
        if (tape[index + 1]?.tick === tick) index++
        const action = tape[index]
        if (action.tick === tick) {
          if (action.auto !== m.auto) ride.predict = 0
          m.auto = action.auto
          ride.c.weather = action.weather
        }
        view.beforeStep()
        ride.tick(action, 0, 0)
        if (ride.offRoad) for (const tile of tiles) tile.resolve(ride)
        solve(ride, view.previous.d)
        accumulator -= step
        if (++tick % 120 === 0)
          checkpoints.push([m.s, m.d, m.v, m.heading, m.gear, m.fork, m.shock])
      }
      view.sample(accumulator)
    }
    expect(ride.collisions).toBe(0)
    expect(m.auto).toBe(true)
    expect(m.gear).toBeGreaterThan(1)
    expect(m.s).toBeGreaterThan(256)
    expect(Math.min(...checkpoints.map((p) => p[1]))).toBeLessThan(-20)
    expect(Math.abs(m.d - config.width / 4)).toBeLessThan(0.25)
    return checkpoints
  }
  const reference = replay([1000 / 120])
  for (const hz of [30, 60, 90, 144]) expect(replay([1000 / hz])).toEqual(reference)
  expect(replay([6.9, 20.8, 13.9, 41.7, 62.5, 16.7, 11.1, 145])).toEqual(reference)
})
