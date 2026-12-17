// Original Nomad 650 retro roadster details. Sculta uses mm, +Y forward.
// Circular instruments, twin low pipes and exposed engine retain their layout.
export function buildNomadDetail({
  add,
  box,
  move,
  rot,
  pipe,
  cyl,
  tube,
  axle,
  bolt,
  side,
  extr,
  pts,
  panel,
  turn,
  loop,
}) {
  const both = [-1, 1]
  const loft = (rows, segs) =>
    'loft([' +
    rows.map(([z, path]) => '(' + z + ',' + pts(path) + ')').join(',') +
    '],segs=' +
    segs +
    ')'
  function headlight() {
    const lamp = rot(-82, 0, 0) + move(0, 597, 866)
    const at = (x, y, z) => move(x, y, z) + lamp
    // Spun bowl depth, satin bezel, dark gasket and optically distinct beams.
    add(
      'lampShell',
      'alloy',
      turn(
        [
          [37, -92],
          [68, -83],
          [89, -65],
          [101, -41],
          [109, -12],
          [109, 43],
          [107, 56],
        ],
        48,
      ) + lamp,
    )
    add(
      'lampRing',
      'titanium',
      turn(
        [
          [105, 47],
          [111, 49],
          [112, 54],
          [110, 63],
          [105, 69],
          [99, 70],
          [96, 66],
          [97, 53],
          [105, 47],
        ],
        56,
      ) + lamp,
    )
    add('lampRing', 'ceramic', pipe(97, 92, 7, 56) + at(0, 0, 66))
    add('lens', 'glass', cyl(92, 5, 56) + at(0, 0, 65))
    add('halo', 'led', pipe(90, 87.3, 1.9, 56) + at(0, 0, 68.9))
    for (const [z, r] of [
      [31, 25],
      [-31, 22],
    ]) {
      add('lampRing', 'frame', cyl(r + 4, 10, 20) + at(0, z, 70))
      add('lampRing', 'titanium', pipe(r + 2, r - 1.6, 6, 28) + at(0, z, 76))
      add('lampRing', 'metal', pipe(r - 1.5, r - 4.8, 3, 20) + at(0, z, 77))
      add(
        'lens',
        'glass',
        turn(
          [
            [r - 4.8, 0],
            [r - 5.3, 3],
            [r - 8.5, 6],
            [9, 8],
            [2, 8.3],
          ],
          28,
        ) + at(0, z, 76),
      )
      add('lowBeam', 'led', cyl(r - 14, 3, 16) + at(0, z, 84))
      add('lowBeam', 'led', pipe(r - 9, r - 10.6, 1.7, 20) + at(0, z, 83))
    }
    for (const d of both) {
      // Small prismatic channels in the reflex surface. Cast brackets mount
      // the bowl rigidly to both fork legs, the light turns with steering.
      for (let i = 0; i < 3; i++) {
        const x = 51 + 10 * i
        add(
          'lens',
          'metal',
          box(2.4, 36 - 8 * i, 1.6) + rot(0, 0, -d * (14 + 5 * i)) + at(d * x, 24, 69),
        )
        add(
          'lens',
          'glass',
          box(2.4, 29 - 6 * i, 1.7) + rot(0, 0, d * (14 + 3 * i)) + at(d * x, -27, 69),
        )
      }
      add(
        'lampMount',
        'alloy',
        side(
          [
            [466, 880],
            [488, 905],
            [573, 886],
            [606, 849],
            [575, 829],
            [516, 847],
          ],
          11,
          d * 111,
        ),
      )
      add(
        'lampMount',
        'titanium',
        side(
          [
            [485, 878],
            [496, 884],
            [575, 857],
            [593, 848],
            [575, 842],
            [525, 857],
          ],
          2,
          d * 118,
        ),
      )
      bolt('lampRing', rot(0, d * 90, 0) + move(d * 125, 598, 852), 1.7)
      bolt('lampRing', rot(0, d * 90, 0) + move(d * 119, 512, 862), 1.08)
      add('lampMount', 'alloy', cyl(8, 81, 12) + axle + move(d * 142, 577, 804))
      indicator(d, 182, 589, 804, false)
    }
    add('lowBeam', 'frame', box(171, 12, 4, 1) + at(0, 0, 71))
    add('lowBeam', 'titanium', box(158, 3, 2) + at(0, 2, 78))
    add('lowBeam', 'metal', box(174, 2, 2) + at(0, -2, 75))
    add('lampShell', 'alloy', tube(5, [0, 511, 856], [0, 500, 827], [0, 470, 822], [0, 451, 861]))
  }
  function indicator(d, x, y, z, rear, end = '') {
    const orient = rot(rear ? 90 : -90, 0, 0) + move(d * x, y, z) + end
    add(
      'signal',
      'frame',
      turn(
        [
          [8, -21],
          [11, -18],
          [15, -11],
          [17, -4],
          [18, 5],
          [18, 11],
          [16, 14],
        ],
        24,
      ) + orient,
    )
    add('signal', 'titanium', pipe(18, 15.2, 4, 20) + move(0, 0, 13) + orient)
    add('signal', 'alloy', cyl(15, 4, 24) + move(0, 0, 14) + orient)
    add('indicator', 'amber', pipe(13, 11.4, 2, 20) + move(0, 0, 17) + orient)
    for (const [u, v] of [
      [0, 4.5],
      [-4.4, -3.6],
      [4.4, -3.6],
    ])
      add('indicator', 'amber', cyl(2.9, 3, 10) + move(u, v, 17) + orient)
  }
  function rearSignal(d, end) {
    add(
      'carrier',
      'frame',
      tube(6, [d * 97, -62, -98], [d * 116, -71, -99], [d * 127, -71, -99]) + end,
    )
    indicator(d, 128, -80, -99, true, end)
  }
  function stopLamp(end) {
    const face = (w, h, depth, y, b = 5) => box(w, depth, h, b) + move(0, y, -18) + end
    add('stopHousing', 'ceramic', face(181, 42, 59, 12, 15))
    add('stopHousing', 'titanium', face(170, 34, 9, -20, 10))
    add('stopHousing', 'lensRed', face(158, 27, 8, -25, 7))
    for (const d of both) {
      add(
        'stop',
        'brake',
        extr(
          [
            [5, -4],
            [54, -4],
            [65, -1],
            [73, 2],
            [68, 6],
            [52, 4],
            [5, 4],
          ].map(([x, z]) => [x * d, z]),
          3,
        ) +
          rot(90, 0, 0) +
          move(0, -30, -18) +
          end,
      )
      for (const x of [8, 21, 34, 47, 60])
        add('stop', 'brake', box(4.6, 4, 7, 1) + move(d * x, -31, -27) + end)
    }
  }
  function flank(d) {
    // Saddle-shaped knee grip. The five x samples per station are the
    // actual painted tank surface at evenly spaced heights, not its bounds.
    // The flange is just proud of that surface, converging at each end.
    const pad = [
      [-71, 846, 868, [126.2, 125.8, 124.9, 123.3, 121.9]],
      [-54, 823, 875, [129.7, 132.8, 133.3, 131.8, 128.1]],
      [-32, 807, 894, [127.9, 139.5, 142.7, 140, 132]],
      [-6, 804, 910, [132.5, 148.9, 153, 149.3, 136.9]],
      [26, 815, 920, [150.6, 163.4, 165, 160.8, 147.9]],
      [57, 829, 922, [168.4, 175.4, 176.2, 172.5, 162.9]],
      [82, 846, 916, [181.3, 184.1, 184.1, 181.7, 176]],
      [102, 868, 909, [190.5, 190.9, 190.1, 189, 186]],
      [116, 882, 898, [194.4, 194.1, 193.8, 193.5, 193.2]],
    ]
    const contour = pad.map(([y, lo, hi, xs]) => {
      const pts = xs.map((x, i) => [x, -(lo + ((hi - lo) * i) / 4)])
      const front = pts.map(([x, z], i) => [d * (x + (i === 0 || i === 4 ? 2.5 : 4.1)), z])
      const back = pts.reverse().map(([x, z]) => [d * (x - 0.7), z])
      return [y, [...front, ...back]]
    })
    add('sidePanel', 'rubber', loft(contour, 22) + rot(-90, 0, 0))
    // A lean cast badge on the canted side panel. Move the entire stack as
    // one so the old tube stripe cannot cut through the plaque.
    const seat = rot(0, 0, -d * 6) + move(d * 165.8, -217, 719)
    const plaque = [
      [-61, -7],
      [-48, -10],
      [51, -10],
      [60, -3],
      [53, 8],
      [-51, 8],
    ]
    add('badge', 'titanium', side(plaque, 2, d * 2) + seat)
    add(
      'badge',
      'alloy',
      side(
        plaque.map(([u, z]) => [u * 0.95, z * 0.73]),
        1.5,
        d * 3.2,
      ) + seat,
    )
    const at = rot(90, 0, 90 * d) + move(d * 4.2, 0, 0) + seat
    add(
      'badge',
      'accent',
      'text3d("650",height=12,depth=1.3) | align(x,center,0) | align(y,center,0)' + at,
    )
    for (const y of [-236, -209, -181]) {
      add(
        'vent',
        'frame',
        side(
          [
            [y - 11, 644],
            [y + 8, 644],
            [y - 1, 668],
            [y - 16, 671],
          ],
          5,
          d * 170,
        ),
      )
      add(
        'vent',
        'metal',
        side(
          [
            [y - 8, 646],
            [y + 9, 646],
            [y + 1, 650],
            [y - 12, 650],
          ],
          1.8,
          d * 173,
        ),
      )
    }
  }
  function engine(d, face, radial) {
    // Radial cover shoulder, finned centre and real fasteners rather than a
    // second plain disc. Reuse the original outer casing in the same datum.
    add(
      'cover',
      'frame',
      turn(
        [
          [77, -4],
          [77, 1],
          [72, 4.5],
          [67, 6.5],
          [62, 8],
          [44, 9],
        ],
        36,
      ) + face(233, 36, 389),
    )
    add('cover', 'titanium', pipe(69, 66, 3, 36) + face(241, 36, 389))
    add('cover', 'ceramic', cyl(54, 9, 36) + face(242, 36, 389))
    add('cover', 'alloy', pipe(51, 47, 3, 36) + face(247, 36, 389))
    for (const i of [-2, -1, 0, 1, 2]) {
      const y = 35 + 12 * i,
        w = 41 - Math.abs(i) * 4
      add(
        'cover',
        'titanium',
        side(
          [
            [y - 4, 389 - w],
            [y + 3, 389 - w + 3],
            [y + 3, 389 + w - 4],
            [y - 3, 389 + w],
          ],
          3,
          d * 248,
        ),
      )
    }
    add('cover', 'alloy', cyl(18, 8, 8) + face(249, 36, 389))
    add('cover', 'metal', pipe(14, 11, 3, 20) + face(253, 36, 389))
    add('cover', 'frame', box(2, 10, 2) + move(d * 256, 36, 389))
    add('fasteners', 'metal', cyl(4.8, 6, 6) + move(72, 0, 0) + radial(6) + face(241, 36, 389))
  }
  function exhaust(d, t) {
    // Perforated two-piece shield follows the muffler curvature. Holes are
    // cut, not drawn onto the steel; the dark inner can shows through.
    const panelSection = (sweep, outer) => [
      ...loop(8, (_, i) => -sweep + (i * 2 * sweep) / 7).map((a) => [
        d * outer * Math.cos(a),
        outer * Math.sin(a),
      ]),
      ...loop(8, (_, i) => sweep - (i * 2 * sweep) / 7).map((a) => [
        d * (outer - 2.2) * Math.cos(a),
        (outer - 2.2) * Math.sin(a),
      ]),
    ]
    let shield = loft(
      [
        [116, panelSection(0.3, 70.1)],
        [138, panelSection(0.63, 72.3)],
        [190, panelSection(0.73, 72.3)],
        [263, panelSection(0.72, 72.3)],
        [299, panelSection(0.5, 72.1)],
        [308, panelSection(0.27, 70.1)],
      ],
      20,
    )
    for (const z of [159, 188, 217, 246, 275])
      shield += ' | cut(' + box(20, 9, 16, 2, 1) + move(d * 71, 6, z) + ')'
    add('heatshield', 'titanium', shield + t)
    const back = [
      [136, panelSection(0.27, 68.8)],
      [166, panelSection(0.33, 69.1)],
      [298, panelSection(0.3, 69.1)],
    ]
    add('heatshield', 'alloy', loft(back, 12) + t)
    // Isolate the folded perimeter from the brushed body.
    const line = [116, 143, 187, 260, 296, 307].map((z, i) => [
      d * [67, 60, 54, 55, 64, 69][i],
      [19, 37, 47, 46, 32, 18][i],
      z,
    ])
    add('heatshield', 'alloy', tube(1.4, ...line) + t)
    for (const z of [146, 285]) {
      const seat = rot(0, d * 90, 0) + move(d * 73, -13, z) + t
      add('clamp', 'frame', cyl(8, 3, 14) + seat)
      bolt('clamp', move(0, 0, 2) + seat, 0.7)
    }
  }
  function cap(lid, radial) {
    add('cap', 'alloy', cyl(62, 10, 44) + lid)
    add('cap', 'metal', pipe(60, 48, 5, 44) + move(0, 0, 5) + lid)
    add('cap', 'frame', pipe(48, 35, 4, 36) + move(0, 0, 7) + lid)
    add(
      'cap',
      'titanium',
      turn(
        [
          [35, 6.5],
          [35, 9],
          [34, 13],
          [32, 15],
          [15, 16],
          [6, 16],
        ],
        40,
      ) + lid,
    )
    add('cap', 'metal', cyl(3.7, 2, 8) + move(54, 0, 8.5) + radial(5) + lid)
    add('key', 'metal', cyl(4.5, 34, 12) + axle + move(0, 26, 14) + lid)
    add('key', 'alloy', cyl(13, 2, 20) + move(0, -5, 17) + lid)
    add('key', 'frame', box(15, 3.5, 2) + move(0, -5, 18) + lid)
  }
  function cluster(at) {
    const t = rot(90, 0, 0) + at
    // Keep 89/82/76 mm live dial radii and the original mount. The polished
    // bezel has a separate rubber gasket and a rear service connector.
    add(
      'cluster',
      'frame',
      turn(
        [
          [28, -65],
          [57, -60],
          [75, -49],
          [86, -34],
          [87, -25],
        ],
        40,
      ) + t,
    )
    add('cluster', 'alloy', cyl(88, 60, 48) + t)
    add(
      'cluster',
      'metal',
      turn(
        [
          [87, 24],
          [90, 31],
          [90, 37],
          [87, 41],
          [84, 42],
          [81, 41],
          [80, 36],
          [82, 31],
          [86, 24],
          [87, 24],
        ],
        56,
      ) + t,
    )
    add('cluster', 'ceramic', pipe(81, 76, 5, 48) + move(0, 0, 36) + t)
    add('cluster', 'titanium', pipe(80.6, 79.4, 1.6, 36) + move(0, 0, 41) + t)
    add('bracket', 'frame', box(48, 34, 17, 4) + move(0, -29, -48) + t)
    for (const x of [-20, 20]) bolt('cluster', move(x, -25, -56) + t, 0.7)
    add('cluster', 'rubber', tube(4, [0, -32, -48], [0, -48, -58], [0, -65, -42]) + t)
  }

  return { headlight, rearSignal, stopLamp, flank, engine, exhaust, cap, cluster }
}
