// Atlas 1250 adventure kit. Sculta uses millimetres, X across, +Y forward, +Z up.
import { sockets } from './atlas-lines.mjs'
import { Vector3 } from 'three'

// The contact radius includes the tread. Do not enlarge the axle-to-ground distance.
export function atlasWheels({ add, hub, ctr, w, torus, rot, move, extr, cyl, pipe, n, pts }) {
  const ring = (count) => ' | radial(' + count + ',r=0,axis=x)' + ctr
  hub('tyre', 'rubber', torus(257, 47, 48) + ' | scale(1,1,' + n(w / 47) + ')')
  for (const d of [-1, 1]) {
    // Alternate the centre blocks and stagger the shoulder row half a pitch.
    for (const [u, span, h, angle, phase] of [
      [0.234, 0.49, 15, 12, 0],
      [0.656, 0.39, 14, -17, 5.625],
      [0.907, 0.24, 11, -7, 1.8],
    ]) {
      const a = (span * w) / 2,
        b = u > 0.85 ? 15 : 21
      const block = extr(
        [
          [-a, -b + 4],
          [-a + 4, -b],
          [a, -b + 4],
          [a, b - 4],
          [a - 4, b],
          [-a, b - 2],
        ],
        h,
      )
      const crown = Math.sqrt(1 - u * u)
      const tilt = (Math.atan2(u * 47, w * crown) * 180) / Math.PI
      const radius = 257 + 47 * crown + (u > 0.85 ? 0 : u > 0.4 ? 1.6 : w === 60 ? 0.5 : 0.7)
      add(
        'block',
        'rubber',
        block +
          rot(0, 0, d * angle) +
          rot(0, d * tilt, 0) +
          move(d * u * w, 0, radius) +
          rot(phase + (d > 0 ? 0 : 4.8), 0, 0) +
          ring(32),
        24,
      )
    }
    hub('sidewall', 'rubber', pipe(265, 261, 3, 52), d * (w - 0.5))
    hub('sidewall', 'tread', pipe(253, 251, 3, 52), d * (w - 0.6))
    hub('flange', 'titanium', pipe(57, 42, 9, 32), d * w * 0.56)
    hub('bearing', 'frame', pipe(38, 24, 9, 24), d * (w + 2))
    // Two crossed spoke families per side, each tensioned at the rim.
    for (const sign of [-1, 1]) {
      const a = sign * 0.76,
        phase = (sign > 0 ? 18 : 0) + (d > 0 ? 9 : 0)
      const root = [d * w * 0.56, 49 * Math.sin(a), 49 * Math.cos(a)]
      const lip = [d * w * 0.71, 0, 209]
      const nipple = root.map((v, i) => v * 0.073 + lip[i] * 0.927)
      const lace = (p, r) =>
        'tube(' + pts([p, lip]) + ',r=' + r + ',segs=6)' + rot(phase, 0, 0) + ring(10)
      add('wire', 'metal', lace(root, 2.05))
      add('nipple', 'titanium', lace(nipple, 4.4))
    }
  }
  hub('valve', 'frame', cyl(4, 18, 8) + rot(0, 90, 0) + move(197, 0, 0))
}

