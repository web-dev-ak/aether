// Sculta-Pipe source generator. Millimetres. +Y forward, +Z up, X axle.
import { writeFileSync } from 'node:fs'
import { buildMotorcycleDetails } from './motorcycle.mjs'
import { atlasWheels } from './atlas.mjs'
import { buildPhantom } from './phantom.mjs'
import { buildMonarch } from './monarch.mjs'
import { buildViaduct } from './viaduct.mjs'
import { atlasShock } from './atlas-shock.mjs'
const palette = {
  paint: ['ed3918', 0.4, 0.19],
  accent: ['eee8d7', 0.45, 0.22],
  carbon: ['202326', 0.42, 0.36],
  rubber: ['151519', 0.03, 0.76],
  tread: ['08080a', 0.01, 0.88],
  saddle: ['242329', 0.02, 0.59],
  frame: ['343941', 0.8, 0.31],
  alloy: ['26272a', 0.78, 0.26],
  metal: ['adb2b6', 0.87, 0.29],
  aluminium: ['c4c2ba', 0.63, 0.38],
  titanium: ['93867b', 0.84, 0.22],
  bronze: ['876447', 0.72, 0.32],
  gold: ['e49a38', 0.72, 0.25],
  glass: ['253545', 0.56, 0.12],
  mirror: ['b8c8cf', 0.94, 0.09],
  led: ['fff4de', 0.1, 0.12],
  brake: ['e9211b', 0.35, 0.16],
  amber: ['ff9824', 0.17, 0.2],
  stone: ['8d8881', 0.02, 0.91],
  wood: ['794a30', 0, 0.76],
  enamel: ['faf7e5', 0.1, 0.49],
  iron: ['505556', 0.65, 0.44],
  shield: ['566270', 0.05, 0.085],
  anodized: ['29699f', 0.78, 0.25],
  ceramic: ['252429', 0.17, 0.38],
  lensRed: ['760913', 0.34, 0.18],
  switchRed: ['b82219', 0.1, 0.34],
  fluid: ['ad8351', 0.12, 0.37],
}
const n = (x) => +x.toFixed(3)
const pt = (p) => '(' + p.map(n).join(',') + ')',
  pts = (p) => '[' + p.map(pt).join(',') + ']'
const move = (...p) => ' | move' + pt(p),
  rot = (...p) => ' | rot' + pt(p)
const box = (x, y, z, b = 0, steps = 2) =>
  'box' + pt([x, y, z]) + (b ? ' | bevel(all,' + b + ',' + steps + ')' : '')
const pipe = (r, i, h, s = 40) => 'pipe(' + [r, i, h] + ',segs=' + s + ')'
const cyl = (r, h, s = 16) => 'cyl(' + [r, h] + ',segs=' + s + ')'
const tube = (r, ...p) => 'tube(' + pts(p) + ',r=' + r + ',segs=12)'
const torus = (r, t, s = 32) => 'torus(' + [r, t] + ',segs=' + s + ')'
const extr = (p, t) => 'extrude2d(' + pts(p) + ',' + -t / 2 + ',' + t / 2 + ')'
const side = (p, t, x) => extr(p, t) + rot(90, 0, 90) + move(x, 0, 0)
const loop = (m, fn) => Array.from({ length: m }, (_, i) => fn((i * 2 * Math.PI) / m, i))
const oval = (w, h, x = 0, z = 0, m = 20) =>
  loop(m, (a) => [x + w * Math.cos(a), -z - h * Math.sin(a)])
const loft = (rows) =>
  'loft([' + rows.map(([y, p]) => '(' + y + ',' + pts(p) + ')').join(',') + '])' + rot(-90, 0, 0)
