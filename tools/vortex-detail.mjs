// Original Vortex R1000 body and control details. Sculta uses mm, +Y forward.
// The nose and winglets are fixed to the cowl, not to the steering assembly.
export function buildVortexDetail({
  add,
  box,
  move,
  rot,
  pipe,
  cyl,
  bolt,
  side,
  extr,
  panel,
  turn,
  tube,
  pts,
}) {
  const both = [-1, 1]
  const front = (p) => rot(-90, 0, 0) + p
  const loft = (rows, n = 22) =>
    'loft([' +
    rows.map(([z, path]) => '(' + z + ',' + pts(path) + ')').join(',') +
    '],segs=' +
    n +
    ')'
  function optics(d) {
    // The hybrid low/high beams follow the swept nose without burying their
    // rims in the lower blade. Each dark well is wider than its visible lens.
    const pose = rot(0, 0, -42 * d) + move(d * 125, 881, 878)
    const inset = (path, thickness, depth = 0, scale = 1) =>
      extr(
        path.map(([x, z]) => [x * scale * d, z * scale]),
        thickness,
      ) +
      rot(90, 0, 0) +
      move(0, depth, 0) +
      pose
    const face = [
      [-83, -13],
      [-73, 9],
      [-46, 11],
      [-20, 13],
      [18, 26],
      [57, 38],
      [76, 42],
      [84, 36],
      [82, 21],
      [59, 7],
      [21, -9],
      [-16, -24],
      [-55, -33],
      [-75, -30],
    ]
    // The tapered painted surround joins the moulded cowl. Hardware emerges
    // through the narrow front edge rather than sitting on bare brackets.
    const cheeks = [
      [-76, -22],
      [-82, -7],
      [-78, 10],
      [-42, 14],
      [-20, 15],
      [22, 31],
      [59, 45],
      [86, 51],
      [88, 29],
      [62, 8],
      [23, -14],
      [-16, -29],
      [-56, -38],
      [-76, -32],
    ]
    add(
      'nose',
      'paint',
      loft(
        [
          [-45, 1.17],
          [-29, 1.124],
          [-9, 1.08],
          [19, 1.015],
        ].map(([z, s]) => [z, cheeks.map(([x, h]) => [x * s * d, -h * s])]),
      ) +
        rot(-90, 0, 0) +
        pose,
    )
    add('socket', 'alloy', inset(face, 24, 14, 1.02))
    add('intakeRim', 'metal', inset(face, 5, 26))
    add('socket', 'ceramic', inset(face, 7, 26, 0.963))
    add('socket', 'glass', inset(face, 6, 30, 0.924))
    add(
      'daylight',
      'led',
      inset(
        [
          [-74, 4],
          [-40, 6],
          [-17, 9],
          [22, 23],
          [62, 36],
          [73, 34],
          [72, 27],
          [60, 28],
          [20, 15],
          [-18, 2],
          [-41, -1],
          [-76, -2],
        ],
        3,
        34,
      ),
    )
    for (const [x, z, r] of [
      [-43, -14, 16],
      [-8, -8, 12],
    ]) {
      const axis = (depth) => front(move(x * d, depth, z) + pose)
      add('projector', 'frame', cyl(r + 2, 8, 24) + axis(32))
      add('projector', 'titanium', pipe(r, r - 3, 7, 24) + axis(36))
      add('projector', 'metal', pipe(r - 3, r - 5, 4, 24) + axis(37))
      add(
        'projector',
        'glass',
        turn(
          [
            [r - 5, 0],
            [r - 5, 2],
            [r - 7, 4],
            [4, 5],
            [1, 5.3],
          ],
          24,
        ) + axis(38),
      )
      add('projector', 'led', cyl(r - 9, 3, 20) + axis(43))
    }
  }
  function intake() {
    // A true recessed ram-air channel. Carve the duct through the mouth of
    // the solid inner cowl; retain the rear wall so light falls off in depth.
    const contour = (w, h, z) => [
      [-w, -z + h * 0.38],
      [-w, -z - h * 0.44],
      [-w * 0.7, -z - h],
      [w * 0.72, -z - h],
      [w, -z - h * 0.3],
      [w, -z + h * 0.45],
      [w * 0.73, -z + h],
      [-w * 0.73, -z + h],
    ]
    const wall = loft(
      [
        [745, contour(137, 41, 782)],
        [808, contour(109, 34, 801)],
        [868, contour(83, 24, 813)],
        [906, contour(66, 20, 824)],
      ],
      24,
    )
    const space = loft(
      [
        [823, contour(62, 18, 801)],
        [872, contour(66, 17, 817)],
        [913, contour(61, 17, 827)],
      ],
      24,
    )
    add('intake', 'alloy', wall + ' | cut(' + space + ')' + rot(-90, 0, 0))
    const rim = [
      [-62, -12],
      [-62, 3],
      [-45, 16],
      [45, 16],
      [62, 4],
      [62, -13],
      [44, -20],
      [-45, -20],
    ]
    add(
      'intakeRim',
      'ceramic',
      extr(rim, 5) +
        ' | cut(' +
        extr(
          rim.map(([x, h]) => [x * 0.84, h * 0.81]),
          12,
        ) +
        ')' +
        rot(90, 0, 0) +
        move(0, 905, 825),
    )
    for (const [z, w] of [
      [-12, 95],
      [-5, 105],
      [2, 106],
      [9, 102],
    ]) {
      add('intake', 'tread', box(w, 9, 2.6) + move(0, 901, 825 + z))
      add('intake', 'metal', box(w - 4, 2.2, 0.9) + move(0, 906, 826 + z))
    }
    add('intake', 'frame', box(4, 5, 32) + move(0, 907, 823))
  }
  function wing(d) {
    // Two staggered airfoil surfaces. Wide roots share the original
    // anchor line; the tips are not pieces of bolt-on decoration.
    add(
      'aero',
      'carbon',
      panel(d, [
        [61, 188, 206, 692, 699],
        [149, 206, 235, 680, 715],
        [221, 224, 255, 690, 735],
        [311, 224, 258, 730, 767],
        [385, 217, 246, 765, 789],
        [461, 191, 235, 782, 801],
      ]),
    )
    add(
      'aero',
      'ceramic',
      panel(d, [
        [189, 226, 246, 696, 709],
        [242, 235, 259, 700, 718],
        [305, 238, 261, 728, 748],
        [358, 233, 253, 752, 765],
        [385, 224, 243, 760, 769],
      ]),
    )
    add(
      'trim',
      'accent',
      side(
        [
          [184, 713],
          [255, 730],
          [335, 758],
          [306, 747],
          [247, 721],
          [191, 708],
        ],
        2,
        d * 251,
      ),
    )
    add(
      'trim',
      'metal',
      side(
        [
          [226, 708],
          [304, 736],
          [323, 743],
          [310, 735],
          [227, 705],
        ],
        1.8,
        d * 261,
      ),
    )
    const at = (y, z) => rot(0, 90 * d, 0) + move(d * 254, y, z)
    bolt('rivet', at(209, 720), 0.83)
    bolt('rivet', at(347, 764), 0.83)
  }
  function outlet(d) {
    // Thin stepped vanes in the fairing outlet, separated by actual gaps.
    const y = 188
    for (let i = 0; i < 4; i++) {
      const z = 462 + 31 * i
      add(
        'louvre',
        'alloy',
        side(
          [
            [y - 44 + i * 3, z + 8],
            [y + 32 + i * 3, z - 2],
            [y + 40 + i * 3, z + 6],
            [y - 35 + i * 3, z + 16],
          ],
          7,
          d * (226 + i * 0.9),
        ),
      )
      add(
        'louvre',
        'metal',
        side(
          [
            [y - 43 + i * 3, z + 13],
            [y + 38 + i * 3, z + 4],
            [y + 39 + i * 3, z + 6],
            [y - 33 + i * 3, z + 16],
          ],
          2,
          d * (229.7 + i * 0.9),
        ),
      )
    }
  }
  function stopLamp(end) {
    // Thin tail opening under the high pillion, with two serviceable LED
    // modules rather than the steel frame serving as the light face.
    const route = (scale, y, t) =>
      extr(
        [
          [-110, 7],
          [-99, 20],
          [99, 20],
          [110, 7],
          [91, -16],
          [63, -22],
          [-63, -22],
          [-91, -16],
        ].map(([x, h]) => [x * scale, h * scale]),
        t,
      ) +
      rot(90, 0, 0) +
      move(0, y, -19) +
      end
    add('stopHousing', 'ceramic', route(1.03, 11, 61))
    add('stopHousing', 'titanium', route(0.98, -19, 7))
    add('stopHousing', 'lensRed', route(0.91, -23, 5))
    for (const d of both) {
      add(
        'stop',
        'brake',
        extr(
          [
            [5, 10],
            [92, 13],
            [82, 2],
            [56, -10],
            [4, -8],
            [4, -13],
            [63, -15],
            [90, -3],
            [100, 15],
            [5, 15],
          ].map(([x, z]) => [x * d, z]),
          4,
        ) +
          rot(90, 0, 0) +
          move(0, -27, -19) +
          end,
      )
      for (let j = 0; j < 5; j++)
        add(
          'stop',
          'brake',
          box(6.5, 4, 9.2) +
            rot(0, -d * 25, 0) +
            move(d * (14 + j * 12), -28, -16 - j * 0.35) +
            end,
        )
    }
  }
  function signal(d, end) {
    for (const [name, mat, width, h, depth, y] of [
      ['carrier', 'ceramic', 58, 21, 24, -71],
      ['carrier', 'metal', 53, 18, 5, -84],
      ['carrier', 'alloy', 50, 15, 5, -87],
    ])
      add(name, mat, box(width, depth, h, 2.3) + move(d * 125, y, -99) + end)
    for (const x of [-12, 0, 12])
      add(
        'indicator',
        'amber',
        extr(
          [
            [-4, 5],
            [1, 5],
            [5, 0],
            [1, -5],
            [-4, -5],
            [0, 0],
          ].map(([x, z]) => [x * d, z]),
          3,
        ) +
          rot(90, 0, 0) +
          move(d * (125 + x), -91, -99) +
          end,
      )
  }
  function cap(lid, radial) {
    // Captive flush cap, machined drain channel and stamped key plate.
    add('cap', 'alloy', cyl(65, 10, 40) + lid)
    add('cap', 'metal', pipe(62, 48, 6, 40) + move(0, 0, 5) + lid)
    add('cap', 'frame', pipe(48, 35, 4, 36) + move(0, 0, 6) + lid)
    add('cap', 'titanium', cyl(34, 5, 32) + move(0, 0, 7) + lid)
    for (const [name, mat, r, h, z] of [
      ['cap', 'alloy', 4.7, 2, 9],
      ['cap', 'metal', 2.8, 2.1, 10],
    ])
      add(name, mat, cyl(r, h, 8) + move(55, 0, z) + radial(6) + lid)
    add(
      'key',
      'frame',
      extr(
        [
          [-17, -26],
          [17, -26],
          [24, -10],
          [19, 17],
          [-19, 17],
          [-24, -10],
        ],
        4,
      ) +
        move(0, 1, 10) +
        lid,
    )
    add('key', 'metal', pipe(12, 9, 3, 18) + move(0, -6, 13) + lid)
    add('key', 'tread', box(15, 3, 2) + move(0, -6, 14) + lid)
    add('key', 'metal', cyl(4.1, 38, 12) + rot(0, 90, 0) + move(0, 19, 13) + lid)
  }
  function cluster(at) {
    // Mounting and glare visor sit behind/outside the existing live TFT plane.
    add('cluster', 'alloy', box(243, 53, 137, 14) + at)
    add('cluster', 'ceramic', box(233, 8, 126, 4) + move(0, -30, 0) + at)
    for (const d of both) {
      for (const j of both) bolt('cluster', rot(90, 0, 0) + move(d * 111, -35, j * 51) + at, 0.57)
      add('cluster', 'frame', box(12, 44, 96, 3) + move(d * 116, -6, 0) + at)
      add('cluster', 'metal', box(2, 23, 70, 1) + move(d * 122, -8, 6) + at)
    }
    add('cluster', 'carbon', box(229, 51, 8, 3) + move(0, -12, 65) + at)
    add('bracket', 'frame', box(83, 12, 28, 3) + move(0, 27, -36) + at)
    add('bracket', 'rubber', tube(4.0, [0, 27, -35], [0, 33, -49], [0, 24, -66]) + at)
    for (const x of [-32, -16, 0, 16, 32])
      add('cluster', 'alloy', box(8, 7, 25, 1) + move(x, 26, -22) + at)
  }

  return { optics, intake, wing, outlet, stopLamp, signal, cap, cluster }
}
