import { clamp, toSpeed } from './config'
import type { Ride } from './physics'

// The cluster is a texture in the scene. All readouts use the same interpolated
// state and units as the HUD. Redline is defined by the selected engine.
export function drawCluster(ctx: CanvasRenderingContext2D, ride: Ride) {
  const { state: m, c, bike: b } = ride
  const speed = String(toSpeed(m.backSpeed || m.v, c.mph)),
    units = c.mph ? 'MPH' : 'km/h'
  const ratio = clamp(m.rpm / b.red)
  const white = '#eef8ff',
    grey = '#b3c6ce',
    red = '#ff4d37',
    cyan = '#85e7ef'
  const text = (
    v: string,
    x: number,
    y: number,
    size: number,
    color = white,
    align: CanvasTextAlign = 'center',
  ) => {
    ctx.textAlign = align
    ctx.fillStyle = color
    ctx.font = 'bold ' + size + 'px Arial'
    ctx.fillText(v, x, y)
  }
  const line = (x: number, y: number, a: number, b: number, width: number, color: string) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(a, b)
    ctx.stroke()
  }
  const status = m.absActive ? 'ABS' : m.tcActive ? 'TC' : ''
  const odometer = (m.km * (c.mph ? 0.621371 : 1)).toFixed(1) + (c.mph ? ' mi' : ' km')
  ctx.save()
  const w = ctx.canvas.width,
    h = ctx.canvas.height
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#233445')
  bg.addColorStop(1, '#060d13')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  if (b.id === 'atlas') {
    const amber = '#ffbc58'
    const trail = ride.offRoad || c.surface === 1
    const theme = trail ? amber : cyan
    ctx.scale(w / 520, h / 260)
    text('ATLAS 1250', 18, 32, 24, white, 'left')
    text(status, 264, 32, 25, amber)
    text(trail ? 'TRAIL' : 'ROAD', 500, 32, 25, theme, 'right')
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i >= 36 ? red : i < Math.round(ratio * 40) ? theme : '#364551'
      ctx.fillRect(20 + i * 12, 46, 10, 19)
    }
    text(speed, 235, 185, 136, white, 'right')
    text(units, 247, 181, 32, grey, 'left')
    line(355, 85, 355, 192, 3, '#50616c')
    text(m.backSpeed ? 'R' : String(m.gear), 430, 184, 123, theme)
    line(20, 206, 498, 206, 3, theme)
    text(odometer, 20, 244, 29, grey, 'left')
    text(Math.round(m.rpm) + ' RPM', 499, 244, 29, grey, 'right')
  } else if (b.id === 'spectre') {
    // A separate V4 layout on the existing wide display. The shift lamps
    // reflect this engine's redline rather than a generic RPM threshold.
    const ice = '#a7efff',
      amber = '#ffbf61'
    ctx.scale(w / 520, h / 260)
    text('SPECTRE V4', 20, 32, 25, white, 'left')
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = ratio >= 0.83 + i * 0.046 ? (i < 2 ? amber : red) : '#34404b'
      ctx.fillRect(375 + 32 * i, 14, 25, 11)
    }
    for (let i = 0; i < 40; i++) {
      const height = 12 + (i * 11) / 39
      ctx.fillStyle = i < Math.round(ratio * 40) ? (i >= 36 ? red : ice) : '#34404b'
      ctx.fillRect(20 + 12 * i, 66 - height, 9, height)
    }
    text('GEAR', 84, 107, 20, grey)
    text(m.backSpeed ? 'R' : String(m.gear), 86, 194, 96, ice)
    line(166, 83, 166, 192, 2, '#5c717e')
    text(speed, 457, 179, 112, white, 'right')
    text(units, 457, 203, 22, grey, 'right')
    line(20, 214, 500, 214, 2, '#547c8a')
    text(odometer, 20, 245, 24, grey, 'left')
    text(status, 259, 245, 24, amber)
    text(Math.round(m.rpm) + ' RPM', 500, 245, 24, grey, 'right')
  } else if (b.id === 'nomad') {
    ctx.translate(w / 2, h / 2)
    const sweep = (k: number) => Math.PI * (0.78 + 1.44 * k)
    const stroke = (start: number, end: number, r: number, width: number, color: string) => {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.arc(0, 0, r, sweep(start), sweep(end))
      ctx.stroke()
    }
    stroke(0, 1, 214, 6, grey)
    stroke(0.91, 1, 210, 16, red)
    stroke(0, ratio, 146, 6, cyan)
    for (let i = 0; i <= 45; i++) {
      const a = sweep(i / 45),
        x = Math.cos(a),
        y = Math.sin(a),
        big = i % 5 === 0
      line(
        x * 211,
        y * 211,
        x * (big ? 191 : 199),
        y * (big ? 191 : 199),
        big ? 6 : 3,
        i >= 41 ? red : white,
      )
      if (big) text(String(i / 5), x * 170, y * 170 + 11, 34, i >= 41 ? red : white)
    }
    const a = sweep(ratio)
    line(118 * Math.cos(a), 118 * Math.sin(a), 208 * Math.cos(a), 208 * Math.sin(a), 10, red)
    text('N O M A D', 0, -71, 23, grey)
    text(speed, 0, 40, 116)
    text(units, 0, 83, 32, grey)
    text(m.backSpeed ? 'R' : String(m.gear), 0, 162, 72, cyan)
    text(status || odometer, 0, 207, 24, status ? '#ffad36' : grey)
  } else {
    const scaling = 520 / w
    ctx.scale(1 / scaling, h / 260)
    const top = (i: number) => 21 + 47 * Math.max(0, 1 - i / 14) ** 2
    for (let i = 0; i < 48; i++) {
      const x = 20 + 10 * i,
        y = top(i) + 19,
        on = i < Math.round(48 * ratio),
        hot = i >= 43
      ctx.fillStyle = hot ? (on ? red : '#7b3638') : on ? white : '#486071'
      ctx.fillRect(x, y, 8, 23)
      if (i % 6 === 0)
        text(String(Math.round((i * b.red) / 48000)), x + 4, y - 4, 21, hot ? red : grey)
    }
    text('×1000', 501, 27, 16, grey, 'right')
    text('GEAR', 64, 148, 21, grey)
    text(m.backSpeed ? 'R' : String(m.gear), 164, 195, 115, cyan)
    line(228, 101, 247, 79, 3, grey)
    line(228, 101, 228, 200, 3, grey)
    text(speed, 476, 172, 112, white, 'right')
    text(units, 473, 201, 25, grey, 'right')
    line(20, 211, 500, 211, 2, '#598796')
    text(b.name.toUpperCase(), 21, 242, 22, grey, 'left')
    text(status, 267, 242, 22, '#ffad36')
    text(odometer, 496, 242, 22, white, 'right')
  }
  ctx.restore()
}