export function buildAtlas({
  add,
  box: roundedBox,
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
  bars,
}) {
  // Keep a single chamfer on small stamped parts, saving the bevel budget
  // for the head castings and the rounded edges beside the rider.
  const box = (x, y, z, b = 0) => roundedBox(x, y, z, b, b <= 5 ? 1 : 2)
  const face = (d, x, y, z) => rot(0, 90 * d, 0) + move(x * d, y, z)
  const front = (x, y, z) => rot(-90, 0, 0) + move(x, y, z)
  const back = (x, y, z) => rot(90, 0, 0) + move(x, y, z)
  const roundPath = (path) => {
    let out = path
    for (let k = 0; k < 2; k++) {
      const source = out
      out = [
        source[0],
        ...source
          .slice(1)
          .flatMap((p, i) =>
            [0.24, 0.76].map((t) => p.map((v, j) => source[i][j] * (1 - t) + v * t)),
          ),
        source.at(-1),
      ]
    }
    return out
  }
  function simplify(out) {
    // Keep the radii on bends, remove redundant rings on straight sections.
    return out.filter((p, i) => {
      if (!i || i === out.length - 1) return true
      const a = new Vector3(...out[i - 1]),
        b = new Vector3(...out[i + 1])
      const chord = b.sub(a).normalize()
      const delta = new Vector3(...p).sub(a)
      return delta.addScaledVector(chord, -delta.dot(chord)).length() > 0.12
    })
  }
  // At an angled junction, trace the intersection of the small brace with
  // the rail cylinder. A slight axial ripple breaks up the weld highlight.
  function weld(center, axis, radius, branch, throat, material) {
    const u = axis.clone().cross(branch).normalize()
    const v = branch.clone().cross(u)
    const perp = (p) => p.clone().addScaledVector(axis, -axis.dot(p))
    const slope = perp(branch)
    const seam = loop(24, (a, i) => {
      const p = u
        .clone()
        .multiplyScalar(throat * Math.cos(a))
        .addScaledVector(v, throat * Math.sin(a))
      const q = perp(p),
        b = q.dot(slope),
        c = q.lengthSq() - radius * radius
      const t = (Math.sqrt(Math.max(0, b * b - slope.lengthSq() * c)) - b) / slope.lengthSq()
      return p
        .addScaledVector(branch, t + 0.38 * Math.sin((i * 2 * Math.PI) / 3))
        .add(center)
        .toArray()
    })
    add('weld', material, 'tube(' + pts(seam) + ',r=2.1,segs=6,closed=true)', 60)
  }
  function stay(d) {
    const lower = new Vector3(d * 159, -135, 476),
      peak = new Vector3(d * 103.35, -662, 880)
    const upper = new Vector3(d * 149, -158, 716),
      end = new Vector3(d * 126, -412, 644)
    const a = lower.clone().lerp(peak, 0.265),
      b = upper.clone().lerp(end, 0.35)
    const branch = b.clone().sub(a).normalize()
    // Terminate the horizontal rail on the stay instead of in open air.
    const mid = a.clone().lerp(b, 0.4)
    add('subframe', 'alloy', tube(9, mid.toArray(), end.toArray(), [d * 103, -563, 817]))
    add('subframe', 'frame', tube(11, [d * 159, -88, 635], upper.toArray(), end.toArray()))
    add('seatStay', 'frame', tube(10, a.toArray(), b.toArray()))
    weld(mid, branch, 10, end.clone().sub(mid).normalize(), 9, 'titanium')
    weld(a, peak.clone().sub(lower).normalize(), 16, branch, 10, 'titanium')
    weld(b, end.clone().sub(upper).normalize(), 11, branch.negate(), 10, 'titanium')
  }
  const bent = (diameter, ...path) =>
    'tube(' + pts(simplify(roundPath(path))) + ',r=' + diameter / 2 + ',segs=10)'
  const bankY = (d) => 158 + d * 26
  function header(x) {
    const d = Math.sign(x),
      y = bankY(d)
    const route = roundPath([
      [d * 268, y + 48, 460],
      [d * 267, y + 123, 426],
      [d * 254, 328, 348],
      [d * 212, 343, 260],
      [d * 164, 270, 209],
      [d * 121, 163, 196],
      [d * 86, -124, 209],
      [d * 44, -230, 225],
    ])
    add('header', 'titanium', tube(23, ...route))
    add('heatTint', 'bronze', tube(24, ...route.slice(0, 9)))
    for (const i of [6, 11, 21])
      add(
        'headerSeam',
        'metal',
        tube(
          25,
          route[i],
          route[i].map((v, k) => v + (route[i + 1][k] - v) * 0.18),
        ),
      )
  }
  function motor() {
    // Each head points outward. Small longitudinal offset separates the opposed banks.
    for (const d of both) {
      const y = bankY(d),
        place = (x) => face(d, x, y, 502)
      add('barrel', 'alloy', cyl(99, 156, 24) + place(213))
      add('fin', 'titanium', cyl(107, 4, 24) + ' | array(8,(0,0,11))' + place(190))
      add('headSeal', 'rubber', box(17, 222, 175, 8) + move(d * 282, y, 503))
      add('cylinderHead', 'metal', box(84, 216, 173, 29) + move(d * 311, y, 503))
      add('valveCover', 'frame', box(44, 203, 156, 20) + move(d * 345, y, 503))
      add('coverInset', 'alloy', box(9, 171, 92, 4) + move(d * 366, y, 503))
      for (const z of [477, 493, 509, 525])
        add('rib', 'titanium', box(6, 139, 5) + move(d * 372, y, z))
      for (const i of both)
        for (const j of both) bolt('headBolt', face(d, 364, y + i * 75, 503 + j * 55), 1.35)
      add(
        'runner',
        'rubber',
        bent(
          59,
          [d * 240, y - 51, 532],
          [d * 231, y - 135, 562],
          [d * 195, y - 155, 664],
          [d * 116, 34, 705],
        ),
      )
      add('throttleBody', 'frame', cyl(34, 44, 18) + rot(28, 0, 0) + move(d * 222, y - 146, 600))
      // Continuous outer rail and a lower return protect the head without covering the fins.
      add(
        'engineGuard',
        'metal',
        bent(
          29,
          [d * 153, -111, 471],
          [d * 285, -45, 427],
          [d * 390, y - 114, 413],
          [d * 397, y + 117, 425],
          [d * 374, y + 161, 475],
          [d * 320, 350, 625],
          [d * 268, 352, 731],
          [d * 189, 280, 811],
        ),
      )
      add(
        'upperGuard',
        'metal',
        bent(
          25,
          [d * 376, y + 153, 474],
          [d * 390, y + 133, 601],
          [d * 340, y + 90, 636],
          [d * 238, 62, 628],
          [d * 173, 3, 612],
        ),
      )
      add(
        'guardFoot',
        'alloy',
        tube(16, [d * 390, y, 418], [d * 353, y, 368], [d * 198, y - 11, 318]),
      )
      add('guardSlider', 'ceramic', tube(19, [d * 396, y + 10, 420], [d * 394, y + 65, 422]))
      add('knuckle', 'frame', cyl(22, 22, 16) + face(d, 188, -109, 459))
      bolt('knuckle', face(d, 201, -109, 459), 1.65)
      add('radiator', 'ceramic', box(154, 82, 227, 15) + rot(-14, 0, 0) + move(d * 141, 367, 650))
      add(
        'radiatorFins',
        'frame',
        box(134, 10, 5) +
          move(0, 0, -81) +
          ' | array(13,(0,0,14))' +
          rot(-14, 0, 0) +
          move(d * 141, 410, 642),
      )
    }
    // Folded sump plate with through slots and fasteners.
    add(
      'sump',
      'frame',
      skin(
        [
          [-205, 219, 114, 34, 28],
          [-61, 211, 174, 54, 35],
          [218, 215, 180, 57, 41],
          [362, 267, 147, 51, 31],
          [394, 343, 121, 22, 21],
        ],
        0.4,
        16,
      ),
    )
    add(
      'bashPlate',
      'titanium',
      skin(
        [
          [-216, 187, 123, 9, 7],
          [-52, 171, 173, 12, 6],
          [223, 175, 186, 13, 7],
          [357, 231, 155, 16, 11],
          [403, 330, 127, 16, 14],
        ],
        0.36,
        16,
      ),
    )
    for (const d of both) {
      let plate = side(
        [
          [-138, 174],
          [207, 174],
          [313, 218],
          [295, 257],
          [214, 242],
          [-93, 232],
        ],
        8,
        d * 180,
      )
      for (const y of [-42, 25, 92, 159])
        plate += ' | cut(' + box(34, 37, 12) + rot(19, 0, 0) + move(d * 180, y, 208) + ')'
      add('bashWing', 'metal', plate)
      for (const y of [-87, 246]) bolt('bashBolt', face(d, 185, y, 218), 1.27)
    }
    // Single high can on the right leaves the left-side drive exposed.
    add(
      'collector',
      'bronze',
      bent(
        64,
        [-60, -198, 221],
        [85, -237, 225],
        [173, -273, 268],
        [175, -356, 376],
        [170, -476, 478],
        [170, -524, 500],
      ),
    )
    const t = rot(67, 0, 0) + move(170, -462, 463),
      at = (z) => move(0, 0, z) + t
    add(
      'silencer',
      'titanium',
      turn(
        [
          [32, 0],
          [36, 21],
          [55, 55],
          [60, 76],
          [60, 395],
          [54, 413],
          [46, 421],
        ],
        32,
      ) + t,
    )
    for (const z of [22, 83, 343, 399])
      add(
        'band',
        z === 343 ? 'alloy' : 'metal',
        pipe(z === 22 ? 40 : 62, z === 22 ? 32 : 54, z === 343 ? 24 : 6, 28) + at(z),
      )
    add('end', 'carbon', pipe(53, 35, 31, 28) + at(415))
    add('end', 'metal', pipe(36, 30, 11, 24) + at(430))
    add('outlet', 'tread', cyl(31, 3, 24) + at(424))
    add('exhaustSupport', 'frame', tube(10, [171, -756, 592], [174, -724, 704], [119, -634, 799]))
    for (const z of [127, 238]) add('heatShield', 'frame', pipe(62, 59, 56, 32) + at(z))
    add('heatShield', 'metal', box(9, 48, 204, 4) + move(62, 0, 182) + t)
    for (const z of [103, 262]) bolt('shieldBolt', axle + move(67, 0, z) + t, 1.25)
  }
  function frontEnd() {
    // Broad shoulders and a narrow waist at the rider's knees.
    add(
      'tank',
      'paint',
      skin(
        [
          [-154, 870, 71, 30, 44],
          [-104, 888, 105, 60, 68],
          [-52, 899, 133, 89, 94],
          [42, 933, 164, 107, 132],
          [120, 951, 204, 119, 144],
          [180, 949, 219, 125, 157],
          [246, 944, 224, 117, 163],
          [332, 918, 191, 99, 120],
          [403, 894, 118, 56, 61],
          [441, 898, 70, 21, 31],
        ],
        0.7,
        40,
      ),
      68,
    )
    add(
      'tankSpine',
      'carbon',
      pod([
        [-94, 941, 32, 8],
        [15, 1021, 60, 11],
        [108, 1061, 71, 16],
        [175, 1069, 78, 14],
        [226, 1060, 81, 15],
        [311, 1019, 62, 14],
        [376, 960, 29, 10],
      ]),
    )
    const fuel = move(0, 154, 1084)
    add('filler', 'rubber', cyl(67, 14, 36) + fuel)
    add('filler', 'metal', pipe(64, 47, 9, 40) + move(0, 0, 7) + fuel)
    add('filler', 'frame', cyl(47, 10, 36) + move(0, 0, 6) + fuel)
    add('filler', 'titanium', box(58, 72, 10, 4) + move(0, 5, 14) + fuel)
    add('key', 'alloy', box(30, 6, 2) + move(0, 3, 19) + fuel)
    for (const [x, y] of loop(6, (a) => [Math.sin(a) * 55, Math.cos(a) * 55]))
      bolt('capScrew', move(x, y, 12) + fuel, 0.75)
    for (const d of both) {
      add(
        'cheek',
        'ceramic',
        panel(d, [
          [8, 123, 159, 736, 861],
          [110, 131, 200, 680, 958],
          [272, 161, 234, 645, 964],
          [413, 160, 223, 703, 935],
          [502, 140, 205, 797, 929],
          [573, 107, 165, 845, 922],
        ]),
      )
      add(
        'sideCowl',
        'paint',
        panel(d, [
          [16, 134, 160, 872, 940],
          [95, 152, 210, 819, 989],
          [220, 175, 243, 759, 1013],
          [315, 193, 255, 774, 1012],
          [411, 168, 238, 811, 976],
          [532, 132, 209, 863, 944],
          [635, 110, 153, 892, 934],
        ]),
      )
      add(
        'stripe',
        'accent',
        panel(d, [
          [125, 195, 227, 919, 936],
          [224, 221, 249, 876, 929],
          [313, 230, 261, 895, 966],
          [404, 215, 243, 901, 948],
          [493, 181, 222, 900, 921],
        ]),
      )
      add('badge', 'alloy', cyl(32, 8, 32) + face(d, 257, 293, 914))
      add('badge', 'metal', pipe(32, 29, 4, 32) + face(d, 261, 293, 914))
      add(
        'crest',
        'accent',
        side(
          [
            [274, 903],
            [290, 928],
            [296, 928],
            [312, 903],
            [304, 903],
            [293, 920],
            [282, 903],
          ],
          4,
          264 * d,
        ),
      )
      add(
        'scoop',
        'alloy',
        side(
          [
            [194, 769],
            [199, 834],
            [278, 865],
            [351, 853],
            [338, 789],
            [284, 766],
          ],
          19,
          242 * d,
        ),
      )
      for (const y of [223, 253, 283, 313])
        add('louvre', 'frame', tube(5, [d * 254, y, 785], [d * 254, y + 16, 839]))
      add(
        'lowerTrim',
        'metal',
        bent(
          19,
          [d * 188, 52, 784],
          [d * 249, 170, 734],
          [d * 257, 306, 731],
          [d * 234, 485, 790],
          [d * 185, 567, 861],
          [d * 150, 579, 900],
        ),
      )
      add(
        'tankGuard',
        'metal',
        bent(
          22,
          [d * 290, 351, 698],
          [d * 278, 392, 772],
          [d * 261, 405, 877],
          [d * 209, 383, 945],
        ),
      )
      add('trimCollar', 'frame', tube(13, [d * 275, 393, 793], [d * 268, 400, 832]))
      add(
        'decal',
        'switchRed',
        side(
          [
            [305, 872],
            [338, 889],
            [376, 890],
            [344, 873],
          ],
          5,
          d * 250,
        ),
      )
      add(
        'intake',
        'alloy',
        side(
          [
            [34, 721],
            [108, 744],
            [131, 711],
            [71, 671],
          ],
          12,
          d * 194,
        ),
      )
      for (const y of [55, 70, 85])
        add('inletFin', 'frame', tube(4, [d * 202, y, 714], [d * 203, y + 17, 688]))
      add(
        'support',
        'frame',
        tube(16, [d * 107, 421, 819], [d * 142, 621, 913], [d * 128, 701, 936]),
      )
      add('indicatorStem', 'alloy', tube(10, [d * 149, 598, 926], [d * 225, 629, 931]))
      add('indicator', 'amber', box(55, 26, 21, 7) + rot(0, 0, -d * 16) + move(d * 230, 632, 933))
    }
    add(
      'mask',
      'carbon',
      skin(
        [
          [489, 924, 98, 45, 61],
          [609, 922, 161, 93, 93],
          [718, 937, 180, 93, 99],
          [788, 946, 171, 72, 87],
          [808, 952, 141, 48, 62],
        ],
        0.45,
        24,
      ),
    )
    add(
      'beak',
      'paint',
      skin(
        [
          [491, 819, 117, 44, 23],
          [603, 835, 190, 44, 39],
          [714, 836, 188, 42, 29],
          [842, 820, 155, 37, 23],
          [939, 797, 126, 24, 20],
          [986, 786, 99, 11, 8],
        ],
        0.52,
        24,
      ),
    )
    add(
      'beakSkirt',
      'ceramic',
      skin(
        [
          [624, 795, 132, 19, 29],
          [840, 787, 163, 22, 29],
          [950, 773, 128, 14, 9],
          [994, 781, 102, 8, 11],
        ],
        0.61,
        20,
      ),
    )
    const optic = [
      [-155, 54],
      [-134, 71],
      [134, 71],
      [155, 54],
      [155, -15],
      [114, -68],
      [-114, -68],
      [-155, -15],
    ]
    const surround = (s, y, depth) =>
      extr(
        optic.map(([x, z]) => [s * x, s * z]),
        depth,
      ) +
      rot(90, 0, 0) +
      move(0, y, 945)
    add('headlight', 'alloy', surround(1.08, 789, 63))
    add('reflector', 'titanium', surround(1, 822, 9))
    add('headlight', 'glass', surround(0.94, 829, 10))
    add(
      'brow',
      'carbon',
      skin(
        [
          [634, 1019, 134, 12, 9],
          [739, 1023, 165, 14, 10],
          [795, 1021, 171, 12, 8],
          [847, 1018, 158, 5, 5],
        ],
        0.6,
        20,
      ),
    )
    add(
      'beakVent',
      'carbon',
      skin(
        [
          [827, 850, 99, 14],
          [880, 838, 99, 15],
          [925, 823, 71, 10],
          [971, 803, 35, 4],
        ],
        0.6,
        20,
      ),
    )
    add(
      'beakInset',
      'alloy',
      skin(
        [
          [829, 857, 62, 9],
          [867, 850, 69, 10],
          [912, 835, 49, 7],
        ],
        0.6,
        16,
      ),
    )
    add('splitter', 'alloy', tube(8, [0, 841, 907], [0, 842, 981]))
    for (const d of both) {
      const lens = front(62 * d, 836, 946)
      add('projector', 'frame', pipe(39, 32, 11, 32) + lens)
      add('projector', 'metal', pipe(34, 29, 13, 32) + lens)
      add('projector', 'glass', cyl(29, 9, 28) + lens)
      add('beam', 'led', box(38, 16, 11, 4) + lens)
      add(
        'daylight',
        'led',
        tube(
          5,
          [d * 16, 838, 990],
          [d * 119, 838, 990],
          [d * 133, 838, 978],
          [d * 133, 838, 938],
          [d * 100, 838, 900],
          [d * 49, 838, 900],
        ),
      )
      for (const z of [946, 962, 978])
        add('blade', 'titanium', box(18, 10, 4) + move(d * 116, 837, z))
      add(
        'cheek',
        'paint',
        panel(d, [
          [565, 140, 172, 879, 931],
          [648, 142, 186, 866, 979],
          [717, 168, 193, 887, 1006],
          [798, 146, 174, 918, 1001],
          [828, 150, 161, 971, 993],
        ]),
      )
      add('trim', 'frame', tube(9, [d * 183, 636, 897], [d * 185, 694, 904], [d * 165, 794, 938]))
      for (const z of [920, 972]) bolt('cheekBolt', face(d, 190, 714, z), 1.28)
      add(
        'auxSupport',
        'alloy',
        tube(10, [d * 278, 352, 693], [d * 286, 403, 720], [d * 291, 451, 722]),
      )
      add('auxLight', 'frame', cyl(41, 69, 20) + front(d * 291, 447, 722))
      add('auxLight', 'metal', pipe(40, 32, 11, 24) + front(d * 291, 481, 722))
      add('auxLight', 'glass', cyl(32, 10, 24) + front(d * 291, 478, 722))
      add('auxLight', 'led', pipe(21, 18, 9, 20) + front(d * 291, 482, 722))
    }
    // A curved 3 mm lens. Loft horizontal sections so the edge follows the glazing exactly.
    const rows = [
      [1017, 763, 138, 71],
      [1077, 734, 182, 96],
      [1162, 702, 211, 102],
      [1254, 644, 194, 90],
      [1348, 587, 163, 63],
      [1381, 568, 143, 45],
      [1393, 560, 118, 36],
    ]
    const outline = ([, y, w, bow]) =>
      Array.from({ length: 25 }, (_, i) => {
        const u = i / 12 - 1
        return [u * w, y - bow * u * u]
      })
    const sections = rows.map((row) => {
      const arc = outline(row)
      return (
        '(' + row[0] + ',' + pts(arc.concat([...arc].reverse().map(([x, y]) => [x, y - 3]))) + ')'
      )
    })
    add('windscreen', 'shield', 'loft([' + sections.join(',') + '],segs=50)', 74)
    add('screenLip', 'frame', tube(2.6, ...outline(rows.at(-1)).map((p) => [...p, 1393])))
    for (const d of both) {
      add('edge', 'frame', tube(3, ...rows.map(([z, y, w, bow]) => [d * w, y - bow, z])))
      add(
        'screenBrace',
        'frame',
        bent(
          17,
          [d * 96, 676, 981],
          [d * 151, 641, 1043],
          [d * 160, 637, 1157],
          [d * 154, 577, 1240],
        ),
      )
      for (const [z, y, w, bow] of rows.slice(1, 4)) {
        const x = w * 0.76,
          h = y - bow * 0.76 ** 2
        add('grommet', 'rubber', cyl(14, 22, 12) + front(d * x, h, z))
        bolt('screenBolt', front(d * x, h + 12, z), 1.55)
        bolt('screenBolt', back(d * x, h - 12, z), 1.2)
      }
    }
  }
  function luggage(d) {
    // A clipped lower edge clears the can on the right and a keyed return
    // engages the fixed tubular frames on both sides.
    const path = [
      [-99, -183],
      [-73, -210],
      [72, -210],
      [99, -183],
      [99, 183],
      [72, 210],
      [-73, 210],
      [-99, 183],
    ]
    const at = (x, y, z) => move(d * (369 + x), -732 + y, z)
    const shell = (z0, z1, k = 1) =>
      extr(
        path.map((p) => p.map((v) => k * v)),
        z1 - z0,
      ) + at(0, 0, (z0 + z1) * 0.5)
    group(d === 1 ? 'rightCase' : 'leftCase')
    add('shell', 'aluminium', shell(585, 867))
    add('base', 'frame', shell(576, 601, 1.018))
    add('seal', 'rubber', shell(850, 865, 1.028))
    add('lid', 'titanium', shell(867, 924, 1.035))
    add('lip', 'metal', shell(869, 880, 1.044))
    add('lidInset', 'frame', box(165, 349, 4, 1) + at(0, 0, 925))
    add('lidInset', 'aluminium', box(156, 340, 5, 2) + at(0, 0, 926))
    // Black moulded protectors wrap around the chamfer at each corner.
    for (const x of both)
      for (const j of both) {
        const corner = [
          [62, 185],
          [78, 170],
          [110, 165],
          [110, 193],
          [81, 222],
          [51, 222],
          [51, 196],
        ]
        const guard = (dz, h) =>
          extr(
            corner.map(([a, b]) => [a * x * d, b * j]),
            h,
          ) + at(0, 0, dz)
        add('corner', 'ceramic', guard(899, 72))
        add('corner', 'carbon', guard(605, 67))
        for (const z of [601, 890])
          bolt('rivet', rot(0, 90 * d * x, 0) + at(110 * x, 180 * j, z), 0.88)
        add('cornerBrace', 'titanium', box(9, 14, 231, 3) + at(98 * x, 178 * j, 744))
      }
    for (const j of both) {
      add('rib', 'titanium', box(10, 21, 204, 4) + at(99, 126 * j, 727))
      add(
        'loop',
        'frame',
        tube(6, [-54, 0, 1], [-47, 0, 17], [47, 0, 17], [54, 0, 1]) + at(0, j * 128, 928),
      )
      for (const x of both) add('hinge', 'alloy', box(23, 27, 8, 3) + at(55 * x, 128 * j, 932))
      const clip = at(0, 211 * j, 851)
      add('clasp', 'alloy', box(63, 14, 101, 6) + clip)
      add('clasp', 'metal', box(46, 18, 72, 7) + move(0, j * 6, 0) + clip)
      add('clasp', 'frame', box(34, 9, 39, 3) + move(0, j * 14, -7) + clip)
      add('claspPin', 'titanium', cyl(6, 57, 12) + axle + move(0, j * 17, 22) + clip)
      add('lock', 'metal', cyl(9, 7, 12) + rot(90, 0, 0) + move(0, j * 19, -10) + clip)
      add('lock', 'tread', box(3, 5, 11) + move(0, j * 23, -10) + clip)
      for (const z of [621, 808]) bolt('rivet', rot(-90 * j, 0, 0) + at(60, j * 210, z))
    }
    add('reflectorBase', 'ceramic', box(132, 9, 40, 4) + at(0, -211, 681))
    add('reflector', 'lensRed', box(121, 8, 28, 3) + at(0, -217, 681))
    add('badge', 'frame', box(6, 131, 48, 2) + at(101, 0, 801))
    add(
      'badge',
      'metal',
      side(
        [
          [-775, 791],
          [-749, 818],
          [-735, 818],
          [-705, 790],
          [-722, 790],
          [-743, 809],
          [-761, 791],
        ],
        4,
        475 * d,
      ),
    )
    add(
      'badge',
      'metal',
      side(
        [
          [-735, 802],
          [-721, 817],
          [-712, 817],
          [-687, 791],
          [-700, 791],
          [-717, 807],
          [-728, 796],
        ],
        4,
        475 * d,
      ),
    )
    for (const y of [-160, 160]) add('hook', 'alloy', box(46, 47, 71, 6) + at(-106, y, 796))
    group('body')
  }
  function tail() {
    add(
      'undertray',
      'carbon',
      skin(
        [
          [-965, 824, 68, 28, 26],
          [-891, 828, 112, 54, 47],
          [-640, 819, 129, 61, 67],
          [-436, 775, 145, 63, 63],
          [-162, 765, 115, 41, 62],
          [-41, 783, 109, 22, 44],
        ],
        0.65,
        20,
      ),
    )
    add(
      'riderSeat',
      'saddle',
      skin(
        [
          [-552, 870, 125, 33],
          [-487, 859, 148, 42],
          [-428, 839, 153, 40],
          [-361, 819, 151, 29, 55],
          [-287, 818, 137, 27, 48],
          [-189, 843, 111, 30, 57],
          [-115, 869, 96, 34],
          [-75, 897, 85, 28],
        ],
        0.65,
        32,
      ),
    )
    add(
      'pillion',
      'saddle',
      skin(
        [
          [-819, 899, 96, 29, 16],
          [-775, 899, 129, 38],
          [-623, 890, 145, 42, 52],
          [-537, 881, 145, 41],
          [-484, 877, 136, 20],
        ],
        0.55,
        24,
      ),
    )
    add(
      'rackPlate',
      'frame',
      extr(
        [
          [-157, -1101],
          [157, -1101],
          [169, -941],
          [136, -830],
          [-136, -830],
          [-169, -941],
        ],
        18,
      ) + move(0, 0, 909),
    )
    for (const d of both) {
      add(
        'rail',
        'titanium',
        tube(
          12,
          [d * 152, -499, 844],
          [d * 164, -568, 923],
          [d * 180, -708, 944],
          [d * 181, -868, 923],
          [d * 154, -1090, 906],
        ),
      )
      add(
        'railSupport',
        'frame',
        tube(
          13,
          [d * 135, -490, 775],
          [d * 152, -500, 850],
          [d * 177, -863, 849],
          [d * 159, -1064, 910],
        ),
      )
      add(
        'accent',
        'paint',
        panel(d, [
          [-895, 89, 137, 815, 881],
          [-707, 105, 148, 774, 876],
          [-521, 121, 158, 759, 850],
          [-427, 115, 158, 708, 801],
          [-286, 118, 143, 722, 783],
        ]),
      )
      add('grab', 'rubber', tube(13, [d * 169, -614, 931], [d * 178, -694, 944]))
      add('rackRib', 'metal', box(15, 178, 7, 3) + move(d * 108, -967, 921))
      for (const y of [-1062, -876]) bolt('rackBolt', move(d * 111, y, 920), 1.45)
      // These carrier tubes stay on the chassis when cases are removed.
      add(
        'carrier',
        'metal',
        tube(
          11,
          [d * 250, -702, 830],
          [d * 250, -553, 830],
          [d * 250, -532, 821],
          [d * 250, -523, 800],
          [d * 250, -523, 633],
          [d * 250, -532, 612],
          [d * 250, -553, 603],
          [d * 250, -892, 603],
          [d * 250, -913, 612],
          [d * 250, -922, 633],
          [d * 250, -922, 800],
          [d * 250, -913, 821],
          [d * 250, -892, 830],
          [d * 250, -702, 830],
        ),
      )
      add(
        'carrier',
        'metal',
        tube(12, [d * 250, -531, 629], [d * 197, -351, 541], [d * 141, -316, 611]),
      )
      for (const y of [-573, -888]) {
        add(
          'mount',
          'frame',
          tube(13, [d * 128, y + 49, 818], [d * 179, y + 36, 848], [d * 251, y, 828]),
        )
        bolt('mount', face(d, 261, y, 828), 1.6)
      }
      add(
        'fenderBrace',
        'frame',
        tube(10, [d * 112, -812, 808], [d * 88, -1006, 734], [d * 70, -1030, 628]),
      )
      add('indicatorStem', 'ceramic', tube(9, [d * 59, -973, 753], [d * 168, -982, 752]))
      add('indicator', 'amber', box(52, 25, 19, 7) + move(d * 171, -985, 751))
      luggage(d)
    }
    add('rail', 'titanium', tube(12, [-154, -1090, 906], [154, -1090, 906]))
    add('rackStripe', 'carbon', box(23, 186, 6, 2) + move(-48, -966, 919) + ' | array(3,(48,0,0))')
    add('tailLight', 'ceramic', box(242, 93, 82, 19) + move(0, -951, 829))
    add('lens', 'lensRed', box(218, 27, 61, 12) + move(0, -994, 830))
    for (const d of both) {
      add(
        'runningLight',
        'brake',
        tube(
          6,
          [d * 6, -1008, 846],
          [d * 94, -1008, 846],
          [d * 76, -1008, 819],
          [d * 19, -1008, 819],
        ),
      )
      add(
        'brakeDiodes',
        'brake',
        box(8, 6, 16) +
          rot(0, 18 * d, 0) +
          move(d * 19, -1009, 831) +
          ' | array(6,(' +
          d * 11 +
          ',0,0))',
      )
    }
    const plate = rot(-14, 0, 0) + move(0, -1029, 684)
    add('plateFrame', 'ceramic', box(196, 13, 133, 6) + plate)
    add('plate', 'metal', box(182, 5, 109, 2) + move(0, -7, 0) + plate)
    add(
      'plateStamp',
      'alloy',
      'text3d("AETHER",height=31,depth=2) | align(x,center,0) | align(y,center,0)' +
        rot(90, 0, 0) +
        move(0, -10, 0) +
        plate,
    )
    for (const d of both) bolt('plateBolt', back(d * 72, 0, 39) + move(0, -10, 0) + plate, 0.85)
    add('reflector', 'lensRed', box(96, 19, 17, 3) + move(0, 0, -83) + plate)
  }
  function controls() {
    sockets({ add, group, pts, cyl, move, axle })
    group('steer')
    // Wrap-around guards on the bars and a cowl-mounted support for the navigation display.
    for (const d of both) {
      add(
        'handguardRail',
        'frame',
        bent(
          19,
          [d * 342, 318, bars - 22],
          [d * 389, 331, bars - 14],
          [d * 386, 393, bars - 6],
          [d * 341, 454, bars + 4],
          [d * 229, 491, bars + 8],
          [d * 153, 450, bars],
        ),
      )
      add(
        'handguard',
        'carbon',
        panel(d, [
          [315, 360, 383, 1097, 1125],
          [360, 369, 407, 1079, 1150],
          [417, 351, 400, 1063, 1176],
          [453, 285, 378, 1061, 1184],
          [479, 218, 327, 1082, 1186],
          [486, 190, 240, 1113, 1174],
        ]),
      )
      add(
        'guardStrip',
        'metal',
        tube(
          4,
          [d * 400, 381, 1142],
          [d * 390, 426, 1156],
          [d * 349, 463, 1163],
          [d * 283, 485, 1168],
        ),
      )
      bolt('guardBolt', face(d, 401, 396, 1127), 1.5)
      add('riser', 'alloy', tube(22, [d * 31, 408, 985], [d * 31, 406, bars - 20]))
      add('riser', 'titanium', cyl(23, 12, 16) + move(d * 31, 406, bars - 36))
      group('body')
      add(
        'navSupport',
        'frame',
        tube(11, [d * 69, 560, 923], [d * 101, 612, 1106], [d * 96, 601, 1195]),
      )
      group('steer')
    }
    add(
      'crossbar',
      'alloy',
      tube(
        11,
        [-145, 420, bars + 4],
        [-106, 398, bars + 34],
        [106, 398, bars + 34],
        [145, 420, bars + 4],
      ),
    )
    add('pad', 'rubber', cyl(18, 158, 20) + axle + move(0, 398, bars + 34))
    add(
      'barBadge',
      'metal',
      'text3d("ATLAS",height=13,depth=1.5) | align(x,center,0) | align(y,center,0)' +
        rot(51, 0, 0) +
        move(0, 385, 1175),
    )
    for (const d of both)
      add('strap', 'frame', pipe(19, 17, 9, 20) + axle + move(d * 52, 398, bars + 34))
  }
  function body() {
    motor()
    for (const d of both) stay(d)
    frontEnd()
    tail()
  }
  return { body, header, controls }
}