const pod = (rows) => loft(rows.map(([y, z, w, h, x]) => [y, oval(w, h, x, z)]))
let lines, section
function start() {
  lines = ['# AETHER | Sculta-Pipe | X across, Y forward, Z up', 'units("mm")']
  section = 'body'
}
function add(part, mat, geo, smooth = 48) {
  const [hex, m, r] = palette[mat],
    rgb = hex.match(/../g).map((v) => parseInt(v, 16) / 255)
  lines.push(
    section +
      '__' +
      part +
      '_' +
      lines.length +
      ' = ' +
      geo +
      ' | mat("' +
      mat +
      '",color=' +
      pt(rgb) +
      ',metallic=' +
      m +
      ',roughness=' +
      r +
      (mat === 'shield' ? ',alpha=0.32' : '') +
      ') | smooth(' +
      smooth +
      ')',
  )
}
function save(name) {
  if (process.argv.includes('--atlas') && name !== 'atlas') return
  if (process.argv.includes('--monarch') && name !== 'monarch') return
  if (process.argv.includes('--viaduct') && name !== 'viaduct') return
  if (process.argv.includes('--bikes') && !bikeIds.includes(name)) return
  writeFileSync('models/' + name + '.pipe', lines.join('\n') + '\n')
}
const axle = rot(0, 90, 0)
const sides = [-1, 1]
function wheel(front, y, spokes, detailed, adventure) {
  section = front ? 'front' : 'rear'
  let w = adventure ? (front ? 60 : 88) : front ? 63 : 95,
    ctr = move(0, y, 314)
  const hub = (name, color, geo, x = 0) => add(name, color, geo + axle + move(x, y, 314))
  if (adventure) atlasWheels({ add, hub, ctr, w, torus, rot, move, extr, cyl, pipe, n, pts })
  else hub('tyre', 'rubber', torus(262, 52, 64) + ' | scale(1,1,' + n(w / 52) + ')')
  hub('rim', 'alloy', pipe(224, 205, 1.64 * w, 64))
  hub('hub', 'frame', cyl(48, 2 * w, 28))
  for (const d of sides) {
    hub('lip', 'alloy', pipe(229, 212, 6, 64), d * 0.84 * w)
    // Short paired index marks follow the rim rather than the brake carrier.
    const rim = d * (0.84 * w + 3)
    hub('pinstripe', adventure ? 'bronze' : 'paint', pipe(221, 218, 2, 64), rim)
    for (const [a, b] of [
      [-10, 4],
      [6, 9],
    ]) {
      const point = (angle, r) => [
        r * Math.cos((angle * Math.PI) / 180),
        r * Math.sin((angle * Math.PI) / 180),
      ]
      const edge = Array.from({ length: 5 }, (_, i) => a + ((b - a) * i) / 4)
      const mark = edge
        .map((t) => point(t, 226))
        .concat(edge.reverse().map((t) => point(t + 1, 214)))
      hub('rimFlash', adventure ? 'bronze' : 'paint', extr(mark, 1.6) + ' | radial(2,r=0)', rim + d)
    }
    if (!adventure) hub('bead', 'rubber', pipe(246, 239, 3, 64), d * 0.93 * w)
    hub('bearing', 'metal', pipe(33, 17, 9, 24), d * w)
    const path = [0.06, 0.24, 0.45, 0.62, 0.82, 0.98].map((a, i) => [
      a * w * d,
      i * 8 + Math.max(0, i - 2) * 7,
      262 + 52 * Math.sqrt(1 - a * a) - i * i * 0.15,
    ])
    if (detailed && !adventure) {
      // Follow both principal curvatures. Keep the grooves within the rolling radius.
      const channel = [0.15, 0.26, 0.44, 0.62, 0.77, 0.89, 0.96].map((a, i) => {
        const angle = (i * i * 1.45 + i * 3 + (d < 0 ? 31 : 0)) / 300
        const radius = 260.8 + 52 * Math.sqrt(1 - a * a)
        return [d * a * w, Math.sin(angle) * radius, Math.cos(angle) * radius]
      })
      add('sipes', 'tread', 'tube(' + pts(channel) + ',r=2.4,segs=6) | radial(23,r=0,axis=x)' + ctr)
      hub('lip', 'titanium', pipe(228, 226, 3, 64), d * (w * 0.84 + 3))
      hub('bearing', 'alloy', pipe(38, 31, 7, 24), d * (w + 2))
      if (!front && d < 0)
        hub('bearing', 'metal', cyl(4, 6, 6) + move(41, 0, 0) + ' | radial(6,r=0)', d * (w + 3))
    } else if (!adventure)
      add('sipes', 'tread', tube(2.6, ...path) + ' | radial(34,r=0,axis=x)' + ctr)
    const blade = [
      [26, -14],
      [64, -12],
      [154, 10 * d - 8],
      [212, 47 * d - 14],
      [212, 47 * d + 14],
      [148, 10 * d + 9],
      [52, 16],
      [26, 16],
    ]
    if (!adventure) {
      add(
        'forgedSpokes',
        'alloy',
        extr(blade, 19) + move(0, 0, d * 10) + ' | radial(' + spokes + ',r=0)' + axle + ctr,
      )
      // A machined facet on the outward face follows the kink in the casting.
      const facet = [
        [65, 8],
        [148, 17],
        [205, 51],
        [205, 42],
        [150, 11],
      ]
      add(
        'spokeFace',
        'metal',
        extr(
          facet.map(([u, v]) => [u, v * d]),
          2,
        ) +
          move(0, 0, d * 19.5) +
          ' | radial(' +
          spokes +
          ',r=0)' +
          axle +
          ctr,
      )
    }
    if (front || d === 1) {
      let r = front ? 159 : 126,
        offset = d * (w + 7)
      const holes = loop(detailed ? 40 : 20, (a, i) => [
        (r - 10 - (i % 2) * 11) * Math.sin(a),
        (r - 10 - (i % 2) * 11) * Math.cos(a),
        0,
      ])
      hub(
        'floatingDisc',
        'metal',
        pipe(r, r - 33, 6, 56) + ' | cut(' + cyl(4, 16, 8) + ',at=' + pts(holes) + ')',
        offset,
      )
      hub('rotor', 'frame', pipe(r - 28, r - 42, 6), offset)
      hub(
        'rotorWeb',
        'frame',
        box(r - 68, 18, 5) + move(r / 2 - 3, 0, 0) + ' | radial(7,r=0)',
        offset,
      )
      hub('bobbins', 'gold', pipe(7, 3, 9, 8) + move(r - 31, 0, 0) + ' | radial(7,r=0)', offset)
      hub(
        'carrierNut',
        'metal',
        cyl(5.5, 5, 6) + move(41, 0, 0) + ' | radial(7,r=0)',
        offset + d * 4,
      )
    } else {
      hub('sprocket', 'titanium', 'gear(38,m=5,h=9,bore=54)', -105)
      hub('sprocketMount', 'frame', cyl(58, 16), -97)
    }
  }
}
function bike(id, i) {
  start()
  let sport = i < 2,
    adv = i === 2,
    classic = i === 3,
    cruiser = i === 5,
    naked = i === 4
  let f = [720, 735, 785, 715, 711, 840][i],
    r = [-715, -730, -760, -720, -719, -820][i],
    bars = [940, 964, 1130, 1030, 1000, 993][i]
  let seat = cruiser ? 690 : adv ? 844 : 792,
    a = i === 1 ? 'gold' : 'frame'
  const detail = classic || i === 0 || adv || naked
  const custom =
    (detail || i === 1) &&
    (naked ? buildPhantom : buildMotorcycleDetails)({
      adventure: adv,
      spectre: i === 1,
      classic,
      f,
      r,
      bars,
      seat,
      add,
      box,
      move,
      rot,
      pipe,
      cyl,
      tube,
      axle,
      side,
      extr,
      pt,
      pts,
      pod,
      loop,
      n,
      group: (key) => {
        section = key
      },
    })
  const monarch = cruiser && buildMonarch({
    add, box, move, rot, pipe, cyl, tube, axle, side, extr, pts, pod, f, r, bars, seat,
    group: (key) => { section = key },
  })
  wheel(true, f, [5, 7, 9, 9, 6, 8][i], detail || cruiser, adv)
  wheel(false, r, [5, 7, 9, 9, 6, 8][i], detail || cruiser, adv)
  section = 'swing'
  for (const d of sides) {
    add(
      'swingarm',
      'frame',
      side(
        [
          [r - 25, 282],
          [r - 33, 340],
          [-291, 473],
          [-109, 481],
          [-120, 364],
          [r + 83, 294],
        ],
        34,
        d * 133,
      ),
    )
    add(
      'inlay',
      'alloy',
      side(
        [
          [r + 24, 319],
          [-235, 389],
          [-201, 437],
          [r + 179, 358],
        ],
        4,
        d * 151,
      ),
    )
    add('axleNut', 'metal', cyl(22, 34, 6) + axle + move(155 * d, r, 314))
  }
  add('drivePinion', 'titanium', 'gear(19,m=5,h=9,bore=18)' + axle + move(-105, -125, 396))
  add('rearCaliper', 'gold', box(49, 96, 48, 9) + rot(26, 0, 0) + move(108, r + 65, 417))
  if (!custom?.distinctHugger) {
    add(
      'hugger',
      'carbon',
      pod([
        [r - 50, 653, 98, 8],
        [r + 90, 644, 106, 12],
        [r + 226, 571, 100, 18],
        [r + 303, 477, 97, 14],
      ]),
    )
    for (const d of sides)
      add(
        'huggerMount',
        'frame',
        tube(10, [d * 125, r + 195, 361], [d * 99, r + 238, 526], [d * 83, r + 214, 569]),
      )
  }
  section = 'body'
  add('airbox', 'carbon', box(261, 379, 161, 28) + move(0, 32, 720 + hOffset()))
  function hOffset() {
    return cruiser ? -67 : 0
  }
  if (adv)
    atlasShock({
      add,
      box,
      move,
      rot,
      pipe,
      cyl,
      axle,
      side,
      pts,
      group: (key) => {
        section = key
      },
    })
  else {
    section = 'damper'
    const shock = rot(-24, 0, 0) + move(0, -310, 554)
    add('monoshock', 'metal', cyl(15, 253) + shock)
    add('monoshock', 'alloy', cyl(24, 113, 24) + move(0, 0, 52) + shock)
    for (const d of sides) {
      add('monoshock', 'bronze', cyl(42, 10, 24) + move(0, 0, d * 97) + shock)
      add('monoshock', 'frame', cyl(29, 21, 24) + move(0, 0, d * 111) + shock)
      add('monoshock', 'metal', pipe(23, 12, 41, 24) + axle + move(0, 0, 141 * d) + shock)
    }
    const coil = Array.from({ length: 129 }, (_, k) => [
      36 * Math.sin((k * Math.PI) / 8),
      36 * Math.cos((k * Math.PI) / 8),
      -88 + (k * 176) / 128,
    ])
    add('spring', 'gold', 'tube(' + pts(coil) + ',r=6.8,segs=8)' + shock, 60)
  }
  section = 'body'
  for (const d of sides) {
    let x = d * 159
    add('spar', a, tube(31, [x, -152, 383], [x, -103, 628], [x, 265, 826], [x * 0.33, 431, 841]))
    add('truss', a, tube(19, [x, -112, 423], [x, 244, 477], [x, 366, 775]))
    add(
      'trellis',
      a,
      tube(15, [x, 256, 804], [x, 246, 487], [x, -20, 662], [x, 63, 459], [x, -116, 582]),
    )
    add(
      'subframe',
      'frame',
      detail
        ? tube(16, [x, -135, 476], [x * 0.65, r + 98, seat + (classic ? -40 : 36)])
        : tube(18, [x, -135, 476], [x * 0.58, r + 80, seat + 39], [x * 0.88, -124, seat - 75]),
    )
    if (detail)
      add(
        'subframe',
        'frame',
        tube(16, [x * 0.65, r + 98, seat + (classic ? -40 : 36)], [x * 0.88, -124, seat - 75]),
      )
    add(
      'rearset',
      'metal',
      side(
        [
          [-244, 346],
          [-129, 490],
          [-112, 356],
        ],
        18,
        d * 183,
      ),
    )
    add('footpeg', 'metal', cyl(15, 110) + axle + move(223 * d, -208, 356))
    add('pegGrip', 'rubber', cyl(16, 66) + axle + move(241 * d, -208, 356))
    add('pivot', 'metal', cyl(22, 53, 8) + axle + move(180 * d, -136, 428))
  }
  add('truss', 'frame', tube(19, [-159, -98, 619], [159, -98, 619]))
  add('pivot', 'frame', cyl(22, 305) + axle + move(0, -136, 428))
  if (monarch) monarch.engine()
  else if (!custom?.distinctEngine) {
    add('crankcase', 'frame', box(368, 377, 279, 48) + move(0, 65, 382))
    for (const d of sides) {
      for (let i = 0; i < 3; i++)
        add(
          'case',
          i === 1 ? 'bronze' : 'alloy',
          cyl(134 - i * 17, 26, 36) + axle + move((182 + i * 19) * d, 36, 389),
        )
      add('cover', 'bronze', pipe(83, 79, 7) + axle + move(235 * d, 36, 389))
      add(
        'fasteners',
        'metal',
        cyl(7, 10, 6) + move(107, 0, 0) + ' | radial(10,r=0)' + axle + move(d * 216, 36, 389),
      )
      add('startMotor', 'metal', cyl(49, 52, 24) + axle + move(179 * d, 154, 481))
    }
    let banks = adv ? 0 : cruiser || i === 1 ? 2 : 1
    for (let j = 0; j < banks; j++) {
      let t =
        rot(banks === 2 ? (j === 0 ? 26 : -30) : -19, 0, 0) +
        move(0, banks === 1 ? 146 : j ? 209 : 4, 575)
      add('cylinders', 'alloy', box(341, banks === 1 ? 209 : 147, 247, 17) + t)
      add(
        'coolingFins',
        'titanium',
        box(353, banks === 1 ? 225 : 158, 6, 2) + move(0, 0, -70) + ' | array(10,(0,0,16))' + t,
      )
      add('cam', 'bronze', box(364, banks === 1 ? 236 : 160, 47, 10) + move(0, 0, 124) + t)
    }
  }
  let headerCount = [4, 4, 2, 2, 3, 2][i]
  for (let j = 0; j < headerCount; j++) {
    let x = (j - (headerCount - 1) * 0.5) * 66
    if (custom) {
      custom.header(x)
      continue
    }
    if (monarch) {
      monarch.header(x)
      continue
    }
    add(
      'header',
      'titanium',
      tube(
        25,
        [x, 225, 607],
        [x, 325, 563],
        [x, 366, 492],
        [x, 350, 300],
        [x, 310, 219],
        [x, 209, 174],
        [x * 0.7, -21, 161],
        [x * 0.47 + 72, -246, 194],
      ),
    )
  }
  if (custom) custom.body()
  else if (monarch) monarch.exhaust()
  else
    for (let d of cruiser ? sides : [1]) {
      add(
        'collector',
        'bronze',
        tube(44, [77, -192, 189], [d * 158, -272, 200], [d * 206, -340, cruiser ? 207 : 245]),
      )
      let end = cruiser ? r - 86 : r + 32,
        high = cruiser ? 219 : sport ? 397 : 339
      let angle = (Math.atan2(high - 213, -end - 301) * 180) / Math.PI
      let t = rot(90 - angle, 0, 0) + move(216 * d, -331, 222)
      const length = Math.hypot(end + 331, high - 222)
      add(
        'silencer',
        classic || cruiser ? 'metal' : 'titanium',
        'cone(49,73,' + n(length) + ',segs=20)' + move(0, 0, length / 2) + t,
      )
      add('heatshield', 'carbon', cyl(73, length * 0.48, 20) + move(0, 0, length * 0.66) + t)
      for (let p of [0.41, 0.88, 0.97])
        add('clamp', 'metal', cyl(75, 13, 20) + move(0, 0, length * p) + t)
      add('endcap', 'alloy', pipe(72, 37, 45, 24) + move(0, 0, length) + t)
      add('outlet', 'tread', cyl(38, 21, 20) + move(0, 0, length + 6) + t)
    }
  if (!custom) {
    const rise = cruiser ? 12 : i === 1 ? 164 : 134
    if (monarch) monarch.tail()
    else {
      // Saddle, undertray, tail and tank use elliptical lofts with changing cross sections.
      add(
        'tail',
        'paint',
        pod([
          [r - 99, seat + rise, 42, 13],
          [r + 3, seat + rise - 16, 137, 43],
          [r + 157, seat + rise - 63, 166, 74],
          [-326, seat - 59, 149, 68],
          [-86, seat - 92, 133, 61],
        ]),
      )
      add(
        'undertray',
        'carbon',
        pod([
          [r - 91, seat + rise - 14, 45, 7],
          [r + 56, seat + rise - 65, 119, 28],
          [-363, seat - 98, 137, 44],
          [-54, seat - 131, 137, 62],
        ]),
      )
    }
    add(
      'riderSeat',
      'saddle',
      pod([
        [-532, seat + rise * 0.6, 131, 24],
        [-416, seat + 32, 155, 45],
        [-310, seat, 143, 37],
        [-174, seat, 113, 31],
        [-66, seat + 42, 96, 38],
      ]),
    )
    if (!monarch) {
      add(
        'pillion',
        'saddle',
        pod([
          [r - 45, seat + rise + 17, 94, 9],
          [r + 88, seat + rise + 31, 137, 21],
          [-505, seat + rise * 0.63 + 12, 132, 18],
        ]),
      )
      add(
        'stop',
        'brake',
        pod([
          [r - 108, seat + rise, 64, 9],
          [r - 82, seat + rise - 4, 106, 17],
          [r - 9, seat + rise - 12, 121, 10],
        ]),
      )
    }
    let h = cruiser ? -80 : 0
    add(
      'tank',
      'paint',
      pod([
        [-143, 815 + h, 74, 35],
        [-82, 838 + h, 131, 77],
        [42, 868 + h, 182, 113],
        [182, 888 + h, 201, 122],
        [251, 887 + h, 195, 119],
        [344, 879 + h, 155, 91],
        [401, 850 + h, 85, 49],
      ]),
      70,
    )
    add(
      'spine',
      'carbon',
      pod([
        [-117, 857 + h, 19, 8],
        [34, 974 + h, 53, 13],
        [174, 1005 + h, 60, 12],
        [253, 1001 + h, 58, 12],
        [353, 955 + h, 38, 10],
      ]),
    )
    if (monarch) monarch.trim()
    else {
      add('cap', 'metal', cyl(53, 11, 32) + move(0, 191, 1017 + h))
      add('key', 'frame', cyl(41, 10, 24) + move(0, 191, 1024 + h))
    }
    if (sport || naked) {
      add('radiator', 'tread', box(414, 82, 297, 15) + rot(-17, 0, 0) + move(0, 343, 589))
      add(
        'grille',
        'frame',
        box(389, 12, 6) +
          move(0, 0, -118) +
          ' | array(19,(0,0,13))' +
          rot(-17, 0, 0) +
          move(0, 386, 569),
      )
      add(
        'belly',
        'carbon',
        pod([
          [-249, 186, 94, 28],
          [34, 185, 204, 63],
          [269, 216, 213, 80],
          [392, 290, 146, 26],
        ]),
      )
      for (const d of sides) {
        if (sport) {
          add(
            'duct',
            'carbon',
            side(
              [
                [44, 195],
                [301, 195],
                [421, 380],
                [475, 595],
                [322, 581],
                [277, 360],
              ],
              73,
              d * 169,
            ),
          )
          add(
            'shroud',
            'paint',
            pod([
              [197, 402, 17, 73, d * 199],
              [292, 452, 40, 134, d * 201],
              [409, 543, 39, 115, d * 208],
              [475, 607, 23, 61, d * 203],
            ]),
          )
          add(
            'intakeTrim',
            'alloy',
            side(
              [
                [141, 435],
                [279, 594],
                [464, 628],
                [381, 531],
                [250, 472],
              ],
              24,
              d * 214,
            ),
          )
          add('louvre', 'metal', tube(5, [d * 235, 311, 513], [d * 245, 413, 594]))
          add(
            'seam',
            'carbon',
            tube(7, [d * 241, 413, 661], [d * 240, 337, 570], [d * 208, 155, 436]),
          )
          add(
            'bellyWing',
            'paint',
            side(
              [
                [-121, 162],
                [253, 173],
                [387, 274],
                [462, 540],
                [390, 527],
                [247, 340],
                [133, 264],
              ],
              19,
              d * 196,
            ),
          )
          add(
            'fin',
            'carbon',
            side(
              [
                [114, 282],
                [360, 477],
                [466, 699],
                [284, 727],
                [130, 605],
                [249, 499],
              ],
              19,
              d * 212,
            ),
          )
          add(
            'vent',
            'paint',
            side(
              [
                [115, 456],
                [469, 664],
                [452, 605],
                [219, 427],
              ],
              17,
              d * 234,
            ),
          )
          add(
            'stripe',
            'accent',
            side(
              [
                [-38, 186],
                [265, 239],
                [338, 282],
                [238, 211],
              ],
              4,
              d * 208,
            ),
          )
        }
        let width = sport ? 234 : 212
        add(
          'sidePanel',
          'paint',
          pod([
            [-17, 724, 12, 12, d * 164],
            [139, 764, 43, 79, d * 178],
            [325, 740, 56, 126, d * 188],
            [449, 772, 46, 125, d * 193],
            [sport ? 650 : 517, 837, 37, 61, d * 164],
          ]),
        )
        if (sport) {
          add(
            'slash',
            'accent',
            side(
              [
                [72, 736],
                [338, 841],
                [421, 845],
                [250, 762],
              ],
              8,
              d * 242,
            ),
          )
          add(
            'trim',
            'accent',
            side(
              [
                [212, 723],
                [415, 829],
                [441, 828],
                [326, 754],
              ],
              8,
              d * 245,
            ),
          )
          for (const [j, z] of [
            [276, 708],
            [395, 767],
            [279, 265],
            [372, 408],
          ])
            add(
              'rivet',
              'metal',
              cyl(6, 9, 8) + axle + move(d * (z < 300 ? 207 : z < 510 ? 237 : 244), j, z),
            )
        } else
          add(
            'badge',
            'accent',
            side(
              [
                [265, 711],
                [341, 772],
                [403, 791],
                [334, 734],
              ],
              8,
              d * 243,
            ),
          )
        if (sport)
          add(
            'aero',
            'carbon',
            side(
              [
                [106, 680],
                [390, 776],
                [508, 782],
                [351, 689],
                [282, 657],
              ],
              17,
              d * 234,
            ),
          )
      }
    }
    if (sport) {
      let nose = i === 1 ? 895 : 867
      add(
        'nose',
        'paint',
        pod([
          [443, 895, 112, 40],
          [606, 916, 209, 92],
          [730, 894, 211, 79],
          [819, nose + 19, 164, 55],
          [892, nose, 64, 18],
        ]),
      )
      add(
        'intake',
        'carbon',
        pod([
          [636, 825, 137, 65],
          [771, 821, 185, 61],
          [870, nose - 24, 114, 32],
          [889, nose - 13, 69, 17],
        ]),
      )
      add(
        'windscreen',
        'glass',
        pod([
          [462, 1139, 105, 7],
          [538, 1106, 147, 17],
          [670, 1036, 145, 28],
          [797, nose + 45, 104, 17],
        ]),
        65,
      )
      for (const d of sides) {
        add(
          'cheek',
          'paint',
          pod([
            [440, 745, 31, 54, d * 198],
            [526, 801, 39, 88, d * 196],
            [668, 852, 27, 59, d * 185],
            [754, 877, 16, 44, d * 159],
          ]),
        )
        add(
          'intakeRim',
          'frame',
          tube(19, [d * 49, 873, nose - 26], [d * 128, 836, nose - 7], [d * 190, 766, 898]),
        )
        add(
          'socket',
          'glass',
          tube(31, [d * 47, 886, nose], [d * 123, 844, nose + 21], [d * 187, 756, 933]),
        )
        add(
          'daylight',
          'led',
          tube(10, [d * 42, 918, nose + 3], [d * 124, 876, nose + 24], [d * 187, 791, 937]),
        )
        add(
          'blade',
          'carbon',
          side(
            [
              [607, 801],
              [727, 854],
              [787, 848],
              [751, 826],
              [678, 799],
            ],
            47,
            d * 198,
          ),
        )
        if (i === 1) {
          add(
            'racingDuct',
            'carbon',
            side(
              [
                [132, 460],
                [243, 530],
                [392, 555],
                [265, 433],
                [168, 412],
              ],
              23,
              d * 239,
            ),
          )
          for (let n = 0; n < 3; n++)
            add(
              'aeroFin',
              'paint',
              side(
                [
                  [136, 422 + n * 31],
                  [325, 469 + n * 31],
                  [365, 495 + n * 31],
                  [224, 464 + n * 31],
                ],
                19,
                d * 258,
              ),
            )
          add(
            'ledSlit',
            'led',
            tube(9, [d * 38, 915, nose - 12], [d * 99, 897, nose - 28], [d * 156, 842, nose + 6]),
          )
        } else
          add('projector', 'led', cyl(15, 24, 20) + rot(90, 0, 0) + move(111 * d, 879, nose - 10))
      }
    }
  }
  section = 'steer'
  if (custom) custom.cockpit()
  else if (monarch) monarch.cockpit()
  else if (!sport && !adv) {
    let m = rot(-82, 0, 0) + move(0, 597, 866)
    add('lampShell', 'alloy', cyl(128, 139, 36) + m)
    add('lampRing', 'metal', pipe(122, 106, 21) + move(0, 0, 71) + m)
    add('lens', 'glass', cyl(106, 15, 32) + move(0, 0, 75) + m)
    if (naked) {
      add(
        'mask',
        'paint',
        pod([
          [492, 940, 150, 40],
          [587, 969, 168, 55],
          [732, 958, 82, 11],
        ]),
      )
      add(
        'chin',
        'carbon',
        pod([
          [509, 775, 132, 28],
          [598, 743, 140, 46],
          [710, 759, 64, 14],
        ]),
      )
      for (const d of sides)
        add(
          'signature',
          'led',
          tube(12, [64 * d, 699, 830], [111 * d, 680, 922], [153 * d, 633, 948]),
        )
    } else add('halo', 'led', pipe(99, 90, 7) + move(0, 0, 87) + m)
    add('lowBeam', 'led', box(180, 16, 6) + move(0, 0, 89) + m)
  }
  for (const d of sides) {
    let x = 107 * d
    const at = (z) => [x, f - ((z - 314) * (f - 431)) / 593, z]
    add('stanchion', classic || cruiser ? 'metal' : 'gold', tube(34, at(571), at(953)))
    if (!custom) add('yoke', 'metal', tube(21, at(900), [0, 425, 900]))
    add('yoke', 'frame', tube(23, at(731), [0, 506, 731]))
    for (const z of [587, 602, 728, 908, 942])
      add('stanchion', z === 942 ? 'metal' : 'frame', tube(38, at(z - 5), at(z + 5)))
    if (!custom) {
      add('stanchion', 'alloy', cyl(22, 15, 6) + rot(24, 0, 0) + move(...at(956)))
      add('stanchion', 'metal', cyl(11, 8, 10) + rot(24, 0, 0) + move(...at(967)))
      add('bar', 'frame', tube(14, [0, 409, 909], [d * 156, 414, bars], [d * 324, 327, bars - 21]))
      add('grip', 'rubber', tube(21, [d * 212, 386, bars - 8], [d * 326, 326, bars - 22]))
      add('leverPin', 'titanium', cyl(10, 28, 12) + move(d * 176, 410, bars))
      section = d === 1 ? 'frontLever' : 'clutch'
      add(
        'lever',
        'metal',
        tube(6, [d * 176, 410, bars], [d * 239, 455, bars], [d * 349, 391, bars - 36]),
      )
      add('leverTip', 'alloy', cyl(9, 14, 12) + move(d * 349, 391, bars - 36))
      section = 'steer'
      add('switch', 'brake', box(13, 16, 12, 3) + move(d * 205, 380, bars + 11))
      add(
        'stalk',
        'carbon',
        tube(10, [d * 184, 402, bars], [d * 293, 499, bars + 132], [d * 375, 516, bars + 173]),
      )
      add(
        'housing',
        'carbon',
        pod([
          [475, bars + 183, 69, 33, d * 390],
          [508, bars + 181, 82, 44, d * 390],
          [560, bars + 173, 46, 21, d * 390],
        ]),
      )
      add(
        'reflection',
        'mirror',
        pod([
          [468, bars + 183, 57, 27, d * 390],
          [479, bars + 183, 68, 34, d * 390],
        ]),
      )
      add('signal', 'amber', tube(7, [d * 365, 562, bars + 179], [d * 437, 548, bars + 178]))
    }
    section = 'slider'
    add('fork', 'metal', tube(24, at(318), at(632)))
    add('lower', 'frame', tube(33, at(299), at(464)))
    add('wheelSpindle', 'metal', cyl(19, 66, 12) + axle + move(x, f, 314))
    add('axleCup', 'frame', pipe(23, 15, 7, 16) + axle + move(d * 141, f, 314))
    add('axleSocket', 'metal', pipe(14, 8, 7, 6) + axle + move(d * 142, f, 314))
    const caliper = rot(-27, 0, 0) + move(87 * d, f - 119, 379)
    add(
      'bremse',
      'bronze',
      box(49, 72, 130, 16) + ' | cut(box(14,86,146) | move(0,18,0))' + caliper,
    )
    add('bremse', 'bronze', box(49, 29, 134, 8) + move(0, -33, 0) + caliper)
    add('bremse', 'frame', box(29, 53, 103, 6) + move(0, -3, 0) + caliper)
    for (const offset of [-28, 28]) {
      add('piston', 'bronze', cyl(26, 16, 18) + axle + move(25 * d, 0, offset) + caliper)
      add('piston', 'gold', pipe(21, 17, 7, 18) + axle + move(33 * d, 0, offset) + caliper)
      add('piston', 'alloy', cyl(13, 7, 12) + axle + move(32 * d, 0, offset) + caliper)
      add('piston', 'metal', cyl(7, 14, 6) + axle + move(25 * d, -33, offset * 1.66) + caliper)
      add('bremse', 'frame', tube(10, [12 * d, 16, offset], [19 * d, 70, offset - 9]) + caliper)
    }
    add('bremse', 'metal', box(13, 32, 14, 3) + move(d * 28, -31, 0) + caliper)
    if (!custom && !monarch)
      add(
        'hose',
        'rubber',
        tube(
          4.5,
          [d * 95, f - 120, 433],
          [d * 111, f - 139, 571],
          [d * 121, f - 196, 639],
          [d * 115, f - 194, 738],
        ),
      )
    if (adv) custom.forkGuard(d)
    else
      add(
        'fenderStrut',
        'carbon',
        side(
          [
            [f - 88, 433],
            [f - 212, 602],
            [f - 126, 615],
            [f - 37, 454],
          ],
          14,
          d * 88,
        ),
      )
    section = 'steer'
  }
  add('bracket', 'iron', tube(14, [0, 416, 884], [0, 527, 972]))
  if (!sport && !adv) add('lampMount', 'alloy', tube(24, [0, 407, 870], [0, 573, 872]))
  if (!custom && !monarch) add('cluster', 'carbon', box(220, 41, 124, 15) + rot(-38, 0, 0) + move(0, 514, 978))
  section = 'slider'
  if (monarch) monarch.mudguard()
  else
    add(
      'mudguard',
      'paint',
      pod([
        [f - 264, 517, 66, 8],
        [f - 162, 613, 87, 17],
        [f - 46, 651, 94, 16],
        [f + 68, 646, 92, 17],
        [f + 178, 599, 77, 13],
        [f + 236, 573, 49, 6],
      ]),
    )
  section = 'stand'
  add('kickstand', 'frame', tube(11, [-175, -143, 353], [-331, -227, 48]))
  add('foot', 'frame', box(54, 63, 12, 5) + move(-331, -227, 48))
  save(id)
}
const bikeIds = ['vortex', 'spectre', 'atlas', 'nomad', 'phantom', 'monarch']
bikeIds.forEach(bike)
start()
add(
  'rail',
  'metal',
  extr(
    [
      [-22, 0],
      [25, 47],
      [-12, 102],
      [25, 158],
      [-22, 210],
      [-33, 205],
      [10, 156],
      [-27, 102],
      [10, 49],
      [-33, 4],
    ],
    4060,
  ) +
    rot(90, 0, 0) +
    move(0, 0, 535),
)
add('post', 'iron', box(86, 119, 942, 5) + move(69, 0, 274))
add('bolt', 'metal', cyl(15, 32, 6) + axle + move(-24, 0, 638))
add('reflector', 'amber', box(16, 52, 42, 4) + move(-31, 0, 691))
save('guardrail')
start()
add('post', 'metal', cyl(37, 2260, 12) + move(0, 0, 1130))
add('sign', 'iron', box(607, 56, 755, 22) + move(0, 0, 1987))
add('warning', 'amber', box(564, 18, 712, 8) + move(0, -34, 1987))
add(
  'chevron',
  'tread',
  side(
    [
      [-210, -287],
      [-21, -287],
      [212, 0],
      [-21, 287],
      [-210, 287],
      [21, 0],
    ],
    6,
    0,
  ) +
    rot(0, 0, -90) +
    move(0, -46, 1987),
)
save('chevron')
start()
add('pier', 'stone', box(1280, 1410, 37200, 80) + move(0, 0, -19000))
add('cap', 'stone', box(3290, 2010, 743, 92) + move(0, 0, -973))
add('girder', 'iron', box(531, 16100, 543, 25) + move(0, 0, -546))
add('deck', 'stone', box(5780, 16000, 220, 16) + move(0, 0, -360))
for (const d of sides) {
  add('web', 'iron', box(257, 16000, 854) + move(1950 * d, 0, -828))
  add('flange', 'metal', box(469, 16000, 100) + move(1950 * d, 0, -1260))
  add('brace', 'stone', tube(284, [0, 0, -4280], [d * 1940, 0, -1320]))
  add('bearing', 'alloy', box(632, 812, 211) + move(d * 1283, 0, -596))
}
save('bridge')
start()
buildViaduct({ add, box, side, move, sides })
save('viaduct')
start()
add('base', 'iron', cyl(168, 820, 12) + move(0, 0, 410))
add(
  'column',
  'iron',
  tube(69, [0, 0, 750], [0, 0, 5310], [-171, 0, 5901], [-597, 0, 6343], [-2042, 0, 6610]),
)
add('hood', 'iron', box(928, 431, 146, 45) + move(-2159, 0, 6592))
add('panel', 'led', box(801, 354, 37, 16) + move(-2159, 0, 6502))
add('cap', 'metal', cyl(185, 45, 16) + move(0, 0, 812))
add('mount', 'iron', box(442, 442, 76, 15) + move(0, 0, 38))
add('maintenance', 'metal', box(41, 167, 379, 17) + move(-148, 0, 416))
add('louvres', 'frame', box(24, 356, 37) + move(-2517, 0, 6490) + ' | array(7,(119,0,0))')
save('lamp')
start()
add('footing', 'stone', box(7550, 5300, 1600) + move(0, 0, -387))
add(
  'lodge',
  'wood',
  extr(
    [
      [-3625, 360],
      [3625, 360],
      [3625, 3400],
      [0, 5460],
      [-3625, 3400],
    ],
    5000,
  ) + rot(90, 0, 0),
)
for (let d of sides) {
  add('roof', 'carbon', box(5020, 6340, 231) + rot(0, d * 30, 0) + move(d * 2160, 0, 4310))
  for (let x of [-2410, -917, 917, 2410]) {
    add('sash', 'iron', box(1140, 159, 1420) + move(x, 2508 * d, 1938))
    add('window', 'glass', box(946, 178, 1256) + move(x, 2511 * d, 1938))
    add('mullion', 'wood', box(55, 207, 1320) + move(x, 2515 * d, 1938))
  }
  add('eave', 'wood', box(7545, 237, 176) + move(0, d * 2581, 3240))
}
add('chimney', 'stone', box(687, 744, 2421) + move(2119, 1085, 4921))
for (const d of sides) {
  add('door', 'wood', box(122, 1160, 2318) + move(3651 * d, 0, 1486))
  add('doorframe', 'iron', box(148, 1220, 136) + move(3651 * d, 0, 2686))
  add('steps', 'stone', box(1620, 1980, 474) + move(4100 * d, 0, 168))
  add('steps', 'stone', box(1010, 1630, 218) + move(3970 * d, 0, 473))
  add('porch', 'wood', box(1608, 2174, 141) + rot(0, d * 13, 0) + move(4212 * d, 0, 3020))
  for (const j of sides) add('post', 'wood', box(142, 142, 2384) + move(4815 * d, j * 924, 1618))
  add('boards', 'wood', box(7290, 53, 24) + move(0, d * 2510, 642) + ' | array(18,(0,0,145))')
}
save('chalet')
// Short lined galleries can follow the bank of a bend. Their origin is at road level.
start()
const arch = (radius) =>
  Array.from({ length: 25 }, (_, j) => [
    Math.cos((Math.PI * j) / 24) * radius,
    2300 + Math.sin((Math.PI * j) / 24) * radius * 0.69,
  ])
