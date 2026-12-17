// Atlas 1250 adventure kit. Sculta uses millimetres, X across, +Y forward, +Z up.
import atlasCockpit from '../src/atlas-cockpit.json' with { type: 'json' }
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
    // Keep one raised bead per side; reserve close-up detail for the light assemblies.
    hub('sidewall', 'tread', pipe(254, 251, 3, 48), d * (w - 0.6))
    hub('flange', 'titanium', cyl(57, 9, 18), d * w * 0.56)
    hub('bearing', 'frame', pipe(38, 24, 9, 16), d * (w + 2))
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
  tube: fullTube,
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
  const tube = (r, ...path) =>
    r <= 6 ? 'tube(' + pts(path) + ',r=' + r + ',segs=8)' : fullTube(r, ...path)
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
    const seam = loop(18, (a, i) => {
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
    add('header', 'titanium', tube(23, ...simplify(route)))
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
      add('fin', 'titanium', cyl(107, 4, 20) + ' | array(8,(0,0,11))' + place(190))
      add('headSeal', 'rubber', box(17, 222, 175, 8) + move(d * 282, y, 503))
      add('cylinderHead', 'metal', box(84, 216, 173, 29) + move(d * 311, y, 503))
      add('valveCover', 'frame', box(44, 203, 156, 20) + move(d * 345, y, 503))
      // Stepped die-cast rocker cover. The ribs run into a protected
      // inspection cap, rather than four disconnected bars on a flat box.
      const cap = (x, h = 0) => face(d, x, y + 24, 502 + h)
      const plate = [
        [-87, -24],
        [-72, -45],
        [38, -45],
        [80, -27],
        [88, -9],
        [88, 14],
        [68, 41],
        [-34, 49],
        [-82, 31],
      ]
      const inset = (factor, x, depth) =>
        side(
          plate.map(([u, v]) => [y + u * factor, 502 + v * factor]),
          depth,
          d * x,
        )
      add('coverLip', 'titanium', inset(1, 367, 5))
      add('coverInset', 'alloy', inset(0.929, 370, 5))
      for (const k of [-1, 0, 1]) {
        const z = 502 + 19 * k
        add(
          'rib',
          'titanium',
          side(
            [
              [y - 71, z - 5],
              [y - 41, z - 5],
              [y + 25, z - 1],
              [y + 26, z + 3],
              [y - 37, z + 2],
              [y - 63, z + 2],
            ],
            7,
            d * 373,
          ),
        )
      }
      add('inspectionCap', 'frame', cyl(33, 8, 20) + cap(375))
      add('inspectionRim', 'titanium', pipe(29, 25, 5, 20) + cap(378))
      add('inspectionPlug', 'alloy', cyl(20, 7, 6) + cap(378))
      add('inspectionKey', 'metal', box(4, 21, 4) + rot(40, 0, 0) + move(382 * d, y + 24, 502))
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
  // Lower fork armour rides on the slider, with the rear edge clear of the hose union.
  function forkGuard(d) {
    const shell = [
      [326, 775, 27, 130],
      [371, 754, 39, 145],
      [448, 711, 51, 154],
      [552, 661, 64, 157],
      [603, 655, 76, 152],
      [628, 687, 65, 126],
      [651, 736, 48, 86],
    ].map(([z, y, w, x]) => {
      const edge = [
        [x - 20, -1],
        [x - 4, -0.88],
        [x, 0.26],
        [x - 8, 0.82],
        [x - 36, 1],
        [x - 57, 0.94],
        [x - 57, 0.68],
        [x - 25, 0.57],
      ]
      return '(' + z + ',' + pts(edge.map(([u, v]) => [d * u, y + w * v])) + ')'
    })
    add('forkGuard', 'paint', 'loft([' + shell.join(',') + '],segs=12)', 34)
    add(
      'guardSpine',
      'frame',
      side(
        [
          [758, 323],
          [716, 388],
          [600, 579],
          [616, 591],
          [733, 426],
          [794, 333],
        ],
        13,
        d * 127,
      ),
    )
    add(
      'guardInlay',
      'frame',
      side(
        [
          [617, 577],
          [701, 451],
          [742, 420],
          [666, 577],
        ],
        7,
        d * 155,
      ),
    )
    add(
      'guardReflector',
      'bronze',
      side(
        [
          [639, 559],
          [673, 504],
          [687, 504],
          [657, 559],
        ],
        4,
        d * 160,
      ),
    )
    for (const [x, y, z] of [
      [145, 760, 369],
      [154, 644, 580],
    ])
      bolt('guardStud', face(d, x, y, z), 1.2)
  }

  function indicator(d, rear = false) {
    // Work in the lamp frame so each chevron sits proud of its own
    // lens, on both the swept front units and the rear stalks.
    const axis = rear ? -1 : 1
    const at = (depth) =>
      rot(90, 0, 0) +
      move(0, depth * axis, 0) +
      rot(0, 0, rear ? 0 : -d * 16) +
      (rear ? move(d * 171, -985, 751) : move(d * 230, 632, 933))
    const outline = [
      [-33, 6],
      [-28, 12],
      [18, 12],
      [33, 6],
      [38, -1],
      [27, -11],
      [-24, -11],
      [-33, -6],
    ]
    const lens = (scale, depth) =>
      extr(
        outline.map(([x, z]) => [x * d * scale, z * scale]),
        depth,
      )
    add('signalHousing', 'ceramic', lens(1, 23) + at(0))
    add('signalLip', 'metal', lens(0.91, 4) + at(11))
    add('signalShade', 'alloy', lens(0.86, 4) + at(13))
    for (const dx of [-15, 0, 15])
      add(
        'indicator',
        'amber',
        extr(
          [
            [-9, 7],
            [1, 7],
            [11, 0],
            [1, -7],
            [-9, -7],
            [-1, 0],
          ].map(([x, z]) => [d * (x + dx), z]),
          4,
        ) + at(15),
      )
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
    // Flush-lock filler. The key recess and the hinge share the cap's datum.
    add('filler', 'titanium', cyl(39, 5, 32) + move(0, 0, 13) + fuel)
    add(
      'fillerLatch',
      'alloy',
      extr(
        [
          [-19, -29],
          [19, -29],
          [24, 3],
          [14, 19],
          [-14, 19],
          [-24, 3],
        ],
        4,
      ) +
        move(0, 0, 16) +
        fuel,
    )
    add('fillerHinge', 'metal', cyl(4, 32, 10) + axle + move(0, -26, 19) + fuel)
    add('fillerLock', 'metal', cyl(12, 4, 18) + move(0, 3, 19) + fuel)
    add('key', 'alloy', box(17, 4, 2) + move(0, 3, 21) + fuel)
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
          [-63, 95, 128, 821, 910],
          [16, 131, 170, 802, 956],
          [95, 152, 216, 777, 1015],
          [220, 175, 247, 748, 1035],
          [315, 193, 255, 758, 1017],
          [411, 168, 240, 794, 1009],
          [532, 122, 212, 823, 1012],
          [632, 107, 192, 892, 1046],
        ]),
      )
      // Continuous paint break across the tank shoulder, pointing into the headlamp.
      add(
        'stripe',
        'accent',
        panel(d, [
          [-35, 117, 151, 869, 876],
          [70, 166, 208, 895, 939],
          [161, 206, 244, 916, 996],
          [219, 225, 253, 892, 991],
          [315, 226, 260, 876, 959],
          [411, 208, 246, 905, 965],
          [526, 187, 218, 960, 988],
          [600, 162, 202, 994, 1000],
        ]),
      )
      add(
        'pin',
        'switchRed',
        panel(d, [
          [56, 179, 204, 880, 887],
          [162, 222, 244, 886, 906],
          [221, 231, 253, 864, 884],
          [316, 221, 259, 856, 868],
          [407, 222, 246, 886, 897],
          [485, 199, 229, 931, 935],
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
      for (const y of [221, 251, 281, 311]) {
        // Folded vanes cast a thin shadow under the exposed leading edge.
        add(
          'louvre',
          'frame',
          side(
            [
              [y - 5, 784],
              [y + 7, 786],
              [y + 25, 840],
              [y + 12, 838],
            ],
            11,
            d * 254,
          ),
        )
        add(
          'louvreEdge',
          'titanium',
          side(
            [
              [y + 2, 787],
              [y + 5, 787],
              [y + 22, 837],
              [y + 19, 837],
            ],
            3,
            d * 260,
          ),
        )
      }
      add(
        'lowerTrim',
        'metal',
        bent(
          19,
          [d * 188, 52, 784],
          [d * 249, 170, 734],
          [d * 257, 306, 731],
          [d * 244, 472, 753],
          [d * 170, 471, 734],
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
        'brushRail',
        'metal',
        bent(
          23,
          [d * 290, 351, 698],
          [d * 284, 443, 649],
          [d * 253, 516, 730],
          [d * 225, 597, 825],
          [d * 209, 695, 836],
          [d * 190, 821, 855],
          [d * 145, 872, 863],
          [d * 87, 873, 864],
        ),
      )
      add('railBrace', 'frame', tube(10, [d * 226, 597, 818], [d * 163, 576, 876]))
      // Return lip of the radiator duct and its deep black throat.
      add(
        'duct',
        'ceramic',
        panel(d, [
          [385, 179, 229, 710, 837],
          [445, 180, 240, 647, 886],
          [491, 163, 230, 695, 916],
          [558, 149, 204, 826, 939],
          [582, 147, 186, 885, 921],
        ]),
      )
      add(
        'ductLip',
        'paint',
        panel(d, [
          [422, 192, 222, 660, 674],
          [446, 185, 242, 641, 692],
          [507, 162, 229, 704, 788],
          [576, 143, 209, 811, 897],
          [659, 153, 196, 871, 909],
          [722, 157, 188, 896, 910],
        ]),
      )
      add(
        'ductEdge',
        'accent',
        panel(d, [
          [441, 208, 242, 652, 665],
          [505, 200, 233, 724, 753],
          [577, 178, 215, 837, 856],
          [642, 160, 196, 877, 883],
        ]),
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
      indicator(d)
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
          [515, 844, 123, 34, 32],
          [636, 840, 184, 46, 34],
          [773, 852, 172, 38, 28],
          [836, 851, 154, 26, 24],
          [896, 833, 117, 17, 12],
          [924, 823, 78, 8, 5],
        ],
        0.48,
        20,
      ),
    )
    add(
      'beakSkirt',
      'ceramic',
      skin(
        [
          [603, 801, 146, 22, 20],
          [746, 811, 169, 18, 27],
          [835, 818, 154, 15, 19],
          [899, 816, 116, 11, 10],
          [927, 817, 77, 6, 6],
        ],
        0.53,
        16,
      ),
    )
    // Two independent, recessed projectors. Form a bridge from the brow to the
    // bottom of the shield without closing off the view above the instrument pod.
    add(
      'tower',
      'carbon',
      skin(
        [
          [554, 1012, 84, 63, 50],
          [649, 1051, 153, 114, 85],
          [702, 1050, 169, 83, 75],
          [754, 1029, 177, 59, 53],
          [806, 1011, 173, 33, 28],
          [840, 1003, 148, 12, 17],
        ],
        0.52,
        20,
      ),
    )
    add('brushRail', 'metal', tube(11.5, [-88, 873, 864], [88, 873, 864]))
    add(
      'chin',
      'alloy',
      skin(
        [
          [772, 902, 164, 73, 45],
          [812, 898, 155, 56, 42],
          [832, 883, 116, 26, 27],
          [840, 875, 48, 9, 10],
        ],
        0.5,
        16,
      ),
    )
    add(
      'noseVent',
      'alloy',
      skin(
        [
          [840, 861, 101, 18],
          [868, 854, 90, 12],
          [896, 842, 62, 6],
          [917, 831, 23, 3],
        ],
        0.52,
        12,
      ),
    )
    for (const d of both) {
      const surround = (s, y, t) =>
        extr(
          [
            [13, 19],
            [110, 64],
            [161, 60],
            [151, 7],
            [107, -50],
            [49, -55],
            [18, -33],
          ].map(([x, z]) => [d * (82 + s * (x - 82)), z * s]),
          t,
        ) +
        rot(90, 0, 0) +
        move(0, y, 944)
      add('headlight', 'frame', surround(1.12, 810, 54))
      add('reflector', 'metal', surround(1.02, 837, 7))
      add('headlight', 'glass', surround(0.96, 841, 6))
      // A stepped bezel, recessed dark reflector and a domed glass lens.
      // The optical axis clears both the lower chin and the upper eyebrow.
      const lens = (y) => front(d * 83, y, 935)
      add('projector', 'alloy', cyl(35, 13, 24) + lens(846))
      add('projectorRim', 'titanium', pipe(32, 28, 8, 24) + lens(851))
      add('reflectorRing', 'metal', pipe(27, 24, 5, 24) + lens(852))
      add(
        'projector',
        'glass',
        turn(
          [
            [25, 0],
            [24, 4],
            [19, 7],
            [11, 9],
            [4, 10],
          ],
          24,
        ) + lens(852),
        68,
      )
      add('beam', 'led', cyl(11, 4, 16) + lens(862))
      add('beam', 'led', pipe(21, 19, 2, 24) + lens(859))
      const lightGuide = (points) =>
        extr(
          points.map(([x, z]) => [x * d, z]),
          6,
        ) +
        rot(90, 0, 0) +
        move(0, 847, 0)
      add(
        'daylight',
        'led',
        lightGuide([
          [25, 956],
          [111, 996],
          [151, 995],
          [146, 983],
          [112, 983],
          [49, 958],
        ]),
      )
      add(
        'runningLight',
        'led',
        lightGuide([
          [139, 947],
          [144, 940],
          [110, 898],
          [52, 897],
          [44, 905],
          [105, 906],
        ]),
      )
      add(
        'brow',
        'paint',
        panel(d, [
          [563, 128, 186, 940, 1059],
          [612, 112, 207, 950, 1137],
          [654, 78, 205, 973, 1168],
          [706, 48, 198, 992, 1113],
          [780, 30, 186, 1000, 1068],
          [824, 12, 178, 1006, 1041],
          [853, 6, 162, 998, 1019],
        ]),
      )
      add(
        'browStripe',
        'accent',
        panel(d, [
          [585, 160, 198, 991, 1000],
          [619, 191, 212, 1010, 1053],
          [656, 191, 210, 1027, 1060],
          [714, 173, 201, 1028, 1047],
          [782, 158, 186, 1022, 1028],
        ]),
      )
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
      // Pressed reinforcing channels terminate inside the lid and corner mouldings.
      const channel = [
        [-159, 0],
        [-114, -39],
        [104, -39],
        [156, 0],
        [100, -21],
        [-108, -21],
      ]
      const rings = [
        [465, 1],
        [471, 0.97],
        [473, 0.93],
      ].map(
        ([x, k]) =>
          '(' +
          x +
          ',' +
          pts(channel.map(([u, v]) => [(-732 + u * k) * d, 718 + j * (85 + v * k)])) +
          ')',
      )
      add('pressing', 'aluminium', 'loft([' + rings.join(',') + '],segs=6)' + rot(90, 0, 90 * d))
      for (const k of both) {
        add(
          'bumper',
          'ceramic',
          side(
            [
              [100, 143],
              [180, 85],
              [180, 140],
              [166, 158],
              [110, 158],
            ].map(([u, v]) => [-732 + u * k, 745 + j * v]),
            14,
            d * 474,
          ),
        )
      }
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
    // Folded rear channels and replaceable reflectors stay with the case,
    // not the rack, when the player changes the luggage configuration.
    const rearFace = (outline, y, h) =>
      extr(
        outline.map(([x, z]) => [d * x, z]),
        h,
      ) +
      rot(90, 0, 0) +
      at(0, y, 0)
    for (const z of [715, 753, 791])
      add(
        'fold',
        'aluminium',
        rearFace(
          [
            [-64, z + 9],
            [-23, z - 4],
            [19, z - 4],
            [64, z + 9],
            [18, z + 4],
            [-22, z + 4],
          ],
          -210,
          7,
        ),
      )
    add(
      'reflectorBase',
      'ceramic',
      rearFace(
        [
          [-71, 704],
          [71, 704],
          [59, 662],
          [-59, 662],
        ],
        -211,
        11,
      ),
    )
    for (const j of both)
      add(
        'reflector',
        'lensRed',
        rearFace(
          [
            [4 * j, 697],
            [61 * j, 697],
            [52 * j, 669],
            [4 * j, 669],
          ],
          -218,
          9,
        ),
      )
    add('badge', 'frame', box(6, 131, 48, 2) + at(101, 0, 719))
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
      ) + move(0, 0, -82),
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
      ) + move(0, 0, -82),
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
      indicator(d, true)
      luggage(d)
    }
    add('rail', 'titanium', tube(12, [-154, -1090, 906], [154, -1090, 906]))
    add('rackStripe', 'carbon', box(23, 186, 6, 2) + move(-48, -966, 919) + ' | array(3,(48,0,0))')
    // Clipped wraparound tail lamp with a dark central separator and paired
    // light guides. Keep the brake material on both banks for the live control.
    const lens = (scale, y, depth) =>
      extr(
        [
          [-126, 24],
          [-106, 39],
          [106, 39],
          [126, 24],
          [96, -33],
          [65, -40],
          [-65, -40],
          [-96, -33],
        ].map(([x, z]) => [x * scale, z * scale]),
        depth,
      ) + back(0, y, 829)
    add('tailLight', 'ceramic', lens(1, -951, 93))
    add('lensRim', 'titanium', lens(0.925, -994, 15))
    add('lens', 'lensRed', lens(0.883, -1000, 15))
    for (const d of both) {
      const trace = (pts, y = -1009) =>
        extr(
          pts.map(([x, z]) => [x * d, z]),
          5,
        ) + back(0, y, 829)
      add(
        'lightWell',
        'alloy',
        trace(
          [
            [7, 23],
            [100, 23],
            [79, -22],
            [13, -27],
          ],
          -1007,
        ),
      )
      add(
        'runningLight',
        'brake',
        trace(
          [
            [8, 23],
            [105, 23],
            [82, -24],
            [25, -24],
            [20, -15],
            [76, -15],
            [91, 14],
            [8, 14],
          ],
          -1010,
        ),
      )
      add(
        'brakeDiodes',
        'brake',
        box(7, 6, 18) +
          rot(0, 18 * d, 0) +
          move(19 * d, -1010, 829) +
          ' | array(5,(' +
          d * 13 +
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
    const withBar = (x) => x + atlasCockpit.controlOffsetMm
    for (const d of both) {
      add(
        'handguardRail',
        'frame',
        bent(
          19,
          [d * withBar(342), 318, bars - 22],
          [d * withBar(389), 331, bars - 14],
          [d * withBar(386), 393, bars - 6],
          [d * withBar(341), 454, bars + 4],
          [d * withBar(229), 470, bars + 8],
          [d * withBar(167), 427, bars],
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
        ].map(([y, lo, hi, z0, z1]) => [y, withBar(lo), withBar(hi), z0, z1])),
      )
      // Sweep the guard strip on the same shoulder as the shell. A straight
      // rail passed through it and produced disconnected metal dots at lock.
      const edge = [
        [385, 334, 1120],
        [410, 360, 1130],
        [404, 417, 1144],
        [381, 453, 1150],
        [332, 479, 1157],
        [240, 489, 1157],
      ]
      add('guardStrip', 'metal', tube(4.2, ...edge.map(([x, y, z]) => [d * withBar(x), y, z])))
      add(
        'guardInset',
        'frame',
        panel(d, [
          [353, 388, 404, 1104, 1123],
          [376, 390, 411, 1096, 1124],
          [415, 371, 403, 1094, 1134],
          [452, 328, 379, 1102, 1141],
          [482, 249, 302, 1130, 1151],
        ].map(([y, lo, hi, z0, z1]) => [y, withBar(lo), withBar(hi), z0, z1])),
      )
      bolt('guardBolt', face(d, withBar(408), 396, 1120), 1.5)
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
        [-163, 420, bars + 4],
        [-106, 398, bars + 34],
        [106, 398, bars + 34],
        [163, 420, bars + 4],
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
  return { body, header, controls, forkGuard }
}
