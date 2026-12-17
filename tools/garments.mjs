// Tailored layers in bike bind space, in mm. Adjacent cuts share ring coordinates
// and weight functions so stitching follows the skin through a tuck.
import { Vector3 } from 'three'
const { cos, sin, PI, abs, exp, max, min } = Math
const clamp = (v) => min(1, max(0, v))
function fade(x, a, b) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
function profile(rows, t) {
  let i = 1
  while (i < rows.length - 1 && t > rows[i][0]) i++
  const a = rows[i - 1],
    b = rows[i]
  const s = clamp((t - a[0]) / (b[0] - a[0]))
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * s)
}
const ridge = (d, w) => exp((-d * d) / (w * w))
const mix = (a, b, t) => ({ [a]: 1 - t, [b]: t })
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

// Baked displacements in mm, applied before skinning. The two wave shapes are
// in quadrature so the crease travels along the cloth instead of pulsing.
export const fabricModes = ['Pressure', 'RippleCos', 'RippleSin', 'Inertia']
const moves = new Set(['Jacket', 'Bicep', 'Yoke', 'Hood', 'Hem', 'SleeveCuff'])
function displaced(name, t, a, point, mode) {
  const out = point.clone()
  const side = Math.sign(point.x)
  let pressure, ripple, phase, inertia
  if (name === 'Bicep' || name === 'SleeveCuff') {
    const cuff = name === 'SleeveCuff'
    const weight = cuff
      ? fade(t, 135, 220) * fade(t, 251, 228)
      : fade(t, 78, 119) * fade(t, 200, 163)
    pressure = (cuff ? 2.5 : 2.8) * weight
    ripple = (cuff ? 1.8 : 2) * weight
    phase = t * (cuff ? 0.077 : 0.071) + 2.7 * sin(a) + side * 1.3
    inertia = 2.2 * weight
    const value = [pressure, ripple * cos(phase), ripple * sin(phase), inertia][mode]
    out.x += side * cos(a) * value
    if (cuff) {
      out.y += sin(a) * value
      out.z += value * 0.65
    } else {
      out.z += (sin(a) + 0.48) * value
      out.y += value * 0.36
    }
  } else {
    const hood = name === 'Hood',
      hem = name === 'Hem',
      yoke = name === 'Yoke'
    const loose = hood
      ? fade(t, 0, 72)
      : hem
        ? fade(t, 0, 40)
        : yoke
          ? sin(t * PI)
          : fade(t, 51, 103) * fade(t, 333, 248)
    const free = loose * (1 - fade(abs(a), 0.81, hood ? 1.22 : 1.39))
    pressure = (hood ? 10 : hem ? 6 : yoke ? 3 : 7) * free
    ripple = (hood ? 5 : hem ? 3 : yoke ? 1.8 : 3.5) * free
    phase = a * 3.7 + sin(4 * a) + t * (yoke ? 2.6 : hood ? 0.046 : 0.059)
    inertia = (hood ? 10 : hem ? 4 : 3) * free
    const value = [pressure, ripple * cos(phase), ripple * sin(phase), inertia][mode]
    out.y += value * (mode === 3 ? 0.92 : 0.48)
    out.z += value * (mode === 3 ? 0.33 : 0.86)
    out.x += value * 0.5 * sin(a)
  }
  return out
}

