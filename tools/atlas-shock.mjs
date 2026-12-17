// Atlas rear monoshock, drawn in Sculta millimetres (X axle, +Y forward, +Z up).
// Keep bolt centres and the packed pivots derived from the same hardware datum.
const drop = (24 * Math.PI) / 180
export const upperShock = [0, -252.65, 682.8]
export const lowerShock = [
  0,
  upperShock[1] - 282 * Math.sin(drop),
  upperShock[2] - 282 * Math.cos(drop),
]
export const shockMetres = ([x, forward, up]) => [x / 1000, up / 1000, -forward / 1000]

export function atlasShock({ add, box, move, rot, pipe, cyl, axle, side, pts, group }) {
  const ends = [-1, 1]
  const axis = rot(-24, 0, 0) + move(...upperShock)
  group('damper')
  const core = (z) => move(0, 0, z) + axis
  // Narrow eyes remain rigid in the chassis and swingarm. Only this core
  // between them changes length, so the fasteners never stretch or wander.
  add('monoshock', 'metal', cyl(13.5, 253, 16) + core(-141))
  add('monoshock', 'alloy', cyl(24, 113, 24) + core(-89))
  add('topStem', 'titanium', cyl(16, 18, 12) + core(-22))
  add('lowerStem', 'titanium', cyl(15, 18, 12) + core(-260))
  for (const z of [-44, -238]) {
    add('springSeat', 'bronze', cyl(42, 10, 24) + core(z))
    add('springSeat', 'frame', cyl(29, 21, 24) + core(z === -44 ? -30 : -252))
  }
  const coil = Array.from({ length: 129 }, (_, k) => [
    36 * Math.sin((k * Math.PI) / 8),
    36 * Math.cos((k * Math.PI) / 8),
    -229 + (k * 176) / 128,
  ])
  add('spring', 'gold', 'tube(' + pts(coil) + ',r=6.8,segs=8)' + axis, 60)

  function joint(key, pin, outline, bridge, upper) {
    const [, y, z] = pin
    group(key)
    const bore = (x) => axle + move(x, y, z)
    // Follow the visible side rail at both ends rather than floating a pair
    // of tabs in space. The lower bridge moves as part of the swingarm.
    add('crossMember', 'frame', 'tube(' + pts(bridge) + ',r=' + (upper ? 13 : 15) + ',segs=10)')
    if (!upper) add('bridgeWeb', 'alloy', box(166, 25, 11, 3, 1) + move(0, y - 15, z - 38))
    add('eye', 'titanium', pipe(22.7, 10.5, 41, 20) + bore(0))
    add('bush', 'rubber', pipe(13.4, 9.3, 43, 12) + bore(0))
    add('bolt', 'metal', cyl(9.2, 70, 12) + bore(0))
    for (const d of ends) {
      const lat = d * 27
      const plate = side(
        outline.map(([f, h]) => [y + f, z + h]),
        10,
        lat,
      )
      add('clevis', 'frame', plate)
      // Stepped bushing seat, real joint washer and hex hardware on either
      // face. The collars join the eye and plate without an air gap.
      add('boss', 'alloy', pipe(19, 9.7, 8, 12) + bore(d * 25))
      add('washer', 'titanium', pipe(15, 9.6, 2.8, 12) + bore(d * 33.1))
      add('boltEnd', 'metal', cyl(d < 0 ? 12.0 : 11.5, 7, 6) + bore(d * 37.1))
      add('boltEnd', 'alloy', cyl(5.0, 1.3, 6) + bore(d * 40.5))
    }
  }
  // The arms tuck into the Atlas lower seat rails, whose centreline at
  // this station is approximately (±140, −253, 689) mm.
  joint(
    'shockUpper',
    upperShock,
    [
      [-22, -7],
      [-14, -19],
      [12, -19],
      [21, -10],
      [22, 24],
      [16, 46],
      [-16, 46],
      [-23, 23],
    ],
    [
      [-141, -253, 689],
      [-103, -253, 704],
      [-58, -253, 723],
      [-29, -253, 726],
      [29, -253, 726],
      [58, -253, 723],
      [103, -253, 704],
      [141, -253, 689],
    ],
    true,
  )
  const [, y, z] = lowerShock
  joint(
    'shockLower',
    lowerShock,
    [
      [-25, -44],
      [-24, -3],
      [-16, 13],
      [12, 13],
      [22, 1],
      [24, -23],
      [20, -44],
    ],
    [
      [-136, y - 10, z - 14],
      [-96, y - 10, z - 24],
      [-52, y - 10, z - 36],
      [-28, y - 10, z - 39],
      [28, y - 10, z - 39],
      [52, y - 10, z - 36],
      [96, y - 10, z - 24],
      [136, y - 10, z - 14],
    ],
    false,
  )
  group('body')
}
