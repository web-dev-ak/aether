// Monarch 1800: low cruiser bodywork, machined V-twin and compact round optics.
// Millimetres, +Y forward. The peg, seat, bar, lever and axle geometry lives in design.mjs.
import { sockets, streetCircuit } from './atlas-lines.mjs'

// The cruiser's long fork needs a longer return loop and a guide outboard of
// the chrome stanchion. Sculta sockets and the in-game morph use this circuit.
export function monarchCircuit(bars, front) {
  return {
    ...streetCircuit(bars, front, false),
    lowerLength: 352,
    // Leave the reservoir forward and below the live screen, even at lock.
    upper: [171, 477, bars - 18],
    frame: [40, 475, 865],
    leave: [-0.57, 0.64, -0.62],
    end: [0, 0.8, 0.56],
    upperLength: 220,
    yoke: [152, 595, 695],
  }
}

export function buildMonarch({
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
  pts,
  pod,
  group,
  f,
  r,
  bars,
  seat,
}) {
  const both = [-1, 1]
  const turn = (profile, segs = 40) => 'revolve(' + pts(profile) + ',segs=' + segs + ')'
  const rad = (angle) => (angle * Math.PI) / 180
  function bolt(name, pose, radius = 4.5) {
    add(name, 'metal', cyl(radius, 4.2, 8) + pose)
    add(name, 'alloy', cyl(radius * 0.55, 1.3, 6) + move(0, 0, 2.15) + pose)
  }
  function soften(points) {
    for (let pass = 0; pass < 2; pass++) {
      points = [
        points[0],
        ...points
          .slice(1)
          .flatMap((b, i) =>
            [0.24, 0.76].map((t) => b.map((v, j) => points[i][j] + t * (v - points[i][j]))),
          ),
        points.at(-1),
      ]
    }
    return points
  }
  function seam(name, mat, rows, angle, radius) {
    for (const d of both)
      add(
        name,
        mat,
        tube(
          radius,
          ...rows.map(([y, z, w, h]) => [
            d * (w * Math.cos(angle) + 0.8),
            y,
            z + h * Math.sin(angle),
          ]),
        ),
      )
  }
  function engine() {
    group('body')
    add('crankcase', 'frame', box(366, 361, 266, 44) + move(0, 60, 377))
    add('sump', 'alloy', box(333, 302, 35, 15) + move(0, 57, 255))
    add('sumpJoint', 'metal', box(339, 308, 4, 2) + move(0, 57, 275))
    for (const d of both) {
      const face = (x, y, z) => rot(0, d * 90, 0) + move(d * x, y, z)
      const base = face(185, 36, 389)
      add(
        'case',
        'alloy',
        turn([
          [119, -14],
          [130, -7],
          [135, 0],
          [134, 16],
          [124, 23],
          [115, 25],
        ]) + base,
      )
      add('caseRing', 'bronze', pipe(125, 116, 7, 48) + face(209, 36, 389))
      add('caseSeal', 'rubber', pipe(115, 111, 4, 44) + face(216, 36, 389))
      add(
        'caseFace',
        'ceramic',
        turn(
          [
            [98, -9],
            [108, -5],
            [110, 1],
            [101, 7],
            [83, 11],
          ],
          44,
        ) + face(220, 36, 389),
      )
      add('caseMedallion', 'metal', pipe(66, 61, 3, 40) + face(232, 36, 389))
      add('caseMedallion', 'alloy', cyl(61, 4, 40) + face(231, 36, 389))
      for (const n of [-1, 0, 1])
        add('caseFlute', 'titanium', capsuleFace(d, 234, 36, 389 + 18 * n, 42 - 6 * Math.abs(n)))
      add(
        'caseFastener',
        'metal',
        cyl(5, 6, 6) + move(119, 0, 0) + ' | radial(10,r=0)' + face(215, 36, 389),
      )
      add(
        'starter',
        'iron',
        turn(
          [
            [30, -21],
            [42, -10],
            [45, 4],
            [42, 22],
            [33, 27],
          ],
          24,
        ) + face(183, 155, 452),
      )
      add('starterRing', 'alloy', pipe(39, 34, 6, 24) + face(202, 155, 452))
      bolt('starterPlug', face(212, 155, 452), 9)
      for (const y of [-92, 192]) bolt('sumpFastener', face(167, y, 263), 4.2)
      add(
        'caseBreather',
        'rubber',
        tube(4.6, [d * 164, -77, 497], [d * 157, -101, 557], [d * 142, -107, 631]),
      )
    }
    for (const [y, tilt] of [
      [4, 26],
      [209, -30],
    ]) {
      // Tuck the rear cylinder inboard where the rider's shins pass the frame.
      // The forward cylinder keeps its broader, polished faces.
      const pose = (y === 4 ? ' | scale(0.805,1,1)' : '') + rot(tilt, 0, 0) + move(0, y, 565)
      add('cylinderBlock', 'alloy', box(316, 136, 226, 19) + pose)
      add('cylinderBase', 'frame', box(335, 154, 24, 11) + move(0, 0, -100) + pose)
      for (let j = 0; j < 10; j++) {
        const outline = Math.sin(((j + 1) * Math.PI) / 12)
        add(
          'machinedFin',
          j % 5 === 0 ? 'titanium' : 'metal',
          box(326 + 23 * outline, 147 + 12 * outline, 4.2, 1.5, 1) +
            move(0, 0, -76 + 15.5 * j) +
            pose,
        )
      }
      add('headGasket', 'rubber', box(351, 157, 4, 2) + move(0, 0, 86) + pose)
      add('rockerBase', 'titanium', box(353, 153, 18, 7) + move(0, 0, 96) + pose)
      add('rockerCover', 'ceramic', box(343, 143, 31, 11, 3) + move(0, 0, 113) + pose)
      for (const d of both) {
        add(
          'rockerBand',
          'metal',
          tube(
            2.4,
            [d * 169, -55, 111],
            [d * 174, -32, 115],
            [d * 176, 36, 115],
            [d * 166, 61, 109],
          ) + pose,
        )
        for (const q of [-48, 48]) bolt('rockerFastener', move(d * 136, q, 130) + pose, 4.1)
        add(
          'pushrodTube',
          'titanium',
          tube(7, [d * 163, -63, -96], [d * 172, -65, -50], [d * 172, -58, 50]) + pose,
        )
        add('pushrodCollar', 'alloy', tube(9.5, [d * 170, -59, 41], [d * 172, -57, 55]) + pose)
        add(
          'sparkLead',
          'rubber',
          tube(3.1, [d * 169, 18, 63], [d * 174, 49, 72], [d * 155, 71, 88], [d * 136, 66, 108]) +
            pose,
        )
      }
    }
    function capsuleFace(d, x, y, z, half) {
      return tube(2.7, [d * x, y - half, z], [d * (x + 0.7), y, z], [d * x, y + half, z])
    }
  }
  function header(x) {
    const d = Math.sign(x)
    const t = soften([
      [d * 60, 238, 610],
      [d * 76, 323, 561],
      [d * 92, 366, 498],
      [d * 97, 359, 334],
      [d * 107, 327, 220],
      [d * 113, 260, 176],
      [d * 127, 92, 155],
      [d * 164, -109, 168],
      [d * 201, -231, 195],
      [d * 218, -341, 220],
    ])
    add('header', 'titanium', tube(24, ...t), 64)
    add('headerHeatTint', 'bronze', tube(24.5, ...t.slice(0, 12)), 58)
    for (const k of [9, 16, 24]) {
      const p = t[k],
        q = t[k + 1].map((v, j) => p[j] + (v - p[j]) * 0.23)
      add('headerWeld', 'metal', tube(25.2, p, q), 52)
    }
    add('headerClamp', 'alloy', tube(28.7, [d * 197, -224, 194], [d * 203, -240, 198]))
  }
  function exhaust() {
    const range = Array.from({ length: 18 }, (_, i) => rad(-62 + (124 * i) / 17))
    for (const d of both) {
      const length = d > 0 ? 555 : 526
      const pose = rot(90, 0, 0) + move(d * 218, -335, 220)
      add(
        'collector',
        'titanium',
        turn(
          [
            [23, -24],
            [29, -4],
            [37, 16],
            [45, 39],
            [55, 85],
          ],
          36,
        ) + pose,
      )
      add(
        'silencer',
        'metal',
        turn(
          [
            [44, 31],
            [49, 54],
            [60, 101],
            [65, 149],
            [66, length - 42],
            [64, length - 18],
            [61, length - 12],
          ],
          40,
        ) + pose,
      )
      const points = (radius, angles) =>
        angles.map((a) => [d * radius * Math.cos(a), radius * Math.sin(a)])
      const trim = points(69, range).concat(points(66.2, range.slice().reverse()))
      add('heatShield', 'ceramic', extr(trim, length * 0.48) + move(0, 0, length * 0.54) + pose)
      for (const u of [0.31, 0.78]) {
        add('shieldBracket', 'titanium', pipe(68, 63, 6, 36) + move(0, 0, length * u) + pose)
        bolt('shieldFastener', rot(0, d * 90, 0) + move(d * 289, -335 - length * u, 220), 4.4)
      }
      add('outletCollar', 'alloy', pipe(64, 47, 15, 44) + move(0, 0, length - 10) + pose)
      add('outletEdge', 'titanium', pipe(59, 47, 7, 44) + move(0, 0, length - 0.5) + pose)
      add('outletBore', 'alloy', pipe(46, 41, 23, 40) + move(0, 0, length - 15) + pose)
      add('outletCore', 'tread', pipe(40, 32, 12, 36) + move(0, 0, length - 23) + pose)
      add('outletShadow', 'tread', cyl(34, 4, 32) + move(0, 0, length - 9) + pose)
    }
  }
  function tail() {
    const rows = [
      [r - 117, seat + 8, 62, 9],
      [r - 90, seat + 14, 104, 13],
      [r - 32, seat + 22, 130, 16],
      [r + 37, seat + 24, 143, 17],
      [r + 136, seat + 5, 144, 16],
      [r + 258, seat - 29, 134, 23],
      [-326, seat - 54, 146, 42],
      [-86, seat - 89, 132, 44],
    ]
    add('rearFender', 'paint', pod(rows), 70)
    seam('rearFenderLip', 'bronze', rows.slice(0, 6), 0.4, 1.55)
    const pad = [
      [r - 61, seat + 33, 64, 9],
      [r - 35, seat + 36, 103, 14],
      [r + 54, seat + 40, 126, 17],
      [r + 142, seat + 32, 129, 17],
      [-543, seat + 20, 129, 17],
      [-520, seat + 19, 100, 13],
    ]
    add('pillionBase', 'rubber', pod(pad.map(([y, z, w, h]) => [y, z - 8, w + 2, h])))
    add('pillion', 'saddle', pod(pad), 64)
    seam('pillionStitch', 'titanium', pad, 0.44, 1.13)
    const visor = rot(83, 0, 0) + move(0, r - 112, seat + 6)
    add('tailRecess', 'alloy', box(126, 23, 16, 6) + visor)
    add('tailLens', 'lensRed', box(119, 17, 8, 4) + move(0, 0, 10) + visor)
    for (const d of both)
      add(
        'stop',
        'brake',
        tube(
          2.8,
          [d * 10, r - 123, seat + 6],
          [d * 35, r - 121, seat + 6],
          [d * 55, r - 116, seat + 5],
        ),
      )
    add('plateBracket', 'frame', box(96, 13, 36, 4) + rot(78, 0, 0) + move(0, r - 85, seat - 11))
    for (const d of both)
      bolt('plateFastener', rot(90, 0, 0) + move(d * 35, r - 96, seat - 18), 3.1)
  }
  function trim() {
    const tank = [
      [-143, 735, 74, 35],
      [-82, 758, 131, 77],
      [42, 788, 182, 113],
      [182, 808, 201, 122],
      [251, 807, 195, 119],
      [344, 799, 155, 91],
      [401, 770, 85, 49],
    ]
    // Use the actual tank cross section so pinstripes sit on the paint, not above it.
    seam('tankPinstripe', 'bronze', tank, 0.42, 2.0)
    seam('tankFineLine', 'titanium', tank.slice(1, 6), 0.49, 1.15)
    const skinPoint = (d, y, z) => {
      const i = tank.findIndex((row) => row[0] >= y)
      const lo = tank[i - 1],
        hi = tank[i]
      const t = (y - lo[0]) / (hi[0] - lo[0])
      const [center, width, height] = lo.slice(1).map((a, j) => a + (hi[j + 1] - a) * t)
      // A sampled oval is piecewise linear between its perimeter vertices.
      const segment = Math.PI / 10
      const h = (z - center) / height
      const a = Math.floor(Math.asin(h) / segment) * segment
      const u = (h - Math.sin(a)) / (Math.sin(a + segment) - Math.sin(a))
      const x = width * (Math.cos(a) + u * (Math.cos(a + segment) - Math.cos(a)))
      return [d * (x + 0.7), y, z]
    }
    for (const d of both) {
      const crown = [
        [142, 830],
        [153, 844],
        [165, 837],
        [176, 850],
        [187, 837],
        [199, 844],
        [211, 830],
      ]
      add('tankCrest', 'bronze', tube(1.8, ...crown.map(([y, z]) => skinPoint(d, y, z))))
      add(
        'tankCrestRule',
        'metal',
        tube(
          1.2,
          ...[
            [143, 826],
            [176, 825],
            [210, 826],
          ].map(([y, z]) => skinPoint(d, y, z)),
        ),
      )
    }
    add('capSurround', 'alloy', pipe(53, 45, 9, 40) + move(0, 191, 938))
    add('capLip', 'metal', pipe(46, 41, 6, 40) + move(0, 191, 944))
    add('cap', 'ceramic', cyl(41, 5, 40) + move(0, 191, 944))
    add('capHinge', 'metal', box(28, 8, 6, 2) + move(0, 165, 949))
    add('capKeyway', 'tread', box(18, 4, 2, 0.8) + move(0, 193, 947))
    add(
      'capFastener',
      'metal',
      cyl(2, 1.9, 6) + move(48, 0, 0) + ' | radial(5,r=0)' + move(0, 191, 943),
    )
  }
  function cockpit() {
    group('steer')
    const lamp = rot(-82, 0, 0) + move(0, 597, 866)
    add(
      'lampBowl',
      'ceramic',
      turn(
        [
          [33, -89],
          [69, -75],
          [94, -53],
          [112, -26],
          [123, 6],
          [126, 42],
          [124, 59],
        ],
        52,
      ) + lamp,
    )
    add('lampGasket', 'rubber', pipe(124, 117, 7, 48) + move(0, 0, 59) + lamp)
    add('lampBezel', 'metal', pipe(126, 112, 14, 52) + move(0, 0, 68) + lamp)
    add('lampStep', 'titanium', pipe(113, 104, 7, 48) + move(0, 0, 75) + lamp)
    add(
      'lampLens',
      'glass',
      turn(
        [
          [101, 57],
          [104, 60],
          [104, 66],
          [99, 69],
          [88, 71],
        ],
        52,
      ) + lamp,
    )
    add('lampRing', 'led', pipe(97, 92, 3.5, 52) + move(0, 0, 74) + lamp)
    for (const d of both) {
      const lens = move(d * 35, -8, 74) + lamp
      add('projectorBezel', 'metal', pipe(27, 20, 7, 32) + lens)
      add('projectorLens', 'led', cyl(19, 4, 32) + move(0, 0, 4) + lens)
      add('projectorRim', 'alloy', pipe(30, 27, 7, 32) + lens)
      add(
        'lampYoke',
        'frame',
        tube(9, [d * 105, 484, 822], [d * 114, 552, 839], [d * 122, 586, 857]),
      )
      bolt('lampBolt', rot(0, d * 90, 0) + move(d * 128, 587, 860), 7.2)
      add('turnMount', 'alloy', tube(6.5, [d * 108, 537, 808], [d * 163, 552, 805]))
      const indicator = rot(-87, 0, 0) + move(d * 172, 559, 806)
      add(
        'turnPod',
        'ceramic',
        turn(
          [
            [6, -19],
            [14, -10],
            [20, 0],
            [20, 12],
          ],
          24,
        ) + indicator,
      )
      add('turnRing', 'metal', pipe(20, 16, 5, 28) + move(0, 0, 12) + indicator)
      add('turnLens', 'amber', cyl(16, 6, 28) + move(0, 0, 15) + indicator)
      add(
        'switchPod',
        'ceramic',
        box(40, 42, 33, 7) + rot(0, d * 8, d * -22) + move(d * 192, 394, bars - 2),
      )
      add('switchFastener', 'metal', cyl(3, 7, 6) + move(d * 198, 400, bars + 14))
      add(
        'masterCylinder',
        'alloy',
        box(43, 58, 29, 6) + rot(0, 0, -d * 15) + move(d * 154, 430, bars + 15),
      )
      add(
        'reservoirLid',
        'ceramic',
        box(39, 49, 5, 3) + rot(0, 0, -d * 15) + move(d * 154, 430, bars + 31),
      )
      bolt('reservoirBolt', move(d * 156, 445, bars + 34), 3.1)
      add(
        'switchCable',
        'rubber',
        tube(
          3.2,
          [d * 182, 412, bars - 8],
          [d * 162, 425, bars - 22],
          [d * 110, 426, 902],
          [d * 53, 451, 870],
        ),
      )
      add('stemSleeve', 'titanium', tube(11.2, [d * 189, 405, bars + 4], [d * 225, 438, bars + 54]))
    }
    add('lampDivider', 'ceramic', box(163, 8, 4, 2) + move(0, 20, 75) + lamp)
    // The live 199 x 99 mm canvas remains at its existing steering-space mount.
    const dash = rot(-38, 0, 0) + move(0, 485, 996)
    add('gaugeShell', 'ceramic', box(230, 41, 131, 14) + move(0, 26, 0) + dash)
    add('gaugeBoot', 'rubber', box(212, 16, 117, 9) + move(0, 11, 0) + dash)
    for (const d of both) {
      add('gaugeSideBezel', 'titanium', box(14, 11, 110, 3) + move(d * 107, 1, 0) + dash)
      add('gaugeEndBezel', 'metal', box(204, 11, 12, 3) + move(0, 1, d * 56) + dash)
      bolt('gaugeFastener', rot(90, 0, 0) + move(d * 110, -3, 50) + dash, 2.7)
    }
    add('gaugeSupport', 'frame', box(132, 43, 34, 7) + rot(-22, 0, 0) + move(0, 458, 935))
    const addCircuit = (part, mat, shape) => {
      // Use the shared ferrules and neutral hoses, but not the street bike's
      // hard outlet. The Monarch outlet below reaches its own master cylinder.
      if ((part === 'line' && mat === 'titanium') || (part === 'union' && mat === 'alloy')) return
      add(part, mat, shape)
    }
    sockets({ add: addCircuit, group, pts, cyl, move, axle }, monarchCircuit(bars, f))
    for (const d of both) {
      add(
        'masterOutlet',
        'titanium',
        tube(
          5.8,
          [d * 172, 445, bars + 12],
          [d * 177, 462, bars + 4],
          [d * 175, 472, bars - 14],
          [d * 171, 477, bars - 18],
        ),
      )
      group('body')
      add(
        'manifoldReturn',
        'alloy',
        tube(5.7, [d * 40, 435, 874], [d * 40, 453, 875], [d * 40, 475, 865]),
      )
      group('steer')
    }
    for (const d of both)
      add(
        'hoseGuide',
        'alloy',
        tube(5.5, [d * 124, 580, 705], [d * 143, 587, 698], [d * 152, 595, 695]),
      )
  }
  function mudguard() {
    const arch = [
      [f - 264, 517, 66, 8],
      [f - 191, 587, 82, 12],
      [f - 119, 630, 92, 16],
      [f - 46, 651, 94, 16],
      [f + 52, 648, 94, 16],
      [f + 132, 625, 86, 14],
      [f + 192, 594, 75, 11],
      [f + 236, 573, 49, 6],
    ]
    add('mudguard', 'paint', pod(arch), 68)
    seam('mudguardBead', 'bronze', arch, 0.27, 1.65)
    for (const d of both) {
      add(
        'fenderBracing',
        'alloy',
        side(
          [
            [f - 197, 554],
            [f - 151, 603],
            [f - 110, 619],
            [f - 120, 592],
          ],
          7,
          d * 81,
        ),
      )
      for (const [y, z] of [
        [f - 173, 591],
        [f - 126, 610],
      ])
        bolt('fenderFastener', rot(0, d * 90, 0) + move(d * 87, y, z), 4.2)
    }
  }
  return { engine, header, exhaust, tail, trim, cockpit, mudguard }
}