export function garments(world, index) {
  const bins = {}
  // Analytic cut coordinates double as deformation-stable texture coordinates.
  // Duplicate the UV seam but share its tangent and normal on both edges.
  function panel(name, rows, sides, sample, weights, arc = [-PI, PI]) {
    const bin = (bins[name] ??= { p: [], n: [], i: [], w: [], j: [], uv: [] })
    const start = bin.p.length / 3
    const angles = steps(arc[0], arc[1], sides)
    const grid = rows.map((t) => angles.map((a) => new Vector3(...sample(t, a))))
    const middle = Math.floor(rows.length / 2)
    const full = arc[1] - arc[0] > 6.28
    const normal = (i, k, surface = grid) => {
      const row = surface[i]
      const u = row[k === sides ? (full ? 1 : k) : k + 1]
        .clone()
        .sub(row[k === 0 ? (full ? sides - 1 : k) : k - 1])
      const v = surface[min(i + 1, rows.length - 1)][k].clone().sub(surface[max(0, i - 1)][k])
      return u.cross(v).normalize()
    }
    const k = Math.floor(sides / 2)
    const radial = grid[middle][k]
      .clone()
      .multiplyScalar(2)
      .sub(grid[middle][0])
      .sub(grid[middle][sides])
    const sign = normal(middle, k).dot(radial) < 0 ? -1 : 1
    if (moves.has(name)) {
      const targets = (bin.targets ??= fabricModes.map(() => ({ p: [], n: [] })))
      for (const [mode, target] of targets.entries()) {
        const shape = grid.map((row, i) =>
          row.map((p, j) => displaced(name, rows[i], angles[j], p, mode)),
        )
        for (let i = 0; i < rows.length; i++)
          for (let j = 0; j <= sides; j++) {
            const offset = shape[i][j].clone().sub(grid[i][j])
            target.p.push(...offset.toArray().map((v) => Math.round(v * 100) * 0.00001))
          }
        // Compute the normal changes from the actual displaced triangles.
        for (let i = 0; i < rows.length; i++)
          for (let j = 0; j <= sides; j++) {
            const offset = normal(i, j, shape).sub(normal(i, j)).multiplyScalar(sign)
            target.n.push(...offset.toArray().map((v) => Math.round(v * 1000) * 0.001))
          }
      }
    }
    for (let i = 0; i < rows.length; i++)
      for (let j = 0; j <= sides; j++) {
        const point = grid[i][j]
        bin.p.push(...point.clone().multiplyScalar(0.001).toArray())
        bin.n.push(...normal(i, j).multiplyScalar(sign).toArray())
        bin.uv.push(angles[j], rows[i] * 0.001)
        const map = weights(rows[i], angles[j], point)
        const pairs = Object.entries(map).filter(([, w]) => w > 0)
        if (!pairs.length || pairs.length > 4) throw Error('Invalid garment binding')
        for (let b = 0; b < 4; b++) {
          const [joint, weight] = pairs[b] ?? ['Pelvis', 0]
          if (index[joint] === undefined) throw Error('Missing joint ' + joint)
          bin.w.push(weight)
          bin.j.push(index[joint])
        }
        if (i && j) {
          const d = start + i * (sides + 1) + j,
            c = d - 1,
            b = d - sides - 1,
            a = b - 1
          if (sign > 0) bin.i.push(a, b, c, b, d, c)
          else bin.i.push(a, c, b, b, c, d)
        }
      }
  }
  // Scooped tail, cinched waist, room over the shoulder blades, tapered collar.
  const cut = [
    [-117, 70, 43],
    [-103, 145, 102],
    [-86, 177, 134],
    [-65, 181, 146],
    [-30, 181, 150],
    [6, 177, 150],
    [48, 168, 140],
    [93, 164, 126],
    [146, 164, 117],
    [202, 171, 121],
    [281, 190, 132],
    [338, 211, 137],
    [380, 215, 134],
    [417, 201, 123],
    [447, 166, 105],
    [468, 120, 84],
    [494, 91, 67],
    [515, 50, 39],
    [526, 7, 6],
  ]
  const torso = (t) => {
    const base = fade(t, 5, 169),
      chest = fade(t, 167, 365)
    return {
      Pelvis: 1 - base,
      Lumbar: base * (1 - chest),
      Thorax: base * chest,
    }
  }
  function jacket(t, a, pad = 0) {
    const [w, r] = profile(cut, t)
    const back = cos(a),
      side = sin(a),
      outer = abs(side)
    // Cloth bunches at the waistband, blades and underarm, with broad quiet panels between.
    const fold = t + 18 * sin(a * 3 + t * 0.018) + 11 * cos(a * 5 - 0.02 * t)
    const crease = (x, d) => ridge(x - 6, d) - 0.9 * ridge(x + 3, d * 0.78)
    const ripples =
      (4.7 * crease(fold - 82, 9) +
        3.8 * crease(fold - 123, 7) +
        3.5 * crease(t - 185 - 27 * sin(4 * a), 11) +
        4.8 * crease(t - 257 + 36 * sin(a * 2.3), 14)) *
      (0.35 + 0.65 * outer)
    const yoke = 338 + 31 * outer
    const toe = fade(t, 160, -65)
    const thickness =
      pad +
      ripples +
      2.1 * ridge(t - yoke, 5) +
      3.5 * ridge(t - 23, 6) +
      2.4 * sin(9 * a + t * 0.035) * ridge(t - 140, 98) +
      1.8 * cos(7 * a - t * 0.022) * ridge(t - 330, 85)
    const x = (w + thickness) * side
    const depth = (r + thickness) * back
    const h = t - 17 * back * toe
    const cover = fade(t, 185, 5) * fade(t, -45, 3)
    const hem = fade(t, 2, -35)
    return [
      x * (1 - 0.15 * hem) + side * 22 * cover,
      919 + 0.615 * h + 0.789 * depth - 49 * toe * back,
      255 - 0.789 * h + 0.615 * depth + 13 * toe + 60 * cover * max(back, 0) - 25 * hem,
    ]
  }
  panel('Jacket', steps(-117, 526, 86), 56, jacket, torso)
  // Folded touring hood. The upper seam is sewn into the collar. The rolled
  // lower edge hangs over the yoke and can lift independently of the helmet.
  panel(
    'Hood',
    steps(0, 100, 26),
    42,
    (t, a) => {
      const centre = cos(a * 1.27)
      const height = 449 - t * (0.39 + 1.01 * centre) + 4 * sin(a * 4)
      const arc = a * (0.78 + 0.15 * fade(t, 0, 49) - 0.14 * fade(t, 80, 100))
      const curl = 6 * ridge(t - 89, 5) + 2 * ridge(t - 98, 2)
      const fold =
        9 * sin(8 * a + t * 0.045) * ridge(t - 61, 39) +
        5 * cos(17 * a - t * 0.084) * ridge(t - 77, 21)
      const depth = 2 + fade(t, 0, 24) * (14 + 8 * centre + 10 * ridge(t - 72, 19) + curl + fold)
      const p = jacket(height, arc, depth * fade(abs(a), 1.22, 0.82))
      p[1] -= 27 * fade(t, 20, 99) * centre
      return p
    },
    () => ({ Thorax: 1 }),
    [-1.22, 1.22],
  )
  // Overlapping rain skirt below the kidney belt.
  panel(
    'Hem',
    steps(0, 46, 13),
    40,
    (t, a) => {
      const [x, y, z] = jacket(9, a)
      const bulge = t * 0.2 + 3 * ridge(t - 40, 3) + 2 * sin(a * 9 + 0.11 * t)
      return [x + sin(a) * bulge, y - t * (0.97 - 0.42 * abs(sin(a))), z + cos(a) * bulge]
    },
    () => ({ Pelvis: 1 }),
    [-1.43, 1.43],
  )
  // Folded waist band with a separate leather adjustment strap.
  panel(
    'Waist',
    [-4, 1, 4, 9, 18, 28, 34, 38, 40, 43],
    48,
    (t, a) => jacket(t, a, 2 + 6 * fade(t, -4, 3) * fade(t, 43, 37)),
    torso,
  )
  // Reinforced seat insert. Contact patch sits 130 mm below the pelvis and
  // stays on the saddle when either leg swings out during a stop.
  const gusset = [
    [-133, 53, 28],
    [-131, 95, 72],
    [-126, 122, 88],
    [-109, 151, 110],
    [-84, 173, 125],
    [-60, 185, 137],
    [-25, 192, 144],
    [15, 187, 141],
    [44, 179, 132],
    [77, 149, 110],
    [110, 95, 83],
    [130, 10, 9],
  ]
  panel(
    'SeatPanel',
    steps(-133, 130, 31),
    42,
    (t, a) => {
      const [w, r] = profile(gusset, t)
      const fold = 0.8 * sin(7 * a + t * 0.1) * ridge(t - 22, 31)
      return [(w + fold) * sin(a), 919 + t, 271 + (r + fold) * cos(a)]
    },
    () => ({ Pelvis: 1 }),
  )
  for (const side of [-1, 1]) {
    const letter = side < 0 ? 'L' : 'R',
      humerus = 'Arm' + letter,
      forearm = 'Elbow' + letter
    const flip = (from, to) => (side > 0 ? [from, to] : [-to, -from])
    // Articulated side of the trousers, from hip pocket to the knee guard.
    const leg = [
      [-69, 1, 1, 1],
      [-55, 33, 21, 31],
      [-32, 72, 39, 58],
      [8, 103, 67, 86],
      [76, 116, 91, 102],
      [130, 118, 94, 105],
      [204, 111, 85, 96],
      [264, 105, 79, 86],
      [320, 91, 73, 74],
      [358, 52, 49, 52],
      [381, 29, 25, 29],
    ]
    function thigh(t, a, pad = 0) {
      const [w, r, h] = profile(leg, t)
      const bend = 3.2 * ridge(t - 281, 48) * cos(0.198 * t + 3 * sin(a))
      return [
        side * (107 + 0.44 * t + (w + bend + pad) * cos(a)),
        922 - 0.075 * t + (sin(a) > 0 ? r : h) * sin(a) + pad * sin(a),
        294 - t + 0.36 * (w + bend) * cos(a),
      ]
    }
    const trouserWeights = (t) =>
      t < 60
        ? mix('Pelvis', 'Thigh' + letter, fade(t, -54, 60))
        : mix('Thigh' + letter, 'Knee' + letter, 0.47 * fade(t, 284, 383))
    panel('Thigh', steps(-69, 381, 44), 26, thigh, trouserWeights)
    // Bridge the welded knee and forearm region removed from the donor scan.
    // Sweep perpendicular to the shin, t increasing from kneecap to ankle.
    const shin = [
      [0, 52, 52],
      [35, 72, 75],
      [83, 83, 81],
      [136, 78, 77],
      [179, 70, 72],
      [245, 58, 63],
      [277, 40, 51],
    ]
    panel(
      'Shin',
      steps(0, 277, 29),
      24,
      (t, a) => {
        const [w, h] = profile(shin, t)
        const rib = 3.6 * ridge(t - 145, 38) * cos(t * 0.4)
        return [
          side * (266 - 0.098 * t + (w + rib) * cos(a)),
          901 - 0.757 * t + 0.653 * (h + rib) * sin(a),
          -46 + 0.653 * t + 0.757 * (h + rib) * sin(a),
        ]
      },
      (t) => mix('Thigh' + letter, 'Knee' + letter, 0.6 + 0.4 * fade(t, 0, 70)),
    )
    // Taper the boot shaft onto the scan. End the flexible bellows above
    // the ankle so they don't follow the sole as the foot works the pedal.
    const gaiter = [
      [178, 59, 55],
      [186, 80, 80],
      [191, 81, 82],
      [197, 77, 79],
      [237, 76, 79],
      [286, 72, 76],
      [321, 64, 71],
      [362, 57, 65],
      [394, 57, 64],
      [422, 54, 55],
      [443, 39, 42],
      [456, 22, 29],
    ]
    const bootRig = (t) => mix('Knee' + letter, 'Ankle' + letter, fade(t, 310, 411))
    function boot(t, a, pad = 0) {
      const [w, h] = profile(gaiter, t)
      const folds = 3.4 * cos(t * 0.51) * ridge(t - 342, 35) + pad
      const d = (h + folds) * sin(a)
      return [
        side * (266 - 0.098 * t + (w + folds) * cos(a)),
        901 - 0.757 * t + 0.653 * d,
        -46 + 0.653 * t + 0.757 * d,
      ]
    }
    panel('Gaiter', steps(178, 456, 46), 22, boot, bootRig)
    for (const from of [209, 280]) {
      panel(
        'Fasten',
        [0, 2, 6, 11, 18, 22, 24].map((u) => u + from),
        24,
        (t, a) => boot(t, a, 1 + 4 * fade(t, from, from + 3) * fade(t, from + 24, from + 21)),
        bootRig,
      )
      panel(
        'Buckle',
        steps(from - 3, from + 27, 6),
        8,
        (t, a) => boot(t, a, 7 + 4 * fade(t, from - 3, from + 2) * fade(t, from + 27, from + 23)),
        bootRig,
        [-0.5, 0.12],
      )
    }
    panel(
      'Fasten',
      [0, 2, 4, 6, 9, 10],
      20,
      (t, a) => {
        const r = 31 - 0.8 * t
        return [side * (276 + t), 589 + r * sin(a), 222 + r * cos(a)]
      },
      () => ({ ['Ankle' + letter]: 1 }),
    )
    panel(
      'Buckle',
      [0, 1, 3, 4, 6],
      18,
      (t, a) => {
        const r = t <= 4 ? 24 - 1.5 * t : 1
        return [side * (285 + t), 589 + r * sin(a), 222 + r * cos(a)]
      },
      () => ({ ['Ankle' + letter]: 1 }),
    )
    panel(
      'Pocket',
      steps(66, 211, 18),
      16,
      (t, a) => {
        const u = (t - 66) / 145
        return thigh(t, a + 0.15, 1 + 6 * fade(u, 0, 0.09) * fade(u, 1, 0.91) * cos(1.6 * a))
      },
      trouserWeights,
      [-0.76, 0.76],
    )
    panel(
      'Tab',
      [4, 7, 10, 18, 24, 30, 33, 36],
      15,
      (t, a) => jacket(t, a, 7 + 5 * fade(t, 4, 10) * fade(t, 36, 30)),
      torso,
      flip(0.61, 1.66),
    )
    panel(
      'Yoke',
      steps(0, 1, 9),
      18,
      (u, a) => {
        const t = 337 + 32 * abs(sin(a)) + u * 45
        return jacket(t, a, 1 + 4 * sin(u * PI))
      },
      (_, a) => torso(355 + 32 * abs(sin(a))),
      flip(0.013, 1.18),
    )
    const arm = (t) => {
      const lift = fade(t, 14, -57),
        elbow = fade(t, 211, 304) * 0.48
      return {
        ['Clavicle' + letter]: lift,
        [humerus]: 1 - lift - elbow,
        [forearm]: elbow,
      }
    }
    const upper = [
      [-65, 18, 17],
      [-54, 51, 49],
      [-35, 71, 68],
      [-7, 82, 80],
      [31, 84, 82],
      [75, 79, 78],
      [133, 72, 70],
      [183, 67, 67],
      [231, 60, 63],
      [265, 61, 62],
      [292, 49, 53],
      [315, 28, 29],
      [323, 4, 4],
    ]
    function sleeve(t, a, pad = 0) {
      const [w, r] = profile(upper, t)
      const q = t + 12 * cos(3 * a) + 7 * sin(t * 0.036 + a * 5)
      const fold =
        3.5 * sin(q * 0.24) * ridge(q - 197, 60) + 2.6 * sin(q * 0.133) * ridge(q - 132, 62)
      const lift = fold + pad + 2.2 * ridge(t - 111 - 12 * cos(a), 6)
      return [side * (209 + 0.085 * t + (w + lift) * cos(a)), 1174 - t, -82 + (r + lift) * sin(a)]
    }
    panel('Bicep', steps(-65, 323, 49), 28, sleeve, arm)
    // Loose sleeve over the forearm, pinned above the wrist guard.
    panel(
      'SleeveCuff',
      steps(132, 249, 28),
      24,
      (t, a) => {
        const gather = fade(t, 132, 159) * fade(t, 249, 231)
        const radius =
          60 -
          0.106 * (t - 132) +
          gather *
            (3 + 3.1 * sin(t * 0.183 + 2 * cos(3 * a)) + 3.3 * ridge(t - 224 + 5 * sin(4 * a), 6))
        return [side * (230 - 0.095 * (t - 132) + radius * cos(a)), 905 + (radius - 4) * sin(a), -t]
      },
      (t) => mix(forearm, 'Wrist' + letter, fade(t, 221, 325)),
    )
    panel(
      'Guard',
      steps(-43, 78, 16),
      14,
      (t, a) => {
        const u = (t + 43) / 121
        return sleeve(
          t,
          a * (0.54 + 0.48 * sin(PI * u)),
          2 + 10 * sin(PI * u) ** 0.5 * cos(a * 1.41),
        )
      },
      arm,
      [-1, 1],
    )
    // Elbow overlays cover the turn into the forearm under a deep tuck.
    panel(
      'Guard',
      steps(204, 295, 18),
      14,
      (t, a) => {
        const u = (t - 204) / 91
        const taper = 0.48 + 0.52 * Math.sqrt(sin(u * PI))
        const angle = a * taper + 0.35,
          radius = 60 + 17 * sin(u * PI) ** 0.6
        return [side * (209 + 0.085 * t + radius * cos(angle)), 1174 - t, -82 + radius * sin(angle)]
      },
      arm,
      [-0.87, 0.87],
    )
    hands(panel, world, side, letter)
  }
  return bins
}