function liner(r, t, len) {
  return (
    extr(
      [...arch(r + t), [-r - t, -550], [-r, -550], ...arch(r).reverse(), [r, -550], [r + t, -550]],
      len,
    ) + rot(90, 0, 0)
  )
}
add('lining', 'stone', liner(5400, 610, 4710))
add('rib', 'iron', liner(5270, 160, 228))
for (const side of sides) {
  add('kerb', 'stone', box(610, 4450, 417, 28) + move(5130 * side, 0, 106))
  add('duct', 'iron', box(230, 4450, 306, 31) + move(4570 * side, 0, 3860))
  add('strip', 'led', box(149, 3150, 119, 26) + move(4460 * side, 0, 3696))
  add('marker', 'amber', box(70, 89, 231) + move(5200 * side, 0, 1082))
}
save('gallery')
// Tailored to the rider's bind pose in motorcycle coordinates.
start()
for (const d of sides) {
  const arm = (rows) => pod(rows.map(([t, y, w, h, x]) => [t, y, w, h, d * x]))
  add(
    'sleeve',
    'saddle',
    arm([
      [16, 907, 24, 29, 232],
      [38, 904, 48, 53, 232],
      [72, 903, 63, 60, 232],
      [110, 902, 62, 56, 231],
      [169, 905, 58, 54, 225],
      [203, 904, 55, 50, 222],
      [213, 902, 51, 47, 222],
      [221, 904, 55, 47, 221],
      [233, 905, 50, 44, 219],
      [264, 906, 45, 42, 217],
      [309, 909, 38, 35, 212],
      [326, 909, 32, 31, 210],
    ]),
  )
  add(
    'gauntlet',
    'carbon',
    arm([
      [244, 906, 49, 45, 218],
      [257, 907, 51, 47, 217],
      [289, 909, 46, 43, 214],
      [305, 910, 41, 37, 212],
    ]),
  )
  // Finger shells and palm pads use the articulated hand surface in garments.mjs.
  add(
    'stitch',
    'metal',
    arm([
      [255, 907, 52, 48, 217],
      [258, 907, 52, 48, 217],
    ]),
  )
  add(
    'guard',
    'alloy',
    arm([
      [44, 925, 18, 13, 277],
      [71, 925, 22, 24, 282],
      [135, 923, 20, 21, 277],
      [192, 922, 8, 12, 272],
    ]),
  )
  for (let i = 0; i < 4; i++)
    add(
      'joint',
      'rubber',
      arm([
        [203 + 9 * i, 905, 56 - i, 51 - i, 222 - i],
        [208 + 9 * i, 905, 57 - i, 52 - i, 222 - i],
      ]),
    )
}
save('cuffs')
start()
// Composite full-face shell, lower intake, visor gasket, chin bar and vents.
const hull = (rows) => loft(rows.map(([t, y, w, h]) => [t, oval(w, h, 0, y, 36)]))
add(
  'shell',
  'carbon',
  hull([
    [73, 1374, 17, 27],
    [90, 1378, 73, 78],
    [133, 1371, 109, 110],
    [188, 1369, 125, 131],
    [225, 1368, 126, 136],
    [266, 1368, 121, 132],
    [314, 1362, 105, 120],
    [344, 1359, 83, 96],
    [366, 1348, 45, 71],
    [374, 1344, 19, 43],
  ]),
  74,
)
add(
  'skirt',
  'rubber',
  hull([
    [109, 1285, 54, 10],
    [158, 1263, 99, 28],
    [252, 1259, 113, 33],
    [312, 1250, 91, 30],
    [382, 1260, 52, 27],
    [393, 1268, 22, 17],
  ]),
)
add(
  'chin',
  'carbon',
  hull([
    [181, 1292, 116, 39],
    [224, 1284, 125, 48],
    [283, 1273, 120, 49],
    [337, 1267, 96, 47],
    [388, 1279, 57, 39],
    [399, 1281, 20, 31],
  ]),
)
// The shield section follows the helmet brow and cheek.
function shield(edge, offset) {
  return loft(
    [
      [216, 128, 17],
      [242, 129, 29],
      [276, 123, 44],
      [304, 114, 51],
      [328, 102, 55],
      [348, 88, 56],
      [364, 69, 54],
      [376, 48, 51],
      [382, 29, 49],
      [385, 8, 48],
    ].map(([t, w, h]) => [
      t,
      loop(40, (a) => [
        (w + offset) * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.61,
        -1368 - (h + edge) * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.72,
      ]),
    ]),
  )
}
add('seal', 'rubber', shield(4.5, 0), 75)
add('visor', 'glass', shield(-0.5, 2.8) + move(0, 3, 0), 76)
add(
  'brow',
  'frame',
  hull([
    [307, 1410, 58, 4],
    [339, 1420, 79, 7],
    [372, 1419, 56, 6],
    [391, 1416, 11, 3],
  ]),
)
add(
  'intake',
  'rubber',
  hull([
    [382, 1285, 48, 20],
    [400, 1288, 33, 17],
    [406, 1289, 20, 12],
  ]),
)
for (let n = -1; n <= 1; n++)
  add('slat', 'frame', box(46 - 4 * Math.abs(n), 4, 2.6) + move(0, 405, 1288 + n * 6))
