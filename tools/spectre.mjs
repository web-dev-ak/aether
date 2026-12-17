// Spectre V4 bodywork. Original AETHER geometry in millimetres: X axle,
// +Y forward, +Z up. Shared pivots and the hand/foot contact geometry stay put.
export function buildSpectre({
  add,
  box: roundedBox,
  move,
  rot,
  pipe,
  cyl,
  pts,
  pod,
  skin,
  panel,
  bolt,
  loop,
  both,
}) {
  const box = (x, y, z, b = 0) => roundedBox(x, y, z, b, b <= 6 ? 1 : 2)
  const tube = (r, ...path) => 'tube(' + pts(path) + ',r=' + r + ',segs=' + (r > 14 ? 12 : 8) + ')'
  const front = (x, y, z) => rot(-90, 0, 0) + move(x, y, z)
  const loft = (rows, segments) =>
    'loft([' +
    rows.map(([y, section]) => '(' + y + ',' + pts(section) + ')').join(',') +
    '],segs=' +
    segments +
    ')' +
    rot(-90, 0, 0)

  function header(x) {
    const d = Math.sign(x)
    const outer = Math.abs(x) > 60
    // Two front primaries dive ahead of the sump; the rear pair exit down
    // the sides of the crankcase. Both join the under-engine collector.
    const path = outer
      ? [
          [d * 87, 258, 608],
          [d * 89, 319, 582],
          [d * 102, 367, 511],
          [d * 113, 372, 364],
          [d * 113, 299, 238],
          [d * 100, 182, 195],
          [d * 29 + 39, -98, 188],
        ]
      : [
          [d * 85, 68, 610],
          [d * 132, 112, 536],
          [d * 174, 152, 472],
          [d * 179, 191, 355],
          [d * 173, 190, 266],
          [d * 103, 118, 195],
          [d * 31 + 40, -102, 183],
        ]
    const curve = (a) => [
      a[0],
      ...a
        .slice(1)
        .flatMap((b, i) => [0.23, 0.77].map((t) => b.map((v, j) => a[i][j] * (1 - t) + v * t))),
      a.at(-1),
    ]
    const runs = curve(curve(path))
    add('v4Primary', 'titanium', tube(19.9, ...runs))
    add('v4FlangeTint', 'bronze', tube(20.7, ...runs.slice(0, 8)))
    for (const i of [7, 24]) {
      const a = runs[i],
        b = runs[i + 1]
      add(
        'v4Weld',
        'metal',
        tube(
          21.9,
          a,
          a.map((v, j) => v * 0.65 + b[j] * 0.35),
        ),
      )
    }
  }

  function exhaust() {
    add(
      'v4Collector',
      'titanium',
      tube(
        42,
        [44, -84, 190],
        [62, -162, 183],
        [109, -228, 190],
        [162, -291, 213],
        [226, -352, 254],
      ),
    )
    add(
      'v4Expansion',
      'bronze',
      pod([
        [-273, 211, 34, 28, 148],
        [-219, 195, 78, 31, 85],
        [-146, 185, 93, 39, 39],
        [-88, 190, 70, 31, 39],
      ]),
    )
    const can = [
      [-652, 345, 37, 44, 224],
      [-610, 342, 47, 52, 226],
      [-512, 317, 51, 56, 232],
      [-420, 283, 43, 47, 231],
      [-352, 254, 24, 24, 226],
    ]
    add('silencer', 'titanium', pod(can))
    // Sample the outboard contour of the same can. A radial air gap stops
    // the carbon guard from breaking through the titanium in a close-up.
    const guard = can.slice(1, 4).map(([y, z, w, h, x], row) => {
      const spread = row === 1 ? 0.73 : 0.51
      const arc = (lift) =>
        loop(13, (_, i) => {
          const a = (i / 6 - 1) * spread
          return [x + (w + lift) * Math.cos(a), -z - (h + lift) * Math.sin(a)]
        })
      return [y, arc(3.6).concat(arc(1.4).reverse())]
    })
    add('heatshield', 'carbon', loft(guard, 26), 59)
    const tip = rot(98, 0, 0) + move(224, -651, 345)
    add('endcap', 'alloy', pipe(44, 32, 11, 30) + tip)
    add('endcap', 'titanium', pipe(33, 27, 24, 28) + move(0, 0, -8) + tip)
    add('outlet', 'tread', cyl(27, 1, 24) + move(0, 0, -17) + tip)
    add('silencerStay', 'alloy', tube(10, [233, -543, 367], [180, -507, 525], [124, -451, 619]))
    for (const [y, z, w, , x] of can.slice(1, 4)) {
      add('heatshieldStandoff', 'metal', cyl(6.5, 8, 10) + rot(0, 90, 0) + move(x + w + 2, y, z))
      bolt('heatshieldFastener', rot(0, 90, 0) + move(x + w + 6.3, y, z), 0.77)
    }
  }

  function fairing() {
    add('radiator', 'alloy', box(383, 52, 239, 14) + rot(-17, 0, 0) + move(0, 339, 562))
    add('grille', 'tread', box(347, 10, 220, 7) + rot(-17, 0, 0) + move(0, 368, 553))
    add(
      'grille',
      'metal',
      box(344, 7, 2.4) +
        move(0, 0, -103) +
        ' | array(24,(0,0,9))' +
        rot(-17, 0, 0) +
        move(0, 376, 552),
    )
    add(
      'belly',
      'carbon',
      skin(
        [
          [-260, 180, 103, 16, 16],
          [-190, 177, 151, 27, 30],
          [7, 193, 195, 49, 58],
          [224, 228, 194, 66, 65],
          [356, 331, 124, 60, 42],
        ],
        0.66,
        32,
      ),
    )
    add(
      'nose',
      'paint',
      skin(
        [
          [452, 862, 111, 23, 29],
          [539, 889, 175, 35, 52],
          [637, 909, 208, 45, 67],
          [737, 917, 207, 42, 73],
          [828, 905, 174, 34, 47],
          [899, 881, 107, 21, 27],
          [941, 862, 64, 12, 14],
          [953, 860, 37, 7, 5],
        ],
        0.57,
        40,
      ),
    )

    // Open ram-air throat with a dark set-back grille. The two projector
    // units live in separate optical housings on either side of the mouth.
    add(
      'ramIntakeLip',
      'carbon',
      box(142, 61, 60, 11) +
        ' | cut(' +
        box(110, 82, 34, 7) +
        ')' +
        rot(-8, 0, 0) +
        move(0, 908, 826),
    )
    add('ramIntake', 'tread', box(106, 11, 34, 7) + move(0, 874, 822))
    for (const z of [814, 822, 830])
      add('ramIntakeVane', 'frame', box(101, 8, 1.7) + move(0, 883, z))

    for (const d of both) {
      // Sculpted radiator exit and dark carrier behind the floating lower rib.
      add(
        'sidePanel',
        'paint',
        panel(d, [
          [-98, 119, 142, 703, 740],
          [-20, 125, 154, 662, 744],
          [73, 146, 205, 602, 781],
          [158, 174, 241, 570, 813],
          [260, 176, 248, 584, 854],
          [379, 161, 254, 627, 883],
          [505, 152, 242, 683, 906],
          [605, 140, 226, 765, 912],
          [695, 126, 205, 819, 908],
        ]),
      )
      add(
        'cheek',
        'paint',
        panel(d, [
          [450, 143, 209, 690, 859],
          [526, 126, 238, 724, 915],
          [629, 116, 241, 767, 943],
          [734, 105, 221, 797, 942],
          [831, 82, 180, 814, 915],
          [909, 49, 120, 838, 883],
        ]),
      )
      add(
        'recess',
        'carbon',
        panel(d, [
          [49, 161, 192, 533, 615],
          [111, 165, 218, 460, 644],
          [201, 171, 243, 379, 671],
          [296, 168, 247, 369, 695],
          [386, 142, 231, 416, 702],
          [468, 133, 213, 577, 743],
        ]),
      )
      add(
        'bellyWing',
        'paint',
        panel(d, [
          [-220, 118, 141, 165, 196],
          [-139, 154, 188, 151, 218],
          [-3, 176, 209, 146, 266],
          [127, 188, 229, 160, 343],
          [235, 190, 248, 204, 412],
          [318, 177, 236, 264, 475],
          [389, 161, 208, 347, 518],
        ]),
      )
      add(
        'seam',
        'carbon',
        tube(
          3.1,
          [d * 167, -45, 693],
          [d * 195, 35, 642],
          [d * 224, 126, 599],
          [d * 238, 224, 603],
          [d * 245, 328, 628],
          [d * 244, 424, 676],
        ),
      )
      add(
        'accentSlash',
        'accent',
        panel(d, [
          [222, 232, 241, 704, 710],
          [272, 241, 248, 730, 749],
          [348, 246, 253, 765, 794],
          [434, 240, 249, 814, 839],
          [490, 230, 239, 844, 850],
        ]),
      )
      add(
        'exitLip',
        'ceramic',
        tube(
          4.5,
          [d * 211, 135, 497],
          [d * 238, 208, 420],
          [d * 245, 281, 421],
          [d * 240, 350, 463],
          [d * 227, 419, 538],
        ),
      )
      for (let i = 0; i < 3; i++) {
        const z = 480 + i * 29
        add(
          'exitVane',
          'frame',
          panel(d, [
            [174 + i * 11, 217, 226, z, z + 9],
            [230 + i * 12, 229, 245, z + 13, z + 25],
            [302 + i * 11, 226, 244, z + 36, z + 43],
          ]),
        )
      }
      // Two canted aero elements join the outer skin through a single base.
      add(
        'wingBase',
        'ceramic',
        panel(d, [
          [433, 204, 231, 630, 712],
          [493, 193, 245, 646, 743],
          [573, 183, 234, 685, 760],
        ]),
      )
      for (const lift of [0, 28])
        add(
          'winglet',
          'carbon',
          panel(d, [
            [451, 219, 242, 658 + lift, 678 + lift],
            [482, 221, 285, 662 + lift, 681 + lift],
            [528, 211, 298, 675 + lift, 692 + lift],
            [568, 196, 262, 695 + lift, 705 + lift],
          ]),
        )
      for (const [x, y, z] of [
        [231, 172, 645],
        [246, 366, 694],
        [232, 530, 765],
        [235, 276, 344],
      ])
        bolt('quarterTurn', rot(0, 90 * d, 0) + move(d * x, y, z), 0.87)

      const lip = [
        [d * 49, 943, 861],
        [d * 94, 930, 869],
        [d * 133, 910, 877],
        [d * 175, 872, 890],
        [d * 203, 826, 908],
      ]
      add('lightBucket', 'ceramic', tube(15, ...lip.map(([x, y, z]) => [x, y - 6, z])))
      add('lightRecess', 'glass', tube(10.3, ...lip.map(([x, y, z]) => [x, y + 1, z])))
      add('drLight', 'led', tube(3.2, ...lip.map(([x, y, z]) => [x, y + 10, z + 1.5])))
      // The stepped reflector, clear optic and small point emitter remain
      // individually readable. Their bodies end within the cheek.
      const lens = front(d * 110, 917, 848)
      add('projectorBucket', 'alloy', cyl(23, 22, 24) + move(0, 0, -6) + lens)
      add('projectorRing', 'metal', pipe(19, 13, 7, 24) + move(0, 0, 8) + lens)
      add('projectorGlass', 'glass', cyl(13, 5, 24) + move(0, 0, 11) + lens)
      add('projectorOptic', 'led', cyl(8, 2, 18) + move(0, 0, 14) + lens)
    }

    // A thin, compound curved transparent screen, not an opaque filled pod.
    const rows = [
      [565, 1095, 111, 33],
      [588, 1075, 132, 42],
      [618, 1034, 148, 46],
      [653, 1000, 155, 43],
      [707, 965, 153, 38],
      [753, 929, 139, 27],
      [786, 908, 109, 20],
    ]
    const arc = (width, z, rise) =>
      loop(23, (_, i) => {
        const u = i / 11 - 1
        return [u * width, -z - rise * (1 - u * u) ** 1.12]
      })
    const glass = rows.map(([y, z, width, rise]) => {
      const a = arc(width, z, rise)
      return [y, a.concat([...a].reverse().map(([x, h]) => [x, h + 3.2]))]
    })
    add('windscreen', 'shield', loft(glass, 46), 72)
    const [y, z, width, rise] = rows[0]
    add('screenBead', 'ceramic', tube(2.4, ...arc(width, z, rise).map(([x, h]) => [x, y, -h])))
    for (const d of both) {
      add('screenEdge', 'ceramic', tube(3.5, ...rows.map(([y, z, w]) => [d * w, y, z])))
      add(
        'screenMount',
        'carbon',
        panel(d, [
          [562, 107, 120, 1037, 1098],
          [600, 114, 146, 992, 1062],
          [675, 135, 160, 935, 991],
          [750, 126, 145, 901, 939],
        ]),
      )
      for (const at of [1, 3, 5]) {
        const [y, z, w] = rows[at]
        bolt('screenFastener', rot(-28, d * 16, 0) + move(d * (w - 1), y + 4, z + 3), 0.86)
      }
    }
    for (const d of both) {
      add(
        'seatSeam',
        'tread',
        tube(
          1.9,
          [d * 112, -423, 828],
          [d * 127, -372, 811],
          [d * 129, -306, 805],
          [d * 115, -239, 807],
          [d * 98, -163, 808],
          [d * 83, -115, 827],
        ),
      )
    }
    // Shallow engraved insignia on the machined clutch-cover face; it
    // stays flush rather than floating on a curved painted side panel.
    add('v4Mark', 'titanium', tube(1.55, [252, 13, 399], [252, 22, 380], [252, 31, 401]))
    add('v4Mark', 'titanium', tube(1.45, [252, 45, 400], [252, 36, 388], [252, 52, 388]))
    add('v4Mark', 'titanium', tube(1.45, [252, 49, 397], [252, 49, 380]))
  }

  function tankPads(rows, exponent) {
    const signPow = (v) => Math.sign(v) * Math.abs(v) ** exponent
    const profile = (y) => {
      const i = rows.findIndex(([cross]) => cross >= y)
      if (i < 1) throw Error('Spectre grip outside the tank loft')
      const t = (y - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0])
      return rows[i - 1].map((v, j) => v * (1 - t) + rows[i][j] * t)
    }
    for (const d of both) {
      const point = (y, a, lift) => {
        const [, z, w, top, bottom] = profile(y)
        const height = signPow(Math.sin(a))
        return [d * (w * signPow(Math.cos(a)) + lift), y, z + height * (height > 0 ? top : bottom)]
      }
      const edges = [
        [-89, -0.18, 0.08],
        [-67, -0.29, 0.205],
        [-22, -0.31, 0.25],
        [26, -0.3, 0.25],
        [55, -0.26, 0.21],
        [71, -0.18, 0.105],
      ]
      const shape = edges.map(([y, lo, hi]) => {
        const arc = (lift) =>
          loop(12, (_, i) => {
            const [x, , z] = point(y, lo + ((hi - lo) * i) / 11, lift)
            return [x, -z]
          })
        return [y, arc(2.6).concat(arc(-0.6).reverse())]
      })
      add('kneePad', 'rubber', loft(shape, 24), 68)
      for (const y of [-59, -39, -19, 1, 21, 41, 58])
        add(
          'kneeSipe',
          'tread',
          tube(1.18, point(y, -0.16, 3.2), point(y - 4, -0.055, 3.25), point(y - 6, 0.043, 3.2)),
        )
    }
  }
  return { header, exhaust, fairing, tankPads }
}

// Drawings and exporter must share the same circuit geometry. The taller
// sport clip-ons need another 22 mm of upper hose length at steering lock.
export const spectreCircuit = (make, bars, front) => ({
  ...make(bars, front, false),
  upperLength: 204,
})
