// @vitest-environment node
import { expect, test } from 'vitest'
import { bikes, defaults, toSpeed } from '../src/config'
import { drawCluster } from '../src/instrument'
import { Ride } from '../src/physics'
import { Road } from '../src/road'

test('Spectre wide display tracks speed units, gear, ABS and its own shift threshold', () => {
  const ride = new Ride(new Road({ ...defaults, bike: bikes.findIndex((b) => b.id === 'spectre') }))
  Object.assign(ride.state, { v: 24, gear: 3, rpm: ride.bike.red * 0.98, absActive: true })
  const labels: string[] = []
  const lamps: string[] = []
  const ctx = {
    canvas: { width: 520, height: 260 },
    fillStyle: '',
    fillText(value: string) {
      labels.push(value)
    },
    fillRect(this: { fillStyle: string }, x: number, y: number) {
      if (x >= 375 && y === 14) lamps.push(this.fillStyle)
    },
    createLinearGradient: () => ({ addColorStop() {} }),
    save() {},
    restore() {},
    scale() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
  } as unknown as CanvasRenderingContext2D
  drawCluster(ctx, ride)
  expect(labels).toContain('SPECTRE V4')
  expect(labels).toContain(String(toSpeed(24, false)))
  expect(labels).toContain('km/h')
  expect(labels).toContain('3')
  expect(labels).toContain('ABS')
  expect(labels).toContain(String(Math.round(ride.state.rpm)) + ' RPM')
  expect(lamps).toEqual(['#ffbf61', '#ffbf61', '#ff4d37', '#ff4d37'])
  labels.length = lamps.length = 0
  ride.c.mph = true
  ride.state.absActive = false
  ride.state.tcActive = true
  ride.state.rpm *= 0.66
  drawCluster(ctx, ride)
  expect(labels).toContain(String(toSpeed(24, true)))
  expect(labels).toContain('MPH')
  expect(labels).toContain('TC')
  expect(lamps).toEqual(Array(4).fill('#34404b'))
})
