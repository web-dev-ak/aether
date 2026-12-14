// Shared Sculta-Pipe tooling for the detailed bikes. All coordinates in mm, +Y forward.
// Keep the silhouettes and rider contact points editable independently of the exporter.
import { buildAtlas } from './atlas.mjs'
export function buildMotorcycleDetails({
  adventure,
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
  pts,
  pod,
  loop,
  n,
  group,
}) {
  const both = [-1, 1]
  const radial = (count) => ' | radial(' + count + ',r=0)'
  const turn = (profile, segs = 32) => 'revolve(' + pts(profile) + ',segs=' + segs + ')'
  const loft = (rows, count) =>
    'loft([' +
    rows.map(([y, p]) => '(' + y + ',' + pts(p) + ')').join(',') +
    '],segs=' +
    count +
    ')' +
    rot(-90, 0, 0)
  // A cross-section with a broad crown and tucked flanks, changing along the centreline.
  function skin(rows, exponent = 0.76, sides = 40) {
    const shape = (x) => Math.sign(x) * Math.abs(x) ** exponent
    return loft(
      rows.map(([y, z, width, top, bottom = top, flare = 0]) => [
        y,
        loop(sides, (a) => {
          const h = shape(Math.sin(a))
          return [width * shape(Math.cos(a)) * (1 + flare * h), -z - h * (h < 0 ? bottom : top)]
        }),
      ]),
      sides,
    )
  }
  // Swept outer shell with a hard reflection line at the shoulder.
  function panel(d, rows) {
    return loft(
      rows.map(([y, inner, outer, lo, hi, sweep = 0]) => [
        y,
        [
          [0, 0.06],
          [0.24, 0],
          [0.61, 0.045],
          [0.86, 0.31],
          [1, 0.72],
          [0.98, 0.83],
          [0.82, 0.96],
          [0.57, 1],
          [0.11, 0.94],
          [0, 0.79],
        ].map(([u, v]) => [
          d * (inner + (outer - inner) * u + sweep * (v - 0.5)),
          -lo - (hi - lo) * v,
        ]),
      ]),
      20,
    )
  }
  function bolt(name, pose, size = 1) {
    add(name, 'metal', cyl(5.5 * size, 4 * size, adventure && size <= 1.25 ? 8 : 12) + pose)
    add(name, 'alloy', cyl(3 * size, 1.3 * size, 6) + move(0, 0, 2 * size) + pose)
  }
  function header(x) {
    const end = classic ? Math.sign(x) * 76 : x * 0.46 + 72
    const path = [
      [x, 225, 607],
      [x, 319, 564],
      [x, 368, 497],
      [x, 363, 349],
      [x, 338, 237],
      [x, 269, 187],
      [x, 133, 159],
      [x * 0.85, -37, 161],
      [end, -225, 189],
    ]
    // Two passes of corner cutting keep bends smooth without changing the flanges.
    let bends = path
    for (let pass = 0; pass < 2; pass++) {
      bends = [
        bends[0],
        ...bends
          .slice(1)
          .flatMap((b, i) =>
            [0.25, 0.75].map((t) => b.map((v, j) => bends[i][j] * (1 - t) + v * t)),
          ),
        bends.at(-1),
      ]
    }
    add('header', 'titanium', tube(24, ...bends))
    add('header', 'bronze', tube(25.3, ...bends.slice(0, 8)))
    for (const k of [7, 20, 22, 28])
      add(
        'header',
        'metal',
        tube(
          25.6,
          bends[k],
          bends[k].map((v, j) => v + (bends[k + 1][j] - v) * 0.21),
        ),
      )
  }
  function body() {
    for (const d of both) {
      const face = (x, y, z) => rot(0, d * 90, 0) + move(d * x, y, z)
      // Ribbed engine casing, starter cover, oil sight plug, side coolant plumbing.
      add(
        'cover',
        'frame',
        turn(
          [
            [77, -4],
            [76, 1],
            [66, 5],
            [38, 7],
            [30, 10],
          ],
          36,
        ) + face(233, 36, 389),
      )
      add('cover', 'metal', pipe(33, 31, 2, 32) + face(241, 36, 389))
      add('cover', 'alloy', cyl(19, 6, 12) + face(244, 36, 389))
      add('fasteners', 'metal', cyl(5, 7, 6) + move(66, 0, 0) + radial(6) + face(239, 36, 389))
      add('startMotor', 'frame', cyl(40, 11, 24) + face(207, 154, 481))
      add('startMotor', 'alloy', cyl(27, 15, 16) + face(208, 154, 481))
      add('startMotor', 'titanium', cyl(5, 5, 6) + move(35, 0, 0) + radial(4) + face(214, 154, 481))
      add(
        'case',
        'alloy',
        side(
          [
            [-129, 390],
            [-112, 334],
            [-53, 265],
            [166, 259],
            [231, 293],
            [239, 427],
            [121, 487],
            [-12, 521],
            [-107, 476],
          ],
          17,
          d * 184,
        ),
      )
      add(
        'case',
        'alloy',
        tube(
          14,
          [d * 120, 277, 688],
          [d * 145, 312, 683],
          [d * 163, 323, 668],
          [d * 185, 310, 633],
          [d * 192, 284, 569],
          [d * 185, 240, 515],
          [d * 175, 211, 469],
        ),
      )
      for (const z of [540, 553, 639])
        add(
          'case',
          'metal',
          cyl(16, 6) + rot(-26, 0, 0) + move(d * 187, z > 600 ? 307 : 269 + (z - 540) * 0.5, z),
        )
      for (const y of [110, 215])
        add('cylinders', 'frame', cyl(7, 192, 12) + rot(-19, 0, 0) + move(d * 178, y, 587))
      rearset(d, face)
      rearHardware(d, face)
    }
    bodywork()
  }
  function rearset(d, face) {
    add(
      'rearset',
      'alloy',
      side(
        [
          [-292, 418],
          [-178, 399],
          [-140, 464],
          [-282, 493],
        ],
        9,
        d * 193,
      ),
    )
    for (const y of [-250, -215, -180])
      add('rearset', 'titanium', tube(4, [d * 199, y, 425], [d * 199, y - 22, 463]))
    bolt('pivot', face(208, -136, 428), 2.25)
    add('pivot', 'titanium', pipe(28, 21, 6, 24) + face(192, -136, 428))
    // Linkage rotates around the rearset boss independently from the swingarm.
    group(d > 0 ? 'rearPedal' : 'shiftPedal')
    add(
      'pedal',
      'titanium',
      side(
        [
          [-224, 359],
          [-207, 371],
          [-176, 357],
          [-91, 331],
          [-62, 340],
          [-54, 328],
          [-85, 313],
          [-185, 340],
          [-218, 342],
        ],
        10,
        d * 205,
      ),
    )
    add('pedal', 'rubber', cyl(11, 53) + face(229, -63, 333))
    group('body')
    add(
      'pegGrip',
      'metal',
      pipe(16.6, 14, 2, 12) + ' | array(8,(0,0,8))' + axle + move(213 * d, -208, 356),
    )
  }
  function rearHardware(d, face) {
    // Seat supports and rear wheel adjuster hardware.
    if (!adventure) {
      add(
        'subframe',
        'alloy',
        tube(11, [d * 146, -207, 601], [d * 126, -412, 644], [d * 103, -563, classic ? 744 : 817]),
      )
      add('subframe', 'frame', tube(11, [d * 149, -158, 716], [d * 126, -412, 644]))
    }
    group('swing')
    if (d > 0) {
      const rear = rot(26, 0, 0) + move(113, r + 65, 417)
      for (const y of [-21, 21]) {
        add('rearCaliper', 'bronze', cyl(21, 23, 18) + axle + move(17, y, 0) + rear)
        add('rearCaliper', 'alloy', cyl(15, 4, 16) + axle + move(29, y, 0) + rear)
        bolt('rearCaliper', axle + move(32, y, 0) + rear)
      }
      add(
        'rearCaliper',
        'frame',
        tube(7, [116, r + 39, 390], [128, r + 57, 346], [133, r + 117, 344]),
      )
      add(
        'rearCaliper',
        'rubber',
        tube(
          5,
          [128, r + 102, 433],
          [136, r + 149, 426],
          [144, r + 219, 415],
          [140, -264, 475],
          [139, -160, 469],
        ),
      )
    }
    add('axleNut', 'alloy', box(14, 88, 52, 5) + move(d * 156, r + 9, 314))
    add('axleNut', 'titanium', pipe(23, 15, 8, 24) + face(166, r, 314))
    add('axleNut', 'frame', cyl(12, 4, 8) + face(172, r, 314))
    add('axleNut', 'metal', cyl(6, 80, 10) + rot(90, 0, 0) + move(d * 139, r - 27, 313))
    add('axleNut', 'titanium', cyl(11, 11, 6) + rot(90, 0, 0) + move(d * 139, r - 47, 313))
    group('body')
  }
  function bodywork() {
    // Separate twin pipes on the roadster, upswept short titanium can on the sport.
    for (const d of classic ? both : [1]) {
      const angle = classic ? 15 : 31
      const t = rot(90 - angle, 0, 0) + move(d * 218, -338, 231)
      const len = classic ? 392 : 322
      const at = (z) => move(0, 0, z) + t
      add(
        'collector',
        'bronze',
        tube(
          38,
          [classic ? d * 68 : 70, -190, 180],
          [d * 104, -229, 188],
          [d * 145, -256, 197],
          [d * 188, -292, 211],
          [d * 208, -315, 221],
          [d * 218, -338, 231],
          [d * 218, -364, classic ? 238 : 247],
        ),
      )
      add(
        'silencer',
        'titanium',
        turn(
          [
            [38, 0],
            [40, 12],
            [41, 41],
            [50, 64],
            [65, 90],
            [68, 101],
            [68, len - 19],
            [65, len - 6],
            [59, len],
          ],
          36,
        ) + t,
      )
      for (const z of [15, 23, 43, 95, 105, len - 19, len - 12])
        add(
          'clamp',
          z < 95 ? 'bronze' : 'metal',
          pipe(z < 95 ? 43 : 69, z < 95 ? 37 : 63, 4, 30) + at(z),
        )
      add('heatshield', 'alloy', pipe(69, 65, classic ? 171 : 68, 32) + at(classic ? 213 : 165))
      add('clamp', 'frame', pipe(72, 65, 21, 36) + at(len - 74))
      const sy = -338 - (len - 74) * Math.cos((angle * Math.PI) / 180)
      const sz = 231 + (len - 74) * Math.sin((angle * Math.PI) / 180)
      add(
        'clamp',
        'frame',
        tube(10, [d * 218, sy, sz + 58], [d * 197, sy + 28, sz + 101], [d * 126, -412, 644]),
      )
      bolt('clamp', rot(0, d * 90, 0) + move(d * 227, sy, sz + 58), 1.5)
      add(
        'endcap',
        'alloy',
        turn(
          [
            [64, -8],
            [68, -2],
            [67, 4],
            [56, 18],
            [49, 21],
          ],
          36,
        ) + at(len),
      )
      add('endcap', 'metal', pipe(48, 40, 10, 36) + at(len + 22))
      add('outlet', 'tread', cyl(40, 1, 36) + at(len + 21.5))
      add('outlet', 'frame', pipe(33, 31, 5, 28) + at(len + 23))
      add('endcap', 'metal', cyl(3, 4, 8) + move(55, 0, 17) + radial(8) + at(len))
    }
    tank()
    tail()
    if (!classic) fairing()
    else {
      for (const d of both) {
        add(
          'sidePanel',
          'ceramic',
          panel(d, [
            [-427, 107, 127, 699, 736],
            [-321, 121, 153, 626, 748],
            [-206, 135, 166, 568, 765],
            [-122, 146, 168, 629, 786],
            [-97, 141, 159, 697, 775],
          ]),
        )
        add(
          'stripe',
          'accent',
          tube(
            2.8,
            [d * 124, -389, 718],
            [d * 154, -321, 707],
            [d * 166, -210, 701],
            [d * 169, -150, 712],
          ),
        )
        for (const y of [-226, -197, -168])
          add(
            'vent',
            'alloy',
            side(
              [
                [y, 642],
                [y + 11, 645],
                [y - 6, 679],
                [y - 16, 677],
              ],
              6,
              d * 166,
            ),
          )
        add('badge', 'frame', cyl(43, 6, 32) + axle + move(d * 201, 174, 889))
        add('badge', 'titanium', pipe(41, 38, 4, 32) + axle + move(d * 205, 174, 889))
        add(
          'badge',
          'accent',
          side(
            [
              [147, 875],
              [170, 911],
              [178, 911],
              [202, 875],
              [192, 875],
              [174, 900],
              [157, 875],
            ],
            4,
            d * 206,
          ),
        )
      }
      add('radiator', 'alloy', box(299, 48, 146, 9) + rot(-21, 0, 0) + move(0, 363, 626))
      add(
        'grille',
        'frame',
        box(281, 8, 4) +
          move(0, 0, -59) +
          ' | array(13,(0,0,10))' +
          rot(-21, 0, 0) +
          move(0, 386, 617),
      )
    }
  }
  function tank() {
    const e = classic ? 0.89 : 0.71
    add(
      'tank',
      'paint',
      skin(
        [
          [-145, 817, 64, 23, 34],
          [-124, 823, 96, 54, 48],
          [-82, 838, 122, 81, 69],
          [-22, 851, 147, 107, 86],
          [48, 864, 174, 125, 101],
          [111, 877, 194, 127, 120],
          [168, 880, 203, 128, 132],
          [206, 880, 204, 128, 135],
          [247, 880, 199, 124, 134],
          [287, 876, 181, 112, 124],
          [321, 870, 152, 96, 112],
          [356, 860, 112, 71, 76],
          [389, 847, 63, 41, 44],
        ],
        e,
        48,
      ),
      70,
    )
    if (!classic)
      add(
        'spine',
        'carbon',
        skin([
          [-122, 871, 29, 7],
          [-81, 916, 55, 8],
          [-23, 954, 65, 10],
          [47, 986, 55, 9],
          [108, 999, 43, 10],
          [144, 999, 36, 9],
        ]),
      )
    else
      add(
        'spine',
        'carbon',
        skin([
          [-111, 866, 34, 5],
          [-32, 926, 44, 6],
          [76, 970, 42, 5],
        ]),
      )
    const lid = move(0, 185, 1006)
    add('cap', 'alloy', cyl(65, 12, 48) + lid)
    add('cap', 'metal', pipe(62, 45, 7, 48) + move(0, 0, 6) + lid)
    add('cap', 'frame', pipe(44, 39, 5, 40) + move(0, 0, 7) + lid)
    add('cap', 'titanium', cyl(38, 6, 40) + move(0, 0, 7) + lid)
    add('cap', 'alloy', cyl(4.7, 2, 12) + move(53, 0, 10) + radial(7) + lid)
    add('cap', 'metal', cyl(2.5, 2, 6) + move(53, 0, 10.6) + radial(7) + lid)
    add('key', 'frame', box(44, 52, 6, 2) + move(0, 4, 12) + lid)
    add('key', 'titanium', box(38, 38, 6, 2) + move(0, 8, 14) + lid)
    add('key', 'tread', box(13, 4, 2) + move(0, 2, 17) + lid)
    add('key', 'metal', cyl(6, 46, 16) + axle + move(0, 30, 15) + lid)
  }
  function tail() {
    const y = r - (classic ? 111 : 121),
      z = classic ? 790 : 933
    const end = move(0, y, z)
    const rise = classic ? 20 : 138
    add(
      'undertray',
      'alloy',
      skin(
        [
          [y + 21, z - 26, 94, 25, 22],
          [y + 91, z - 40, 118, 44, 37],
          [r + 126, seat + rise - 79, 135, 52, 42],
          [-411, 725, 137, 61, 39],
          [-228, 695, 142, 61, 43],
          [-62, 679, 136, 74, 45],
        ],
        0.64,
      ),
    )
    add(
      'tail',
      'paint',
      skin(
        [
          [y, z + 13, 109, 8, 6],
          [y + 16, z + 10, 132, 15, 12],
          [y + 73, z + 4, 146, 18, 25],
          [r + 41, z - 7, 155, 22, 48],
          [r + 119, seat + rise - 36, 159, 29, 58],
          [-429, 743, 142, 37, 51],
          [-298, 726, 144, 35, 43],
          [-101, 725, 139, 40, 53],
        ],
        0.61,
      ),
    )
    for (const d of both) {
      add(
        'tail',
        'paint',
        panel(d, [
          [y + 3, 101, 116, z - 19, z + 18],
          [y + 50, 96, 145, z - 52, z + 15],
          [r + 52, 111, 155, z - 71, z + 7],
          [r + 175, 113, 154, seat + rise - 123, seat + rise - 54],
          [-366, 122, 147, 695, 751],
        ]),
      )
      add(
        'tail',
        'carbon',
        tube(
          6,
          [d * 116, y + 49, z - 49],
          [d * 143, r + 42, z - 73],
          [d * 135, r + 182, seat + rise - 115],
          [d * 132, -326, 700],
        ),
      )
    }
    add(
      'riderSeat',
      'saddle',
      skin(
        [
          [-539, seat + (classic ? 5 : 82), 131, 21, 29],
          [-488, seat + (classic ? 9 : 59), 149, 25, 49],
          [-411, seat + 15, 152, 29, 48],
          [-335, seat - 1, 145, 27, 49],
          [-260, seat - 8, 134, 26, 41],
          [-182, seat, 116, 25, 43],
          [-117, seat + 16, 98, 25, 42],
          [-65, seat + 45, 84, 17, 41],
        ],
        0.66,
      ),
    )
    add(
      'pillion',
      'saddle',
      skin(
        [
          [y + 61, z + 21, 98, 6, 16],
          [r - 7, z + 24, 126, 21, 23],
          [r + 56, z + 17, 144, 32, 38],
          [r + 111, seat + rise, 146, 24, 39],
          [-492, seat + (classic ? 7 : 64), 147, 13, 26],
        ],
        0.68,
      ),
    )
    if (classic)
      for (let i = 0; i < 6; i++) {
        const a = -670 + i * 33,
          h = 839 - i * 2.5
        add(
          'pillion',
          'rubber',
          tube(
            1.5,
            [-133, a, h - 17],
            [-108, a, h - 7],
            [-67, a, h - 2],
            [0, a, h],
            [67, a, h - 2],
            [108, a, h - 7],
            [133, a, h - 17],
          ),
        )
      }
    // Recessed stop lamp, light pipes and a separate set of point emitters.
    add('stopHousing', 'alloy', box(217, 51, 56, 13) + move(0, 21, -21) + end)
    add('stopHousing', 'lensRed', box(205, 14, 44, 6) + move(0, -5, -19) + end)
    for (const d of both) {
      add(
        'stop',
        'brake',
        tube(
          5.4,
          [d * 4, -14, -32],
          [d * 69, -14, -32],
          [d * 92, -14, -20],
          [d * 94, -14, -9],
          [d * 61, -14, -7],
          [d * 7, -14, -12],
        ) + end,
      )
      add(
        'stop',
        'brake',
        cyl(3, 4, 8) +
          rot(90, 0, 0) +
          move(d * 9, -13, -21) +
          ' | array(8,(' +
          d * 8 +
          ',0,0))' +
          end,
      )
    }
    const plate = rot(-26, 0, 0) + move(0, classic ? -160 : -108, -170) + end
    for (const d of both) {
      add(
        'carrier',
        'frame',
        tube(10, [d * 50, 50, -40], [d * 42, -31, -76], [d * 47, classic ? -149 : -99, -151]) + end,
      )
      add('carrier', 'alloy', tube(8, [d * 38, -47, -97], [d * 108, -68, -98]) + end)
      add('carrier', 'carbon', box(61, 29, 24, 9) + move(d * 125, -71, -99) + end)
      add('indicator', 'amber', box(52, 9, 12, 4) + move(d * 125, -85, -99) + end)
      bolt('carrier', rot(90, 0, 0) + move(d * 61, -10, 30) + plate, 0.84)
    }
    add('carrier', 'alloy', box(172, 13, 108, 5) + plate)
    add('carrier', 'metal', box(161, 3, 94, 1) + move(0, -7, 0) + plate)
    add(
      'carrier',
      'alloy',
      'text3d("AETHER",height=26,depth=1.6) | align(x,center,0) | align(y,center,0)' +
        rot(90, 0, 0) +
        move(0, -9, 0) +
        plate,
    )
    add('carrier', 'lensRed', box(76, 9, 15, 3) + move(0, 0, -60) + plate)
  }
  function fairing() {
    add('radiator', 'alloy', box(378, 56, 253, 15) + rot(-17, 0, 0) + move(0, 331, 570))
    add(
      'grille',
      'frame',
      box(350, 9, 4) +
        move(0, 0, -105) +
        ' | array(24,(0,0,9))' +
        rot(-17, 0, 0) +
        move(0, 357, 562),
    )
    add(
      'belly',
      'carbon',
      skin(
        [
          [-269, 182, 101, 17, 18],
          [-203, 178, 157, 36, 32],
          [30, 190, 206, 54, 66],
          [238, 218, 201, 72, 74],
          [350, 277, 136, 54, 31],
          [369, 340, 113, 16, 28],
        ],
        0.68,
      ),
    )
    for (const d of both) {
      // Continuous lower pan and air channel. Air exits between the two painted blades.
      add(
        'bellyWing',
        'paint',
        panel(
          d,
          [
            [-233, 112, 137, 162, 184],
            [-135, 145, 188, 140, 207],
            [-14, 172, 208, 134, 232],
            [111, 179, 225, 143, 276],
            [207, 187, 233, 162, 330],
            [309, 165, 222, 222, 410],
            [382, 143, 205, 285, 442],
          ],
          23,
        ),
      )
      add(
        'stripe',
        'accent',
        tube(
          3,
          [d * 191, -86, 166],
          [d * 202, -14, 176],
          [d * 210, 36, 194],
          [d * 220, 111, 222],
          [d * 228, 207, 274],
          [d * 222, 286, 326],
        ),
      )
      add(
        'duct',
        'carbon',
        panel(d, [
          [62, 167, 198, 534, 591],
          [137, 165, 203, 454, 670],
          [196, 174, 214, 324, 722],
          [279, 163, 218, 301, 746],
          [367, 141, 209, 363, 764],
          [446, 131, 195, 552, 799],
        ]),
      )
      add(
        'fin',
        'ceramic',
        panel(d, [
          [82, 163, 209, 524, 572],
          [122, 196, 219, 437, 607],
          [176, 193, 222, 376, 603],
          [255, 199, 228, 393, 648],
          [320, 170, 219, 530, 659],
        ]),
      )
      add(
        'shroud',
        'paint',
        panel(d, [
          [146, 191, 210, 272, 311],
          [219, 196, 239, 259, 389],
          [262, 195, 244, 279, 532],
          [306, 186, 243, 333, 660],
          [363, 175, 235, 365, 718],
          [421, 174, 226, 441, 742],
          [470, 152, 216, 542, 779],
          [544, 144, 199, 699, 813],
        ]),
      )
      add(
        'vent',
        'paint',
        panel(d, [
          [12, 153, 177, 620, 639],
          [89, 176, 212, 531, 677],
          [139, 187, 224, 456, 640],
          [166, 191, 226, 422, 593],
          [199, 194, 227, 443, 520],
          [251, 199, 235, 505, 532],
        ]),
      )
      add(
        'intakeTrim',
        'alloy',
        tube(
          7,
          [d * 218, 131, 598],
          [d * 228, 182, 476],
          [d * 231, 202, 485],
          [d * 238, 241, 550],
          [d * 235, 255, 611],
        ),
      )
      for (let k = 0; k < 3; k++)
        add(
          'louvre',
          'frame',
          tube(4, [d * 223, 165 + 12 * k, 523 + 30 * k], [d * 227, 241 + 14 * k, 552 + 30 * k]),
        )
      add(
        'sidePanel',
        'paint',
        panel(d, [
          [-83, 122, 141, 707, 726],
          [-16, 128, 176, 677, 772],
          [57, 140, 208, 625, 801],
          [152, 158, 229, 568, 818],
          [259, 169, 243, 596, 845],
          [372, 148, 243, 636, 852],
          [483, 134, 232, 674, 877],
          [594, 131, 227, 761, 897],
          [687, 117, 210, 812, 879],
        ]),
      )
      add(
        'seam',
        'carbon',
        tube(
          3,
          [d * 215, 121, 607],
          [d * 229, 196, 602],
          [d * 239, 286, 638],
          [d * 236, 382, 672],
          [d * 220, 471, 712],
        ),
      )
      add(
        'aero',
        'carbon',
        panel(d, [
          [63, 188, 206, 692, 699],
          [165, 214, 236, 679, 726],
          [247, 222, 251, 688, 762],
          [356, 218, 251, 734, 791],
          [462, 191, 234, 782, 804],
        ]),
      )
      add(
        'slash',
        'accent',
        tube(3, [d * 218, 107, 755], [d * 232, 167, 779], [d * 243, 257, 797], [d * 244, 358, 814]),
      )
      add('trim', 'accent', tube(4, [d * 247, 234, 711], [d * 252, 285, 734], [d * 251, 361, 766]))
      for (const [x, y, z] of [
        [245, 307, 566],
        [242, 347, 789],
        [224, 471, 758],
        [225, 119, 244],
      ])
        bolt('rivet', rot(0, d * 90, 0) + move(d * x, y, z), 1.14)
    }
    // Nose drops below the dashboard. The screen bridges a hollow cockpit opening.
    add(
      'nose',
      'paint',
      skin(
        [
          [550, 826, 126, 43, 34],
          [617, 860, 196, 56, 74],
          [696, 868, 215, 78, 93],
          [764, 873, 201, 65, 84],
          [825, 873, 162, 46, 61],
          [867, 868, 117, 33, 42],
          [903, 860, 60, 16, 21],
          [912, 860, 28, 8, 11],
        ],
        0.66,
      ),
    )
    add(
      'intake',
      'alloy',
      skin(
        [
          [610, 783, 126, 32, 27],
          [718, 784, 178, 44, 33],
          [799, 798, 142, 56, 26],
          [871, 820, 90, 30, 27],
          [904, 839, 42, 14, 17],
        ],
        0.58,
      ),
    )
    for (const d of both) {
      add(
        'cheek',
        'paint',
        panel(d, [
          [420, 167, 183, 729, 799],
          [500, 146, 213, 734, 898],
          [588, 120, 231, 761, 966],
          [662, 116, 226, 807, 987],
          [739, 90, 204, 832, 963],
          [803, 81, 179, 856, 930],
          [871, 55, 110, 856, 902],
        ]),
      )
      add(
        'blade',
        'carbon',
        panel(d, [
          [540, 161, 210, 746, 759],
          [648, 180, 228, 763, 819],
          [746, 141, 211, 791, 853],
          [828, 78, 158, 808, 846],
          [888, 59, 91, 823, 837],
        ]),
      )
      const strip = [
        [d * 46, 902, 857],
        [d * 81, 890, 859],
        [d * 126, 863, 868],
        [d * 165, 824, 886],
        [d * 195, 775, 908],
        [d * 207, 739, 920],
      ]
      add('socket', 'glass', tube(23, ...strip))
      add(
        'daylight',
        'led',
        tube(4.8, ...strip.map(([x, y, z], i) => [x + d * (i * 3 + 1), y + 20 - i * 2, z + 13])),
      )
      add(
        'intakeRim',
        'frame',
        tube(6, ...strip.map(([x, y, z], i) => [x + d * i * 3, y + 13 - i, z - 19])),
      )
      const light = rot(-82, 0, -d * 29) + move(d * 106, 888, 856)
      add('projector', 'metal', pipe(19, 14, 12, 24) + light)
      add('projector', 'led', cyl(13, 10, 24) + move(0, 0, 4) + light)
      add(
        'cheek',
        'ceramic',
        panel(d, [
          [405, 147, 167, 764, 827],
          [475, 130, 207, 815, 927],
          [547, 117, 228, 853, 992],
          [618, 104, 216, 871, 995],
          [716, 95, 172, 888, 961],
        ]),
      )
    }
    // Bent polycarbonate panel. A swept lens avoids filling the rider's line of sight.
    const arc = loop(41, (_, i) => {
      const u = i / 20 - 1
      return [u * 217, -184 * (1 - u * u) ** 1.52]
    })
    const shape = arc.concat([...arc].reverse().map(([x, h]) => [x, h + 3]))
    add(
      'windscreen',
      'shield',
      'sweep(' +
        pts(shape) +
        ',' +
        pts([
          [0, 0, 0],
          [0, 132, 0],
          [0, 270, 0],
        ]) +
        ',scale_end=0.58)' +
        rot(-31, 0, 0) +
        move(0, 528, 1030),
      74,
    )
    for (const d of both) {
      add(
        'windscreen',
        'ceramic',
        tube(7, [d * 216, 528, 1030], [d * 171, 641, 962], [d * 126, 759, 891]),
      )
      add(
        'windscreen',
        'carbon',
        panel(d, [
          [496, 172, 195, 915, 964],
          [529, 174, 221, 905, 1031],
          [578, 156, 213, 901, 1009],
          [665, 124, 182, 915, 967],
        ]),
      )
      for (let k = 0; k < 3; k++)
        bolt('rivet', rot(-31, 0, 0) + move(d * (213 - k * 21), 536 + k * 53, 1031 - k * 32), 1.17)
    }
    add(
      'windscreen',
      'ceramic',
      tube(3.3, ...arc.map(([x, h]) => [x, 528 - h * 0.515, 1030 - h * 0.857])),
    )
  }
  function cockpit() {
    group('steer')
    const upright = classic || adventure
    if (classic) {
      const lamp = rot(-82, 0, 0) + move(0, 597, 866)
      add(
        'lampShell',
        'alloy',
        turn(
          [
            [38, -94],
            [77, -80],
            [98, -60],
            [110, -23],
            [110, 39],
            [107, 56],
          ],
          40,
        ) + lamp,
      )
      add('lampRing', 'metal', pipe(111, 99, 24, 48) + move(0, 0, 58) + lamp)
      add('lampRing', 'frame', pipe(98, 90, 13, 48) + move(0, 0, 67) + lamp)
      add('lens', 'glass', cyl(91, 12, 48) + move(0, 0, 62) + lamp)
      add('halo', 'led', pipe(87, 83, 4, 48) + move(0, 0, 69) + lamp)
      for (const d of both) {
        const optic = move(0, d * 36, 69) + lamp
        add('lampRing', 'titanium', pipe(27, 22, 7, 28) + optic)
        add('lowBeam', 'led', cyl(21, 6, 24) + optic)
        add(
          'lampMount',
          'frame',
          tube(13, [d * 110, 488, 803], [d * 113, 599, 855], [d * 107, 457, 894]),
        )
        bolt('lampRing', rot(0, d * 90, 0) + move(d * 125, 599, 855), 2)
        add('lampMount', 'alloy', cyl(10, 82, 12) + axle + move(d * 145, 577, 804))
        add('signal', 'amber', cyl(16, 28, 20) + rot(90, 0, 0) + move(d * 182, 586, 804))
      }
      add('lowBeam', 'titanium', box(178, 11, 6, 2) + move(0, 0, 73) + lamp)
    }
    // Recesses in the top bridge, concentric fasteners and fork preload adjusters.
    const top = rot(26, 0, 0) + move(0, 410, 950)
    const bridge = [
      [-105, -39],
      [-36, -52],
      [0, -65],
      [36, -52],
      [105, -39],
      [137, -21],
      [142, 16],
      [119, 38],
      [-119, 38],
      [-142, 16],
      [-137, -21],
    ]
    let yoke = extr(bridge, 26)
    for (const d of both) yoke += ' | cut(' + box(37, 39, 54, 7) + move(d * 51, -7, 0) + ')'
    add('yoke', 'frame', yoke + top)
    for (const [z, ro, ri, mat] of [
      [14, 27, 19, 'metal'],
      [16, 19, 12, 'alloy'],
      [17, 13, 8, 'metal'],
    ]) {
      add('yoke', mat, pipe(ro, ri, 6, ro === 19 ? 6 : 24) + move(0, -30, z) + top)
    }
    add('yoke', 'tread', cyl(8, 8) + move(0, -30, 14) + top)
    const ignition = move(0, 41, -2) + top
    add('ignition', 'ceramic', cyl(34, 44, 32) + ignition)
    add('ignition', 'titanium', pipe(26, 19, 4, 32) + move(0, 0, 22) + ignition)
    add('ignition', 'frame', cyl(18, 8, 24) + move(0, 0, 21) + ignition)
    add('ignition', 'rubber', box(28, 9, 18, 3) + rot(0, 0, 28) + move(0, 0, 32) + ignition)
    for (const d of both) {
      const tip = move(d * 107, 0, 0) + top
      add('yoke', 'alloy', cyl(43, 31, 32) + tip)
      add(
        'stanchion',
        'metal',
        turn(
          [
            [34, 14],
            [35, 17],
            [32, 20],
            [29, 22],
          ],
          32,
        ) + tip,
      )
      add('stanchion', 'titanium', cyl(24, 9, 6) + move(0, 0, 23) + tip)
      add('stanchion', 'alloy', pipe(18, 12, 5, 28) + move(0, 0, 28) + tip)
      add('stanchion', 'anodized', cyl(13, 12, 12) + move(0, 0, 31) + tip)
      add('stanchion', 'metal', cyl(7, 4, 16) + move(0, 0, 38) + tip)
      add('stanchion', 'frame', box(10, 2, 1) + rot(0, 0, d * 30) + move(0, 0, 40) + tip)
      for (const y of [-30, 20]) bolt('yoke', move(d * 81, y, 15) + top, 1.25)
      const base = upright ? [d * 31, 406, bars] : [d * 107, 418, 926]
      if (upright) {
        add('bar', 'frame', tube(16, [d * 32, 418, 950], base))
        add('bar', 'metal', box(32, 43, 34, 7) + move(...base))
        bolt('bar', move(d * 31, 403, bars + 17))
      }
      add(
        'bar',
        classic ? 'metal' : 'alloy',
        tube(
          13,
          [0, 410, upright ? bars : 922],
          base,
          [d * 145, 420, bars],
          [d * 324, 327, bars - 21],
        ),
      )
      // Centre of the 128 mm grip matches the IK palm target. Rotate about its own oblique axis.
      const handle = rot(0, 90 + d * 6, 0) + rot(0, 0, -d * 27.75) + move(d * 269, 356, bars - 13)
      if (d > 0) group('throttle')
      add('grip', 'rubber', cyl(18, 128, 24) + handle)
      add(
        'grip',
        'tread',
        pipe(19, 17, 2.4, 16) + move(0, 0, -56) + ' | array(15,(0,0,8))' + handle,
      )
      add('grip', 'rubber', cyl(26, 6, 24) + move(0, 0, -d * 62) + handle)
      add('grip', 'frame', cyl(20, 7, 24) + move(0, 0, d * 61) + handle)
      group('steer')
      add('grip', 'alloy', cyl(18, 26, 24) + move(0, 0, d * 76) + handle)
      add('grip', 'metal', pipe(18.4, 15, 3, 24) + move(0, 0, d * 71) + handle)
      add('grip', 'titanium', cyl(9, 6, 6) + move(0, 0, d * 89) + handle)
      const controls = rot(0, 0, -d * 26) + move(d * 190, 396, bars - 1)
      add('switch', 'ceramic', box(42, 64, 69, 9) + controls)
      add('switch', 'rubber', box(37, 67, 5, 2) + move(0, 0, -10) + controls)
      add(
        'switch',
        d > 0 ? 'switchRed' : 'frame',
        box(28, 18, 23, 5) + rot(-24, 0, 0) + move(0, -30, 17) + controls,
      )
      add('switch', 'alloy', box(28, 16, 14, 3) + move(0, -33, -16) + controls)
      add('switch', 'metal', box(11, 2, 2) + move(0, -41, -15) + controls)
      for (const side of both) bolt('switch', move(side * 12, -6, 34) + controls, 0.64)
      add('leverPin', 'alloy', box(42, 46, 36, 7) + move(d * 162, 428, bars))
      bolt('leverPin', move(d * 176, 410, bars + 19), 1.25)
      add('leverPin', 'metal', cyl(10, 28, 16) + move(d * 176, 410, bars))
      group(d > 0 ? 'frontLever' : 'clutch')
      add(
        'lever',
        'alloy',
        tube(
          7,
          [d * 176, 410, bars],
          [d * 213, 451, bars - 5],
          [d * 235, 453, bars - 8],
          [d * 263, 444, bars - 16],
          [d * 323, 408, bars - 32],
          [d * 349, 400, bars - 36],
        ),
      )
      add('leverTip', 'alloy', 'sphere(11,segs=12)' + move(d * 349, 400, bars - 36))
      add('lever', 'titanium', cyl(12, 19, 10) + move(d * 199, 436, bars))
      group('steer')
      if (!adventure) {
        add(
          'line',
          'rubber',
          tube(
            5,
            [d * 174, 431, bars + 4],
            [d * 158, 462, bars + 29],
            [d * 131, 476, bars + 39],
            [d * 104, 493, bars + 41],
            [d * 87, 502, bars + 22],
            [d * 76, 504, 988],
            [d * 34, 486, 923],
          ),
        )
        add(
          'line',
          'frame',
          tube(
            4,
            [d * 174, 416, bars - 5],
            [d * 163, 450, bars + 18],
            [d * 122, 487, bars + 26],
            [d * 84, 511, bars - 15],
            [d * 31, 527, 916],
          ),
        )
        add('line', 'metal', tube(7, [d * 166, 446, bars + 16], [d * 158, 462, bars + 29]))
      }
      const z = bars + (adventure ? 196 : classic ? 155 : 146)
      const baseY = upright ? 482 : 556
      if (!upright) group('body')
      add(
        'stalk',
        'alloy',
        upright
          ? tube(
              9,
              [d * 167, 418, bars],
              [d * 233, 460, bars + 79],
              [d * 284, 517, z - 12],
              [d * 346, 524, z],
            )
          : tube(
              13,
              [d * 176, 571, 931],
              [d * 222, 573, 990],
              [d * 292, 601, z - 13],
              [d * 353, 598, z],
            ),
      )
      const mirror = rot(0, -d * 10, -d * 15) + move(d * 372, baseY, z)
      const outline = [
        [-82, -5],
        [-73, -19],
        [-57, -33],
        [-41, -41],
        [-12, -46],
        [22, -48],
        [49, -43],
        [65, -35],
        [77, -23],
        [83, -6],
        [85, 15],
        [80, 29],
        [68, 42],
        [45, 48],
        [18, 50],
        [-11, 46],
        [-41, 37],
        [-70, 23],
        [-81, 11],
      ]
      const cap = (scale, depth, y) =>
        extr(
          outline.map(([x, h]) => [x * d * scale, h * scale]),
          depth,
        ) +
        rot(90, 0, 0) +
        move(0, y, 0) +
        mirror
      add('housing', 'ceramic', cap(1.07, 26, 7))
      add('housing', 'frame', cap(1.01, 18, 23))
      add(
        'housing',
        'carbon',
        pod([
          [22, 0, 83, 43],
          [42, 0, 71, 36],
          [56, 0, 40, 23],
          [60, 0, 18, 11],
        ]) + mirror,
      )
      add('reflection', 'mirror', cap(0.94, 4, -6))
      if (!classic)
        add('signal', 'amber', tube(4, [d * 12, 59, 0], [d * 47, 54, 1], [d * 70, 42, 6]) + mirror)
      group('steer')
    }
    const reservoir = move(145, 427, bars + 89)
    add(
      'reservoir',
      'alloy',
      tube(7, [159, 427, bars], [136, 436, bars + 42], [145, 427, bars + 67]),
    )
    add('reservoir', 'fluid', cyl(25, 39, 32) + reservoir)
    add('reservoir', 'titanium', cyl(25, 12, 32) + move(0, 0, 17) + reservoir)
    add('reservoir', 'frame', cyl(28, 14, 32) + move(0, 0, 30) + reservoir)
    add('reservoir', 'rubber', box(4, 4, 12) + move(0, 27, 30) + radial(20) + reservoir)
    add('reservoir', 'metal', pipe(20, 18, 1, 24) + move(0, 0, 37) + reservoir)
    add('reservoir', 'alloy', cyl(26, 6, 32) + move(0, 0, -21) + reservoir)
    add(
      'line',
      'rubber',
      tube(
        4,
        [158, 425, bars + 69],
        [164, 414, bars + 57],
        [174, 421, bars + 40],
        [163, 433, bars + 17],
      ),
    )
    if (adventure) group('body')
    const cluster =
      rot(-38, 0, 0) + move(0, adventure ? 598 : 535, adventure ? 1194 : classic ? 1069 : 1032)
    add('bracket', 'frame', tube(11, [0, 520, 941], [0, 544, classic ? 1040 : 1015]))
    if (classic) {
      const t = rot(90, 0, 0) + cluster
      add(
        'cluster',
        'frame',
        turn(
          [
            [26, -57],
            [68, -52],
            [82, -43],
            [89, -35],
          ],
          44,
        ) + t,
      )
      add('cluster', 'alloy', cyl(89, 72, 48) + t)
      add('cluster', 'metal', pipe(89, 82, 10, 48) + move(0, 0, 35) + t)
      add('cluster', 'ceramic', pipe(82, 76, 7, 48) + move(0, 0, 36) + t)
    } else {
      add('cluster', 'alloy', box(244, 59, 139, 17) + cluster)
      add('cluster', 'ceramic', box(233, 8, 126, 3) + move(0, -31, 0) + cluster)
      for (const d of both)
        for (const j of both)
          bolt('cluster', rot(90, 0, 0) + move(d * 109, -36, j * 49) + cluster, 0.67)
      add('cluster', 'carbon', box(229, 62, 9, 4) + move(0, -17, 65) + cluster)
    }
  }

  if (adventure) {
    const atlas = buildAtlas({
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
      both,
      skin,
      panel,
      bolt,
      turn,
      loop,
      n,
      bars,
      r,
    })
    return {
      header: atlas.header,
      body() {
        for (const d of both) {
          const face = (x, y, z) => rot(0, d * 90, 0) + move(d * x, y, z)
          rearset(d, face)
          rearHardware(d, face)
        }
        atlas.body()
      },
      cockpit() {
        cockpit()
        atlas.controls()
      },
    }
  }
  return { body, cockpit, header }
}
