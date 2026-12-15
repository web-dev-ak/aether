// Sculta-Pipe, millimetres. The road centre is the origin. Short panels
// allow the game to conform the structure to banked and curved approaches.
export function buildViaduct({ add, box, side, move, sides }) {
  function block(
    name,
    x,
    y,
    z,
    w,
    length,
    height,
    repeat = 1,
    pitch = 0,
    bevel = 0,
    material = 'stone',
  ) {
    const array = repeat > 1 ? ' | array(' + repeat + ',(0,' + pitch + ',0))' : ''
    add(name, material, box(w, length, height, bevel, 1) + move(x, y, z) + array)
  }
  // A 104 m open spandrel arch between two flanking towers.
  const arch = (s) => -2740 - 19600 * Math.pow(Math.abs(s) / 52000, 2.35)
  const soffit = (s) => arch(s) - 1540 - 1670 * Math.pow(s / 52000, 2)
  block('slab', 0, -78000, -390, 10100, 4000, 570, 40, 4000)
  block('diaphragm', 0, -76000, -1190, 7990, 510, 1030, 20, 8000)
  for (const a of sides) {
    const x = a * 3230
    for (let s = -52000; s < 52000; s += 2000) {
      const t = s + 2000
      add(
        'rib',
        'stone',
        side(
          [
            [s, soffit(s)],
            [t, soffit(t)],
            [t, arch(t)],
            [s, arch(s)],
          ],
          1770,
          x,
        ),
      )
    }
    for (let s = -44000; s <= 44000; s += 8000) {
      const low = arch(Math.abs(s) + 650) - 120
      block('spandrel', x, s, (low - 1270) / 2, 1230, 1300, -1270 - low)
      block('capital', x, s, -1800, 1480, 2180, 720)
    }
    block('girder', x, -78000, -1180, 1170, 4000, 1380, 40, 4000)
    block('fascia', a * 4810, -78000, -650, 450, 4000, 690, 40, 4000)
    block('drip', a * 5030, -78000, -235, 155, 4000, 159, 40, 4000)
    // Parapet centre meets the steel approach rails at 650 mm off the edge.
    const rail = a * 4750
    block('sill', rail, -78000, 22, 492, 4000, 269, 40, 4000)
    block('cap', rail, -78000, 927, 412, 4000, 194, 40, 4000)
    block('baluster', rail, -79600, 490, 195, 199, 690, 200, 800)
    block('post', rail, -76000, 514, 456, 478, 1100, 39, 4000)
    block('outlet', a * 5050, -72000, -730, 138, 326, 219, 10, 16000, 0, 'iron')
    for (const sign of sides) {
      const y = sign * 52000
      // The root below the spring line is extended into the local bank.
      block('tower', x, y, -18810, 2310, 4120, 36600)
      block('buttress', x + a * 1110, y, -19150, 638, 2060, 36200)
      block('spring', x, y, -23000, 3550, 6440, 5620, 1, 0, 165)
      block('shoulder', x, y, -1950, 2900, 5070, 1360)
      block('pilot', x, sign * 66000, -13980, 1850, 2230, 26400)
      block('seat', x, sign * 66000, -1960, 2430, 3560, 1580)
      block('terminal', rail, sign * 79300, 431, 646, 1400, 1284, 1, 0, 53)
      block('coping', rail, sign * 79300, 1114, 700, 1460, 142, 1, 0, 31)
      block('marker', rail, sign * 80005, 684, 202, 26, 122, 1, 0, 0, 'amber')
      block('retainingWing', rail, sign * 81750, -2330, 594, 4150, 4420)
      block('foundation', x, y, -40800, 3470, 5350, 12000)
    }
  }
  for (let s = -48000; s <= 48000; s += 8000)
    block('tie', 0, s, (arch(s) + soffit(s)) / 2, 5420, 1040, 1020)
  for (const sign of sides) {
    block('abutment', 0, sign * 78750, -4640, 10040, 2520, 8490)
    block('portal', 0, sign * 52000, -2630, 8200, 3380, 1570)
    block('strut', 0, sign * 52000, -14930, 5990, 1560, 1390)
    block('crosshead', 0, sign * 66000, -1960, 8170, 2010, 1280)
  }
}