// Hand axes at rest are parallel to the grip, dorsal and back toward the wrist.
// The first two fingers have separate knuckle and middle joints on each hand.
function hands(panel, world, side, letter) {
  const palm = 'Palm' + letter,
    wrist = 'Wrist' + letter
  const [cx, cy, cz] = world[palm].map((x) => x * 1000)
  const local = (x, y, z) => [cx + side * x, cy + y, cz + z]
  const hand = (t) => mix(wrist, palm, fade(t, -66, -12))
  const glove = [
    [-100, 18, 17, -4, 13],
    [-86, 34, 29, -2, 10],
    [-66, 38, 29, 5, 8],
    [-46, 41, 26, 12, 6],
    [-29, 44, 22, 19, 4],
    [-14, 47, 19, 28, 1],
    [0, 49, 16, 35, 0],
    [14, 46, 13, 35, 0],
    [24, 41, 7, 33, 0],
    [31, 33, 2, 32, 0],
  ]
  // Individual metacarpal rises follow a one-piece leather shell.
  const knuckles = [
    [-34, 5, 15, 4.5],
    [-11.5, 8, 16, 5.4],
    [11, 4, 14, 4.1],
    [33.5, 0, 12, 3.2],
  ]
  function shell(t, a, extra = 0) {
    const [w, r, h, x] = profile(glove, t)
    const xx = x + (w + extra) * sin(a),
      dorsal = max(0, cos(a))
    let arch = 0
    for (const [k, z, span, rise] of knuckles)
      arch += ridge(xx - k, 8.7) * ridge(t - z + 9, span) * rise * dorsal
    const thumbSaddle = cos(a) < 0 ? ridge(xx + 21, 19) * ridge(t + 28, 20) * 2.1 : 0
    return local(xx, h + (r + extra) * cos(a) + arch - thumbSaddle, -t)
  }
  panel('GloveHide', steps(-100, 31, 28), 28, shell, hand)
  // Finished leather gauntlet and narrow stitched welts over the dorsal wrap.
  panel(
    'GlovePad',
    steps(-92, -62, 8),
    18,
    (t, a) => shell(t, a, 0.55 + 1.2 * sin((PI * (t + 92)) / 30) + 1.2 * ridge(t + 88, 2.4)),
    hand,
  )
  panel(
    'GlovePad',
    steps(-58, -19, 9),
    14,
    (t, a) => shell(t, a, 0.45 + 1.85 * cos(a * 1.14) * sin((PI * (t + 58)) / 39)),
    hand,
    [-1.05, 1.05],
  )
  for (const edge of [-1, 1])
    panel(
      'GlovePad',
      steps(-53, 14, 14),
      4,
      (t, a) =>
        shell(t, edge * (0.91 + 0.09 * sin(t * 0.083)) + a * 0.024, 0.78 + 0.33 * cos(a * PI)),
      hand,
      [-0.5, 0.5],
    )
  for (let i = 0; i < 4; i++) {
    const x = -34 + i * 22.5,
      reach = i < 2
    const base = (i === 0 ? 'Index' : 'Middle') + letter
    const rig = (t) => (reach ? mix(base, base + 'Tip', fade(t, 36, 55)) : { [palm]: 1 })
    const [knuckleX, knuckleZ, span, rise] = knuckles[i]
    const pad = (t, a) => {
      const ridgeY = rise * Math.sqrt(max(0, 1 - ((t - knuckleZ) / span) ** 2))
      const width = i === 3 ? 9.7 : 10.6
      return local(
        knuckleX + width * sin(a),
        43.8 + (3.1 + ridgeY) * cos(a) - max(0, t - 8) * 0.26,
        -t,
      )
    }
    panel(
      'GlovePad',
      steps(knuckleZ - span, knuckleZ + span, 8),
      10,
      pad,
      () => ({ [palm]: 1 }),
      [-1.24, 1.24],
    )
    function finger(t, a, extra = 0) {
      const r =
        (i === 3 ? 9.8 : 11.25) *
        (0.93 + 0.07 * cos(t * 0.15)) *
        (1 - (0.15 * t) / 96) *
        Math.sqrt(max(0.01, 1 - (max(0, t - (reach ? 84 : i === 2 ? 79 : 72)) / 10) ** 2))
      if (reach)
        return local(
          x + (r + extra) * sin(a),
          34 + (r + extra) * cos(a) - max(0, t - 75) ** 2 * 0.029,
          -16 - t,
        )
      const phi = (t + 1) / 28
      return local(
        x + (r + extra) * sin(a),
        (31 + (r + extra) * cos(a)) * cos(phi),
        -(31 + (r + extra) * cos(a)) * sin(phi),
      )
    }
    const tip = reach ? (i === 0 ? 93 : 94) : i === 2 ? 89 : 82
    panel('GloveHide', steps(-7, tip, 21), 12, finger, rig)
    for (const u of [7, 44]) {
      panel(
        'GlovePad',
        steps(u, u + 18, 5),
        7,
        (t, a) => finger(t, a, 1.75 * sin(((t - u) * PI) / 18) + 0.42),
        rig,
        [-1.13, 1.13],
      )
    }
  }
  // Opposing thumb hooks around the underside of the grip.
  panel(
    'GloveHide',
    steps(0, 1, 19),
    14,
    (t, a) => {
      const r = (17.6 - 7.2 * t) * Math.sqrt(max(0.01, 1 - (max(0, t - 0.86) / 0.14) ** 2))
      const phi = t * 2.19
      return local(
        -29 - 12 * sin(PI * t) + r * sin(a),
        -(34 + r * cos(a)) * sin(phi) + 6,
        (34 + r * cos(a)) * cos(phi) + 13 * (1 - t),
      )
    },
    () => ({ [palm]: 1 }),
  )
}