add(
  'extractor',
  'rubber',
  hull([
    [65, 1408, 35, 7],
    [77, 1410, 72, 15],
    [118, 1424, 77, 13],
  ]),
)
add(
  'spoiler',
  'carbon',
  hull([
    [55, 1420, 56, 3],
    [65, 1423, 82, 6],
    [93, 1429, 93, 11],
    [127, 1444, 66, 10],
  ]),
)
// The touring peak uses a separate material so the sport shell can omit it.
add(
  'peak',
  'saddle',
  loft(
    [
      [251, 125, 1441, 53],
      [304, 123, 1455, 29],
      [345, 114, 1454, 21],
      [391, 99, 1449, 13],
      [427, 83, 1441, 9],
      [448, 57, 1434, 5],
      [455, 25, 1431, 2],
    ].map(([y, w, h, a]) => {
      const lip = loop(24, (u) => [w * Math.cos(u), -h + a * Math.cos(u) ** 2 - 4 * Math.sin(u)])
      return [y, lip]
    }),
  ),
  69,
)
for (const d of sides) {
  add(
    'peak',
    'saddle',
    pod([
      [239, 1381, 5, 12, d * 125],
      [251, 1397, 7, 36, d * 122],
      [275, 1412, 7, 17, d * 118],
      [293, 1426, 7, 8, d * 116],
    ]),
  )
  for (let i = 0; i < 3; i++)
    add('exhaust', 'frame', box(3, 12, 13) + move(d * (14 + i * 12), 64, 1407))
  add('jaw', 'frame', tube(3, [d * 113, 294, 1308], [d * 84, 353, 1307], [d * 46, 390, 1302]))
  add(
    'chinVent',
    'rubber',
    pod([
      [312, 1275, 11, 9, d * 102],
      [341, 1278, 9, 12, d * 89],
      [375, 1289, 7, 6, d * 64],
    ]),
  )
}
for (const d of sides) {
  add('visorLock', 'frame', cyl(27, 12, 32) + axle + move(d * 129, 245, 1364))
  add('fastener', 'metal', cyl(11, 15, 24) + axle + move(d * 130, 245, 1364))
  add('pivot', 'rubber', cyl(6, 16, 16) + axle + move(d * 130, 245, 1364))
  add(
    'vent',
    'rubber',
    pod([
      [213, 1482, 10, 5, d * 56],
      [266, 1478, 22, 14, d * 55],
      [307, 1465, 18, 9, d * 53],
    ]),
  )
  add(
    'fin',
    'carbon',
    pod([
      [79, 1423, 21, 4, d * 43],
      [124, 1457, 44, 11, d * 49],
      [163, 1459, 44, 13, d * 49],
    ]),
  )
}
save('helmet')
start()
// Raised collar with a folded edge wraps the base of the helmet.
add(
  'neck',
  'rubber',
  pod([
    [6, 1200, 37, 39],
    [58, 1202, 88, 73],
    [122, 1209, 98, 92],
    [175, 1214, 80, 89],
    [224, 1224, 54, 58],
    [239, 1232, 21, 33],
  ]),
)
add(
  'collar',
  'saddle',
  pod([
    [-23, 1236, 37, 20],
    [2, 1238, 87, 39],
    [42, 1231, 111, 52],
    [102, 1216, 118, 56],
    [154, 1197, 106, 54],
    [201, 1173, 74, 42],
    [217, 1165, 36, 22],
  ]),
)
for (const d of sides) {
  add(
    'knee',
    'saddle',
    pod([
      [-49, 894, 40, 48, d * 259],
      [-7, 894, 73, 71, d * 261],
      [40, 894, 80, 85, d * 266],
      [83, 891, 73, 78, d * 267],
      [113, 885, 54, 52, d * 273],
      [131, 880, 26, 25, d * 271],
    ]),
  )
  add(
    'slider',
    'carbon',
    pod([
      [1, 888, 19, 31, d * 321],
      [52, 884, 27, 53, d * 336],
      [80, 883, 26, 45, d * 331],
      [95, 886, 13, 35, d * 318],
    ]),
  )
}
save('armour')
start()
// One pitch of 38-tooth final drive. +Y runs along the chain.
for (const d of sides) {
  add(
    'cheek',
    'bronze',
    side(
      [
        [-12, 0],
        [-9, -5],
        [-5, -5],
        [0, -3.6],
        [5, -5],
        [9, -5],
        [12, 0],
        [9, 5],
        [5, 5],
        [0, 3.6],
        [-5, 5],
        [-9, 5],
      ],
      2,
      d * 6,
    ),
  )
}
add('roller', 'frame', cyl(4.6, 11, 10) + axle + move(0, 7.85, 0))
add('pin', 'metal', cyl(2.9, 17, 8) + axle + move(0, 7.85, 0))
save('chainlink')
