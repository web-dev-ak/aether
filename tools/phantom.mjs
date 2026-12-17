// Phantom 900 street triple. Sculta millimetres: X across, Y forward, Z up.
// Keep this design on the base bike's seat, boot, bar and wheel hardpoints.
import { sockets, streetCircuit } from './atlas-lines.mjs'

export function buildPhantom({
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
  pts,
  pod,
  loop,
  group,
}) {
  const both = [-1, 1]
  const radial = (count) => ' | radial(' + count + ',r=0)'
  const array = (count, x, y, z) => ' | array(' + count + ',(' + [x, y, z] + '))'
  const turn = (profile, segs = 24) => 'revolve(' + pts(profile) + ',segs=' + segs + ')'
  const face = (d, x, y, z) => rot(0, d * 90, 0) + move(d * x, y, z)
  const oval = (x, z, width, upper, lower, power, count, tuck) =>
    loop(count, (a) => {
      const t = Math.sin(a),
        u = Math.cos(a)
      return [
        x + width * Math.sign(u) * Math.abs(u) ** power * (1 + 0.08 * t - tuck * Math.max(0, t)),
        -z - Math.sign(t) * Math.abs(t) ** power * (t >= 0 ? upper : lower),
      ]
    })
  const loft = (rows, count) =>
    'loft([' +
    rows.map(([y, p]) => '(' + y + ',' + pts(p) + ')').join(',') +
    '],segs=' +
    count +
    ')' +
    rot(-90, 0, 0)
  const skin = (rows, power = 0.74, count = 32, tuck = 0) =>
    loft(
      rows.map(([y, z, w, top, low = top, x = 0]) => [
        y,
        oval(x, z, w, top, low, power, count, tuck),
      ]),
      count,
    )
  const cheek = (d, rows) =>
    loft(
      rows.map(([y, lo, hi, inside, outside]) => [
        y,
        [
          [0.02, 0.14],
          [0.33, 0.02],
          [0.76, 0.07],
          [0.97, 0.33],
          [1, 0.59],
          [0.92, 0.86],
          [0.63, 0.99],
          [0.23, 0.96],
          [0, 0.78],
        ].map(([u, v]) => [d * (inside + u * (outside - inside)), -(lo + v * (hi - lo))]),
      ]),
      18,
    )
  const thin = (radius, points, n = 8) =>
    'tube(' + pts(points) + ',r=' + radius + ',segs=' + n + ')'
  const stepped = (path, passes = 2) => {
    for (let i = 0; i < passes; i++) {
      path = [
        path[0],
        ...path
          .slice(1)
          .flatMap((b, j) =>
            [0.24, 0.76].map((s) => b.map((x, k) => (1 - s) * path[j][k] + s * x)),
          ),
        path.at(-1),
      ]
    }
    return path
  }
  const bolt = (name, t, s = 1) => {
    add(name, 'metal', cyl(5.5 * s, 4 * s, 8) + t)
    add(name, 'alloy', cyl(2.5 * s, 1.2 * s, 6) + move(0, 0, 2 * s) + t)
  }

  // Three actual primaries with curvature, heat bands and a shared collector.
  // All of this sits inboard of the boot and aft of the full-lock wheel envelope.
  function header(x) {
    const end = 115 + x * 0.42
    const points = stepped([
      [x, 227, 624],
      [x, 296, 605],
      [x, 312, 546],
      [x, 320, 442],
      [x, 313, 287],
      [x, 255, 204],
      [x + 13, 153, 175],
      [x * 0.8 + 46, 0, 173],
      [end, -179, 181],
    ])
    add('triplePrimary', 'titanium', thin(21, points, 12))
    add('primaryHeatBand', 'bronze', thin(21.6, points.slice(0, 12), 12))
    for (const i of [5, 18, 27])
      add(
        'primaryWeld',
        'metal',
        thin(22, [points[i], points[i].map((v, j) => v * 0.92 + points[i + 1][j] * 0.08)]),
      )
    add('primaryFlange', 'metal', pipe(34, 24, 12, 20) + rot(90, 0, 0) + move(x, 231, 621))
    for (const d of both) bolt('headerStud', rot(-90, 0, 0) + move(x + d * 28, 237, 616), 0.8)
  }

  function engine() {
    // Split transmission cover, individual cylinder casting webbing and cam cover.
    const bank = rot(-19, 0, 0) + move(0, 143, 556)
    add('crankcase', 'frame', box(361, 319, 258, 43) + move(0, 45, 387))
    add('crankcaseSeam', 'titanium', box(359, 311, 9, 4) + move(0, 45, 359))
    add('sump', 'alloy', box(306, 255, 69, 20) + move(0, 87, 272))
    add('sumpRibs', 'frame', box(8, 154, 15, 2, 1) + move(-106, 101, 233) + array(9, 26.5, 0, 0))
    add('cylinderDeck', 'alloy', box(333, 186, 27, 8) + move(0, 0, -70) + bank)
    for (const x of [-98, 0, 98]) {
      add('cylinderCast', 'frame', box(108, 169, 160, 14) + move(x, 0, 2) + bank)
      add(
        'castCoolingRibs',
        'alloy',
        box(119, 177, 5, 2, 1) + move(x, 2, -58) + array(7, 0, 0, 16) + bank,
      )
      add(
        'inletRunner',
        'alloy',
        thin(
          24,
          [
            [x, 65, 686],
            [x, 13, 699],
            [x * 0.91, -32, 733],
          ],
          12,
        ),
      )
      add(
        'inletCoupler',
        'rubber',
        thin(
          25,
          [
            [x, 12, 701],
            [x * 0.94, -23, 721],
          ],
          12,
        ),
      )
      add(
        'inletBand',
        'metal',
        thin(
          26,
          [
            [x, 7, 702],
            [x * 0.99, 1, 706],
          ],
          12,
        ),
      )
    }
    add('valveCover', 'titanium', box(353, 190, 47, 11) + move(0, 0, 103) + bank)
    add('valveGasket', 'ceramic', box(354, 194, 5, 2) + move(0, 0, 78) + bank)
    add('camRib', 'alloy', box(151, 13, 6, 2) + move(-72, 78, 128) + bank)
    add('camRib', 'alloy', box(151, 13, 6, 2) + move(72, 78, 128) + bank)
    for (const d of both) {
      const casePose = face(d, d > 0 ? 179 : 177, d > 0 ? 47 : 95, d > 0 ? 385 : 391)
      const size = d > 0 ? 122 : 98
      add(
        'outerCase',
        'alloy',
        turn(
          [
            [size - 7, -9],
            [size, -2],
            [size, 14],
            [size - 15, 27],
            [size - 27, 33],
            [size - 49, 35],
          ],
          36,
        ) + casePose,
      )
      add('caseGasket', 'bronze', pipe(size + 1, size - 6, 4, 36) + move(0, 0, 0) + casePose)
      add('caseFace', 'frame', cyl(size - 37, 8, 32) + move(0, 0, 32) + casePose)
      add('caseFaceCut', 'titanium', pipe(size - 39, size - 42, 4, 32) + move(0, 0, 37) + casePose)
      add('caseBoss', 'alloy', cyl(19, 8, 12) + move(0, 0, 39) + casePose)
      add('caseBoss', 'metal', cyl(10, 8, 6) + move(0, 0, 41) + casePose)
      add('coverBolt', 'metal', cyl(5.1, 7, 6) + move(size - 9, 0, 20) + radial(10) + casePose)
      for (let i = 0; i < 3; i++)
        add(
          'caseFin',
          'titanium',
          tube(
            2.6,
            [d * (218 - i * 4), 19 - i * 12, 429 - i * 20],
            [d * (218 - i * 4), 71 + i * 7, 431 - i * 20],
          ),
        )
      add('engineMount', 'alloy', box(26, 52, 93, 9) + rot(-14, 0, 0) + move(d * 167, 247, 513))
      bolt('engineMountPin', face(d, 181, 247, 501), 1.6)
      bolt('engineMountPin', face(d, 181, 259, 540), 1.35)
    }
    const sight = face(1, 196, 153, 323)
    add('oilSight', 'metal', pipe(19, 12, 8, 24) + sight)
    add('oilSight', 'glass', cyl(12, 6, 24) + move(0, 0, 3) + sight)
    add('starter', 'alloy', cyl(34, 69, 24) + axle + move(-166, -74, 536))
    add('starter', 'titanium', cyl(27, 8, 20) + face(-1, 202, -74, 536))
    add(
      'loom',
      'rubber',
      thin(5.7, [
        [-205, -74, 537],
        [-177, -98, 573],
        [-135, -44, 629],
        [-127, 56, 677],
      ]),
    )
    add(
      'coolantHose',
      'rubber',
      thin(
        14,
        stepped(
          [
            [-180, 107, 483],
            [-193, 176, 457],
            [-194, 254, 468],
            [-173, 331, 525],
          ],
          1,
        ),
        12,
      ),
    )
    add(
      'coolantCollar',
      'metal',
      thin(
        15.5,
        [
          [-183, 116, 478],
          [-186, 128, 473],
        ],
        12,
      ),
    )
    add(
      'coolantCollar',
      'metal',
      thin(
        15.5,
        [
          [-178, 320, 517],
          [-174, 331, 525],
        ],
        12,
      ),
    )
  }

  function exhaust() {
    const collector = stepped(
      [
        [61, -148, 172],
        [114, -194, 180],
        [168, -225, 190],
        [215, -285, 219],
      ],
      1,
    )
    add('collector', 'bronze', thin(39, collector, 12))
    add('collectorWeld', 'metal', thin(40.5, collector.slice(2, 4), 12))
    const shell = ' | scale(0.81,1,1)' + rot(77, 0, 0) + move(216, -283, 220)
    add(
      'shortMuffler',
      'titanium',
      turn(
        [
          [39, 0],
          [47, 26],
          [54, 50],
          [61, 81],
          [62, 219],
          [56, 246],
          [48, 256],
        ],
        30,
      ) + shell,
    )
    add(
      'silencerHeatShield',
      'carbon',
      side(
        [
          [-325, 220],
          [-401, 216],
          [-509, 235],
          [-526, 272],
          [-479, 298],
          [-403, 294],
          [-342, 263],
        ],
        11,
        259,
      ),
    )
    add('silencerEndCap', 'alloy', pipe(49, 34, 15, 30) + move(0, 0, 252) + shell)
    add('silencerInner', 'tread', pipe(34, 25, 25, 24) + move(0, 0, 250) + shell)
    add('silencerInner', 'frame', cyl(25, 4, 24) + move(0, 0, 237) + shell)
    for (const [y, z] of [
      [-382, 252],
      [-479, 269],
    ])
      bolt('silencerFastener', face(1, 265, y, z))
    add('silencerStrut', 'frame', tube(12, [203, -231, 359], [221, -309, 307], [247, -411, 282]))
    add('silencerStrut', 'metal', cyl(12, 6, 8) + face(1, 252, -407, 284))
    add(
      'sumpGuard',
      'ceramic',
      skin(
        [
          [-201, 153, 95, 16, 13],
          [-113, 160, 136, 24, 15],
          [39, 160, 153, 26, 16],
          [162, 199, 165, 21, 16],
          [245, 248, 116, 19, 12],
        ],
        0.63,
        20,
      ),
    )
  }

  function bodywork() {
    const tank = [
      [-127, 821, 79, 27, 42],
      [-81, 835, 124, 63, 58],
      [-12, 853, 163, 87, 71],
      [58, 876, 188, 105, 79],
      [131, 894, 198, 118, 84],
      [214, 898, 199, 116, 82],
      [280, 892, 189, 112, 78],
      [337, 877, 169, 95, 65],
      [388, 856, 117, 63, 50],
      [416, 851, 78, 38, 42],
    ]
    // Tuck the upper shoulder into the cuff sweep. Keep the lower flanks wide
    // enough for the sculpted knee traction pads and leave the seat datum alone.
    add('tank', 'paint', skin(tank, 0.66, 32, 0.39), 72)
    add(
      'tankSpine',
      'ceramic',
      skin(
        [
          [-116, 845, 15, 6],
          [-73, 899, 26, 6],
          [-7, 939, 39, 6],
          [75, 987, 52, 6],
          [140, 1012, 60, 7],
          [231, 1013, 55, 5],
          [301, 992, 48, 4],
          [349, 961, 34, 3],
        ],
        0.82,
        24,
      ),
      61,
    )
    const fill = rot(-1.5, 0, 0) + move(0, 195, 1014)
    add('fuelCapSurround', 'alloy', pipe(51, 43, 9, 40) + fill)
    add('fuelCap', 'titanium', pipe(44, 38, 7, 40) + move(0, 0, 3.5) + fill)
    add('fuelCap', 'frame', cyl(37, 8, 32) + move(0, 0, 1) + fill)
    add('fuelCapLatch', 'metal', box(37, 13, 3, 3) + move(0, 4, 6.5) + fill)
    add('fuelCapLatch', 'alloy', box(16, 3, 3, 1) + move(0, 4, 8.5) + fill)
    add('fuelCapBolt', 'metal', cyl(3, 3, 8) + move(47, 0, 4.5) + radial(6) + fill)

    // A narrow exposed radiator with stamped end tanks, folded shrouds and an open slot.
    const rad = rot(-16, 0, 0) + move(0, 335, 568)
    add('radiatorCore', 'tread', box(364, 47, 235, 9) + rad)
    add('radiatorFin', 'metal', box(357, 7, 2.5) + move(0, 24, -102) + array(24, 0, 0, 8.8) + rad)
    add('radiatorGuard', 'frame', box(3.5, 11, 222) + move(-161, 28, 0) + array(10, 36, 0, 0) + rad)
    for (const d of both) {
      add('radiatorEndTank', 'alloy', box(26, 47, 231, 7) + move(d * 189, 0, 0) + rad)
      for (const z of [-99, 98])
        bolt('radiatorTie', rot(-90, 0, 0) + move(d * 188, 25, z) + rad, 0.9)
      add(
        'intakeChamber',
        'carbon',
        cheek(d, [
          [7, 691, 778, 120, 164],
          [52, 657, 800, 122, 200],
          [144, 639, 817, 145, 231],
          [259, 625, 834, 161, 236],
          [374, 702, 840, 164, 231],
          [429, 760, 840, 157, 204],
        ]),
      )
      add(
        'paintedRadiatorShroud',
        'paint',
        cheek(d, [
          [8, 752, 787, 151, 168],
          [52, 745, 809, 162, 204],
          [135, 728, 834, 185, 237],
          [228, 701, 862, 181, 247],
          [335, 710, 867, 174, 243],
          [416, 741, 866, 155, 224],
          [472, 797, 855, 149, 193],
        ]),
      )
      add(
        'shroudRim',
        'titanium',
        thin(3.6, [
          [d * 202, 61, 772],
          [d * 231, 137, 783],
          [d * 244, 223, 791],
          [d * 241, 331, 803],
          [d * 222, 410, 818],
        ]),
      )
      add(
        'intakeThroat',
        'tread',
        side(
          [
            [113, 685],
            [184, 684],
            [287, 715],
            [339, 738],
            [282, 739],
            [196, 713],
            [139, 706],
          ],
          5,
          d * 229,
        ),
      )
      for (const i of [0, 1, 2]) {
        const y = 178 + 31 * i,
          z = 691 + 8 * i
        add(
          'intakeLouver',
          'alloy',
          thin(3.1, [
            [d * 234, y - 10, z],
            [d * 234, y + 21, z + 18],
          ]),
        )
      }
      add(
        'sideBrandPlate',
        'ceramic',
        side(
          [
            [174, 808],
            [197, 793],
            [302, 793],
            [325, 807],
            [310, 823],
            [191, 823],
          ],
          12,
          d * 246,
        ),
      )
      add(
        'sideBrand',
        'accent',
        'text3d("PHANTOM",height=18,depth=1.4) | align(x,center,0) | align(y,center,0)' +
          rot(90, 0, d * 90) +
          move(d * 252.5, 249, 809),
      )
      for (const [x, y, z] of [
        [201, 77, 757],
        [229, 124, 721],
        [234, 358, 797],
      ])
        bolt('shroudRivet', face(d, x, y, z), 0.86)
      // Wrap the traction pad to the tank's actual cross-sections. The inner
      // surface embeds in the tank; the visible skin follows its curvature.
      const pad = tank.slice(0, 5).map(([y, z, width, top, low], i) => {
        const half = [0.021, 0.28, 0.43, 0.33, 0.022][i]
        const layer = (offset) =>
          Array.from({ length: 9 }, (_, j) => {
            const a = -0.25 + ((2 * j) / 8 - 1) * half
            const u = Math.cos(a),
              v = Math.sin(a)
            return [
              d * (width * u ** 0.66 * (1 + 0.08 * v) + offset),
              -(z + Math.sign(v) * Math.abs(v) ** 0.66 * (v < 0 ? low : top)),
            ]
          })
        return [y, layer(5.8).concat(layer(-8).reverse())]
      })
      add('kneePad', 'rubber', loft(pad, 24), 68)
    }
  }

  function rearwork() {
    // Tuck the two-piece saddle into a stepped tail with a narrow twin stop lamp.
    add(
      'lowerTail',
      'carbon',
      skin(
        [
          [r - 103, 898, 51, 8, 12],
          [r - 80, 889, 87, 13, 16],
          [r - 9, 869, 118, 18, 24],
          [r + 153, 821, 147, 21, 35],
          [-351, 765, 133, 21, 33],
          [-112, 737, 108, 28, 35],
        ],
        0.7,
      ),
    )
    for (const d of both)
      add(
        'tailCowl',
        'paint',
        cheek(d, [
          [r - 114, 901, 914, 28, 59],
          [r - 78, 880, 908, 40, 89],
          [r, 859, 901, 63, 135],
          [r + 146, 816, 866, 72, 156],
          [-360, 764, 801, 68, 149],
          [-263, 750, 783, 62, 126],
          [-108, 746, 776, 53, 105],
        ]),
      )
    add(
      'riderSeat',
      'saddle',
      skin(
        [
          [-540, seat + 52, 113, 22, 18],
          [-507, seat + 39, 134, 25, 19],
          [-467, seat + 22, 147, 24, 20],
          [-386, seat + 5, 155, 24, 24],
          [-310, seat - 1, 143, 24, 24],
          [-221, seat - 1, 119, 20, 18],
          [-163, seat + 3, 108, 21, 17],
          [-107, seat + 18, 94, 19, 18],
          [-79, seat + 36, 88, 10, 13],
        ],
        0.68,
      ),
      68,
    )
    add(
      'pillion',
      'saddle',
      skin(
        [
          [r - 78, 923, 54, 7, 8],
          [r - 42, 924, 87, 9, 12],
          [r + 17, 915, 116, 10, 14],
          [r + 86, 896, 127, 10, 14],
          [r + 147, 878, 129, 12, 15],
          [-536, 860, 113, 10, 12],
        ],
        0.67,
        24,
      ),
    )
    const y = r - 120
    add('tailLampCarrier', 'alloy', box(159, 39, 33, 9) + move(0, y + 17, 897))
    for (const d of both) {
      add(
        'seatWelt',
        'rubber',
        thin(
          2.1,
          stepped(
            [
              [d * 97, -510, seat + 45],
              [d * 138, -452, seat + 29],
              [d * 150, -386, seat + 14],
              [d * 141, -310, seat + 9],
              [d * 111, -221, seat + 8],
              [d * 96, -145, seat + 15],
              [d * 82, -93, seat + 42],
            ],
            1,
          ),
        ),
      )
      add(
        'tailLampLens',
        'lensRed',
        box(72, 13, 23, 7) + rot(0, 0, 6 * d) + move(d * 43, y - 1, 897),
      )
      add(
        'tailLampLightPipe',
        'brake',
        thin(3.9, [
          [d * 11, y - 8, 896],
          [d * 49, y - 9, 895],
          [d * 70, y - 9, 900],
        ]),
      )
      add(
        'tailLampEmitter',
        'brake',
        cyl(2.9, 3, 8) + rot(90, 0, 0) + move(d * 15, y - 9, 902) + array(5, d * 10.3, 0, 0),
      )
      add(
        'tailTidy',
        'frame',
        thin(9, [
          [d * 61, r + 59, 865],
          [d * 53, r - 45, 838],
          [d * 47, r - 126, 765],
        ]),
      )
      add(
        'tailIndicatorStalk',
        'alloy',
        thin(7, [
          [d * 47, r - 91, 798],
          [d * 122, r - 106, 792],
        ]),
      )
      add('tailIndicator', 'carbon', box(54, 29, 26, 9) + move(d * 133, r - 96, 792))
      add('tailIndicatorLens', 'amber', box(47, 9, 12, 4) + move(d * 133, r - 114, 794))
    }
    const plate = rot(-23, 0, 0) + move(0, r - 122, 743)
    add('numberPlateCarrier', 'alloy', box(165, 12, 102, 6) + plate)
    add('numberPlate', 'metal', box(150, 4, 86, 5) + move(0, -7, 0) + plate)
    add(
      'numberPlateText',
      'alloy',
      'text3d("AETHER",height=22,depth=1.4) | align(x,center,0)' +
        ' | align(y,center,0)' +
        rot(90, 0, 0) +
        move(0, -9.4, 0) +
        plate,
    )
    add('numberPlateReflector', 'lensRed', box(71, 6, 13, 3) + move(0, -7, -53) + plate)
  }

  function feetAndSwing() {
    for (const d of both) {
      group('body')
      bolt('rearsetPivot', face(d, 196, -208, 356), 1.5)
      bolt('rearsetMount', face(d, 196, -152, 413), 1.27)
      add(
        'pegKnurl',
        'tread',
        cyl(16.4, 3.1, 14) + move(0, 0, -29) + array(9, 0, 0, 7.2) + face(d, 239, -208, 356),
      )
      add(
        'heelGuard',
        'alloy',
        side(
          [
            [-248, 371],
            [-179, 407],
            [-153, 445],
            [-207, 437],
            [-254, 401],
          ],
          5,
          d * 193,
        ),
      )
      add(
        'heelGuardGrip',
        'ceramic',
        side(
          [
            [-236, 389],
            [-181, 415],
            [-183, 431],
            [-207, 423],
            [-241, 401],
          ],
          2.5,
          d * 196,
        ),
      )
      group(d > 0 ? 'rearPedal' : 'shiftPedal')
      const tipHeight = d > 0 ? 342 : 335
      add(
        'footControl',
        'alloy',
        thin(8, [
          [d * 205, -208, 356],
          [d * 215, -164, 342],
          [d * 230, -90, 333],
          [d * 240, -50, tipHeight],
        ]),
      )
      add('footControlTip', 'alloy', cyl(11, 34, 12) + face(d, 248, -49, tipHeight))
      add(
        'footControlGrip',
        'rubber',
        cyl(11.6, 3, 12) + move(0, 0, -13) + array(5, 0, 0, 6) + face(d, 248, -49, tipHeight),
      )
      group('swing')
      add('axleAdjusterBoss', 'alloy', box(13, 73, 39, 7) + move(d * 151, r + 14, 314))
      add(
        'axleAdjusterScale',
        'metal',
        box(2, 3, 9) + move(d * 158, r - 10, 331) + array(6, 0, 7, 0),
      )
      add('axleAdjusterScrew', 'metal', cyl(6, 46, 10) + rot(90, 0, 0) + move(d * 143, r - 25, 304))
      add('axleAdjusterLocknut', 'metal', cyl(9, 8, 6) + rot(90, 0, 0) + move(d * 143, r - 39, 304))
    }
    group('swing')
    // Arc over the road tire with separate rolled edges and a forked mount.
    const hugger = [
      [r - 59, 639, 89, 5],
      [r - 23, 648, 101, 7],
      [r + 39, 649, 103, 9],
      [r + 115, 629, 103, 8],
      [r + 183, 591, 100, 8],
      [r + 243, 544, 95, 7],
      [r + 269, 514, 83, 7],
    ]
    add('rearHugger', 'carbon', skin(hugger, 0.56, 22), 62)
    for (const d of both) {
      add(
        'rearHuggerReturn',
        'frame',
        thin(
          3.8,
          stepped(
            [
              [d * 88, r - 56, 639],
              [d * 100, r + 15, 649],
              [d * 102, r + 95, 635],
              [d * 99, r + 177, 597],
              [d * 92, r + 242, 545],
              [d * 83, r + 269, 514],
            ],
            1,
          ),
        ),
      )
      add(
        'rearHuggerBracket',
        'alloy',
        side(
          [
            [r + 165, 421],
            [r + 226, 526],
            [r + 251, 545],
            [r + 254, 521],
            [r + 217, 456],
          ],
          8,
          d * 99,
        ),
      )
      bolt('rearHuggerFastener', face(d, 104, r + 235, 526))
    }
    add(
      'driveGuard',
      'carbon',
      side(
        [
          [r - 35, 427],
          [r + 111, 443],
          [-247, 454],
          [-265, 432],
          [r + 59, 405],
          [r - 28, 403],
        ],
        15,
        -116,
      ),
    )
    for (const y of [r + 64, -298]) bolt('driveGuardMount', face(-1, 124, y, 428))
    group('body')
  }

  function lamp() {
    // Split optic cassettes. The grey rims, dark lens insert and two LEDs
    // occupy independent depths so both projectors remain readable with lamps off.
    const surround = [
      [18, 816],
      [58, 801],
      [104, 809],
      [145, 844],
      [153, 888],
      [140, 917],
      [83, 922],
      [22, 903],
      [11, 874],
    ]
    const plate = (shape, d, depth, y) =>
      extr(
        shape.map(([x, z]) => [d * x, -z]),
        depth,
      ) +
      rot(-90, 0, 0) +
      move(0, y, 0)
    add('lampBridge', 'frame', box(94, 87, 157, 15) + move(0, 634, 855))
    add(
      'lampKeel',
      'carbon',
      skin(
        [
          [537, 789, 26, 13],
          [599, 772, 83, 29],
          [665, 772, 100, 22],
          [715, 783, 57, 10],
        ],
        0.72,
        24,
      ),
    )
    add(
      'flyscreen',
      'paint',
      skin(
        [
          [527, 967, 55, 12],
          [581, 978, 96, 14],
          [633, 980, 136, 13],
          [678, 969, 144, 10],
          [727, 945, 107, 6],
        ],
        0.64,
        30,
      ),
    )
    for (const d of both) {
      add(
        'headlightSideCover',
        'carbon',
        cheek(d, [
          [532, 843, 959, 44, 72],
          [565, 816, 974, 59, 112],
          [618, 810, 970, 87, 137],
          [675, 807, 955, 108, 143],
          [698, 822, 940, 118, 136],
        ]),
        55,
      )
      add(
        'headlightSidePanel',
        'ceramic',
        cheek(d, [
          [568, 870, 929, 93, 110],
          [611, 850, 942, 100, 134],
          [659, 847, 946, 113, 145],
          [686, 859, 940, 117, 139],
        ]),
      )
      add('lampCassette', 'alloy', plate(surround, d, 61, 651))
      const inset = surround.map(([x, z]) => [83 + (x - 83) * 0.88, 860 + (z - 860) * 0.87])
      add('lampCassette', 'ceramic', plate(inset, d, 14, 687))
      add(
        'lensPanel',
        'glass',
        plate(
          inset.map(([x, z]) => [83 + (x - 83) * 0.88, 860 + (z - 860) * 0.83]),
          d,
          4,
          696,
        ),
      )
      for (const [x, z, outer, inner] of [
        [58, 860, 22, 16],
        [103, 857, 22, 16],
      ]) {
        const optic = rot(-90, 0, 0) + move(d * x, 701, z)
        add('projectorRim', 'titanium', pipe(outer, inner, 9, 30) + optic)
        add('projectorPocket', 'glass', cyl(inner - 0.5, 4, 28) + move(0, 0, 2.1) + optic)
        add('projectorLens', 'led', cyl(inner - 5.2, 5, 24) + move(0, 0, 3.1) + optic)
      }
      const brow = [
        [d * 21, 701, 900],
        [d * 64, 707, 917],
        [d * 105, 705, 926],
        [d * 143, 696, 917],
        [d * 150, 687, 891],
      ]
      add('daylightBezel', 'frame', thin(8.6, stepped(brow, 1), 10))
      add(
        'daylightLightPipe',
        'led',
        thin(
          3.8,
          stepped(
            brow.map(([x, y, z]) => [x, y + 7.5, z]),
            1,
          ),
        ),
      )
      add(
        'lampStay',
        'titanium',
        side(
          [
            [471, 843],
            [541, 811],
            [624, 817],
            [635, 866],
            [581, 870],
            [507, 897],
          ],
          12,
          d * 111,
        ),
      )
      for (const [x, y, z] of [
        [112, 502, 864],
        [122, 604, 849],
      ])
        bolt('lampStayBolt', face(d, x, y, z), 1.4)
      add('signalStalk', 'alloy', tube(8, [d * 107, 587, 920], [d * 173, 598, 921]))
      add('signalPuck', 'carbon', box(63, 32, 25, 8) + move(d * 174, 606, 922))
      add('signalLens', 'amber', box(52, 8, 12, 3) + move(d * 174, 624, 923))
      bolt('flyscreenFastener', move(d * 65, 632, 993), 0.9)
    }
  }

  function cockpit() {
    group('steer')
    lamp()
    const yoke = rot(24, 0, 0) + move(0, 414, 938)
    add(
      'topYoke',
      'frame',
      extr(
        [
          [-132, -28],
          [-90, -39],
          [-27, -32],
          [0, -45],
          [27, -32],
          [90, -39],
          [132, -28],
          [143, 18],
          [113, 40],
          [-113, 40],
          [-143, 18],
        ],
        22,
      ) + yoke,
    )
    add('steerStem', 'titanium', pipe(28, 15, 8, 24) + move(0, 0, 14) + yoke)
    add('steerStem', 'alloy', cyl(17, 13, 6) + move(0, 0, 16) + yoke)
    add('ignition', 'ceramic', cyl(24, 22, 24) + move(0, -34, 15) + yoke)
    add('ignition', 'metal', pipe(22, 15, 4, 24) + move(0, -34, 27) + yoke)
    add('ignition', 'alloy', box(20, 4, 3) + rot(0, 0, 22) + move(0, -34, 29) + yoke)

    // The live screen is at (0,506,1055) once the existing throttle pivot is present.
    // Rotate the housing with the screen and put the deep case behind its plane.
    const cluster = rot(-38, 0, 0) + move(0, 522, 1043)
    add('clusterStay', 'frame', tube(11, [0, 439, 929], [0, 528, 998], [0, 524, 1039]))
    add('instrumentHousing', 'carbon', box(224, 30, 123, 11) + cluster)
    add(
      'instrumentBezel',
      'titanium',
      box(224, 8, 119, 8) + ' | cut(' + box(202, 17, 102, 5) + ')' + move(0, -15, 0) + cluster,
    )
    for (const d of both) {
      add(
        'instrumentRubberMount',
        'rubber',
        cyl(12, 13, 12) + rot(90, 0, 0) + move(d * 69, 18, -36) + cluster,
      )
      for (const z of [-51, 51])
        bolt('instrumentScrew', rot(90, 0, 0) + move(d * 103, -19, z) + cluster, 0.53)
    }

    for (const d of both) {
      const x = d * 107
      const upper = move(x, 0, 0) + yoke
      add('forkTop', 'alloy', cyl(41, 25, 28) + upper)
      add('preloadCap', 'titanium', pipe(34, 21, 8, 28) + move(0, 0, 15) + upper)
      add('preloadAdjuster', 'anodized', cyl(17, 13, 12) + move(0, 0, 20) + upper)
      add('preloadScrew', 'metal', cyl(6, 5, 10) + move(0, 0, 28) + upper)
      add('topClamp', 'alloy', box(36, 42, 45, 6) + move(d * 36, 403, bars - 18))
      bolt('topClampBolt', move(d * 36, 408, bars + 8), 1.2)
      add(
        'handlebar',
        'alloy',
        tube(
          14,
          [0, 409, bars - 15],
          [d * 84, 415, bars - 10],
          [d * 155, 416, bars],
          [d * 326, 326, bars - 22],
        ),
      )
      const grip = rot(0, 90 + d * 6, 0) + rot(0, 0, -d * 27.75) + move(d * 269, 356, bars - 13)
      group(d > 0 ? 'throttle' : 'steer')
      add('grip', 'rubber', cyl(19, 125, 24) + grip)
      add(
        'gripRibbing',
        'tread',
        pipe(19.7, 17, 2.3, 16) + move(0, 0, -53) + array(14, 0, 0, 8.25) + grip,
      )
      add('gripFlange', 'rubber', cyl(25, 6, 20) + move(0, 0, -d * 61) + grip)
      add('gripCollar', 'frame', cyl(21.4, 6, 20) + move(0, 0, d * 60) + grip)
      group('steer')
      add('barEndWeight', 'alloy', cyl(19, 21, 24) + move(0, 0, d * 73) + grip)
      add('barEndRing', 'titanium', pipe(19.6, 16, 4, 24) + move(0, 0, d * 79) + grip)
      add('barEndBolt', 'metal', cyl(9, 6, 6) + move(0, 0, d * 86) + grip)
      const switchgear = rot(0, 0, -d * 29) + move(d * 202, 389, bars - 6)
      add('switchHousing', 'ceramic', box(37, 55, 58, 8) + switchgear)
      add('switchHousingSeam', 'frame', box(38, 56, 3, 1) + switchgear)
      add(
        'switchRocker',
        d > 0 ? 'switchRed' : 'alloy',
        box(24, 14, 19, 3) + rot(-14, 0, 0) + move(0, -24, 19) + switchgear,
      )
      add('switchButton', 'alloy', box(13, 12, 10, 3) + move(8 * d, -27, -12) + switchgear)
      add('switchIndex', 'metal', box(6, 2, 1.6) + move(8 * d, -33, -11) + switchgear)
      bolt('switchScrew', move(-8 * d, 7, 29) + switchgear, 0.63)
      add('masterCylinder', 'alloy', box(37, 45, 31, 7) + move(d * 164, 426, bars + 1))
      bolt('leverHingeBolt', move(d * 176, 410, bars + 16), 1.22)
      add('leverHinge', 'metal', cyl(10, 25, 12) + move(d * 176, 410, bars))
      group(d > 0 ? 'frontLever' : 'clutch')
      add(
        'lever',
        'metal',
        thin(
          6.3,
          [
            [d * 176, 410, bars],
            [d * 222, 451, bars - 1],
            [d * 239, 455, bars],
            [d * 279, 438, bars - 14],
            [d * 318, 409, bars - 29],
            [d * 349, 391, bars - 36],
          ],
          12,
        ),
      )
      // Export derives the grip-height pivot from this alloy tip by convention.
      add('leverTip', 'alloy', cyl(9, 14, 16) + move(d * 349, 391, bars - 36))
      add('reachAdjuster', 'titanium', cyl(13, 17, 12) + move(d * 200, 431, bars))
      add('reachAdjuster', 'frame', cyl(8, 3, 8) + move(d * 200, 431, bars + 9))
      group('steer')

      // Mirror glass stays in the same steering group with the original central separation.
      const mirror = rot(0, -d * 7, -d * 7) + move(d * 384, 485, bars + 176)
      add(
        'mirrorStalk',
        'alloy',
        thin(
          9,
          stepped(
            [
              [d * 184, 402, bars],
              [d * 249, 448, bars + 87],
              [d * 297, 493, bars + 131],
              [d * 364, 506, bars + 175],
            ],
            1,
          ),
          11,
        ),
      )
      const lens = [
        [-76, -9],
        [-56, -35],
        [-6, -36],
        [55, -30],
        [83, -13],
        [84, 8],
        [67, 31],
        [28, 38],
        [-16, 36],
        [-55, 25],
        [-74, 10],
      ]
      const cap = (size, depth, y) =>
        extr(
          lens.map(([x, z]) => [x * d * size, z * size]),
          depth,
        ) +
        rot(90, 0, 0) +
        move(0, y, 0) +
        mirror
      add('mirrorCase', 'carbon', cap(1.04, 26, 17))
      add('mirrorGasket', 'alloy', cap(1.025, 6, 4))
      add('mirrorGlass', 'mirror', cap(0.94, 3, 0))
      add(
        'mirrorCaseBack',
        'ceramic',
        pod([
          [20, 0, 79, 33],
          [35, 0, 69, 25],
          [53, -1, 35, 12],
        ]) + mirror,
      )
    }
    const reservoir = rot(-8, 0, 0) + move(142, 439, bars + 71)
    add(
      'fluidReservoirMount',
      'alloy',
      tube(7, [159, 425, bars], [135, 442, bars + 35], [142, 439, bars + 57]),
    )
    add('fluidReservoir', 'fluid', cyl(23, 31, 24) + reservoir)
    add('reservoirCap', 'frame', cyl(25.5, 11, 24) + move(0, 0, 19) + reservoir)
    add('reservoirCapRing', 'titanium', pipe(25.5, 22, 2, 24) + move(0, 0, 24) + reservoir)
    add(
      'reservoirBoot',
      'rubber',
      thin(5, [
        [148, 429, bars + 56],
        [149, 420, bars + 40],
        [155, 430, bars + 30],
        [168, 432, bars + 14],
      ]),
    )
    sockets({ add, group, pts, cyl, move, axle }, streetCircuit(bars, f, true))
  }

  return {
    distinctEngine: true,
    distinctHugger: true,
    header,
    body() {
      engine()
      exhaust()
      bodywork()
      rearwork()
      feetAndSwing()
    },
    cockpit,
  }
}
