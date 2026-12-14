// Sculta millimetres. These sockets also define the endpoints of the flexible GLB skin.
import { Vector3, CubicBezierCurve3 } from 'three'
import sharp from 'sharp'

const upper = [139, 460, 1154],
  frame = [32, 492, 941]
const lower = [127, 629, 435],
  yoke = [153, 541, 704]
const leave = [-0.8, 0.44, 0.55],
  rise = [0.54, -0.85, 0.18]
const point = (p, d) => [p[0] * d, p[1], p[2]]

export function sockets({ add, group, pts, cyl, move, axle }) {
  for (const d of [-1, 1]) {
    const attach = (name, mat, r, ...path) =>
      add(name, mat, 'tube(' + pts(path.map((p) => point(p, d))) + ',r=' + r + ',segs=8)')
    function crimp(p, axis) {
      const at = (n) => p.map((x, i) => x + n * axis[i])
      attach('ferrule', 'titanium', 7.7, at(-18), at(1))
      for (const t of [-15, -5]) attach('crimp', 'metal', 8.1, at(t), at(t + 1.8))
      attach('boot', 'rubber', 5.9, at(0), at(6))
    }
    group('steer')
    attach('banjo', 'titanium', 9, [164, 438, 1135], [156, 450, 1143])
    crimp(upper, leave)
    add('union', 'alloy', cyl(10, 8, 6) + move(d * 161, 441, 1149))
    attach(
      'loom',
      'rubber',
      4,
      [186, 410, 1116],
      [144, 432, 1110],
      [95, 437, 1114],
      [49, 432, 1108],
      [37, 423, 1066],
    )
    attach('loomClip', 'frame', 6, [88, 436, 1113], [97, 437, 1114])
    attach('guide', 'frame', 9, [126, 535, 730], [147, 553, 715])
    crimp(yoke, [0.42, -0.7, -0.62])
    group('slider')
    attach('banjo', 'metal', 9, [109, 652, 410], [117, 645, 432])
    add('union', 'titanium', cyl(10, 11, 6) + axle + move(117 * d, 650, 413))
    crimp(lower, rise)
    group('body')
    attach('manifold', 'frame', 11, [19, 447, 891], [32, 492, 913], [32, 492, 927])
    crimp(frame, [0, 0, 1])
  }
}

// Solve slack offline. The fitting axes stay fixed while a change in chord length
// moves the bend. Store the four runs in one steering-local primitive.
const axis = new Vector3(0, Math.cos(0.44), Math.sin(0.44))
const rings = 24,
  sides = 8
function shape(angle, travel) {
  const pos = [],
    normal = [],
    uv = [],
    colors = [],
    idx = []
  for (const bottom of [false, true])
    for (const d of [-1, 1]) {
      const v = ([x, y, z]) => new Vector3(d * x, z, -y)
      const local = (p) => v(p).sub(new Vector3(0, 907, -431))
      const a = local(bottom ? lower : upper),
        b = local(bottom ? yoke : frame)
      const from = v(bottom ? rise : leave).normalize()
      const to = new Vector3(0, bottom ? -1 : 1, 0)
      if (bottom) a.add(new Vector3(0, travel, travel * 0.46))
      else {
        b.applyAxisAngle(axis, -angle)
        to.applyAxisAngle(axis, -angle)
      }
      const length = bottom ? 350 : 321
      // The lower run must bow out of the fork plane under hard braking.
      // Parallel tangents at the ends can fold a long cubic back onto itself.
      if (bottom) {
        const chord = b.clone().sub(a).normalize()
        const out = new Vector3(d * 0.65, 0, 1)
        out.addScaledVector(chord, -out.dot(chord)).normalize()
        const slope = 0.12 + 0.78 * (a.distanceTo(b) / length) ** 4
        from.copy(out).addScaledVector(chord, slope)
        to.copy(out).addScaledVector(chord, -slope)
      }
      const curve = new CubicBezierCurve3(a, new Vector3(), new Vector3(), b)
      let lo = 0,
        hi = 400
      for (let j = 0; j < 17; j++) {
        const t = (lo + hi) / 2
        curve.v1.copy(a).addScaledVector(from, t)
        curve.v2.copy(b).addScaledVector(to, bottom ? t : t * 0.76)
        curve.updateArcLengths()
        if (curve.getLength() < length) lo = t
        else hi = t
      }
      if (Math.abs(curve.getLength() - length) > 0.02) throw Error('Hose out of reach')
      const start = pos.length / 3
      const u = bottom ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1)
      for (let i = 0; i <= rings; i++) {
        const center = curve.getPointAt(i / rings),
          tangent = curve.getTangentAt(i / rings)
        u.addScaledVector(tangent, -u.dot(tangent)).normalize()
        const w = new Vector3().crossVectors(tangent, u)
        for (let j = 0; j <= sides; j++) {
          const phi = (2 * Math.PI * j) / sides
          const n = u.clone().multiplyScalar(Math.cos(phi)).addScaledVector(w, Math.sin(phi))
          normal.push(...n.toArray())
          pos.push(
            ...center
              .clone()
              .addScaledVector(n, bottom ? 4.4 : 4.9)
              .multiplyScalar(0.001)
              .toArray(),
          )
          uv.push((4 * j) / sides, (length * i) / (rings * 7.6))
          const occlusion = i === 0 || i === rings ? 118 : i === 1 || i === rings - 1 ? 214 : 255
          colors.push(occlusion, occlusion, occlusion)
          if (i < rings && j < sides) {
            const k = start + i * (sides + 1) + j,
              h = k + sides + 1
            idx.push(k, k + 1, h, h, k + 1, h + 1)
          }
        }
      }
    }
  return { pos, normal, uv, colors, idx }
}

// Periodic over-under weave. Generate a small tangent normal tile once at
// export so ordinary mip filtering fades the strands at riding distance.
async function weave() {
  const size = 64,
    data = Buffer.alloc(size * size * 3)
  const height = (x, y) => {
    const a = (2 * Math.PI * (x + y)) / size,
      b = (2 * Math.PI * (x - y)) / size
    const over = (1 + Math.cos(a) * Math.cos(b)) / 2
    const strand = (t) => Math.cos(2 * t) + 0.08 * Math.cos(10 * t)
    return strand(a) * over + strand(b) * (1 - over)
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const n = new Vector3(
        height(x - 1, y) - height(x + 1, y),
        height(x, y - 1) - height(x, y + 1),
        0.94,
      ).normalize()
      n.toArray().forEach((v, j) => (data[3 * (y * size + x) + j] = Math.round((v + 1) * 127.5)))
    }
  return sharp(data, { raw: { width: size, height: size, channels: 3 } })
    .png()
    .toBuffer()
}

export async function flexLines(doc, steer) {
  const normal = doc
    .createTexture('OverUnder')
    .setMimeType('image/png')
    .setImage(await weave())
  const mat = doc
    .createMaterial('braid')
    .setBaseColorFactor([0.105, 0.122, 0.135, 1])
    .setMetallicFactor(0.72)
    .setRoughnessFactor(0.37)
    .setNormalTexture(normal)
  const buf = doc.getRoot().listBuffers()[0]
  const data = (type, arr) => doc.createAccessor('', buf).setType(type).setArray(arr)
  const vector = (arr) => data('VEC3', new Float32Array(arr))
  const base = shape(0, 0)
  const p = doc
    .createPrimitive()
    .setMaterial(mat)
    .setAttribute('POSITION', vector(base.pos))
    .setAttribute('NORMAL', vector(base.normal))
    .setAttribute('TEXCOORD_0', data('VEC2', new Float32Array(base.uv)))
    .setAttribute('COLOR_0', data('VEC3', new Uint8Array(base.colors)).setNormalized(true))
    .setIndices(data('SCALAR', new Uint16Array(base.idx)))
  const targets = {
    left: [0.47, 0],
    leftHalf: [0.235, 0],
    right: [-0.47, 0],
    rightHalf: [-0.235, 0],
    dive: [0, 78],
    diveHalf: [0, 39],
    extend: [0, -43],
    extendHalf: [0, -21.5],
  }
  for (const [name, [a, t]] of Object.entries(targets)) {
    const next = shape(a, t)
    const delta = (key) => vector(next[key].map((x, i) => x - base[key][i]))
    p.addTarget(
      doc
        .createPrimitiveTarget(name)
        .setAttribute('POSITION', delta('pos'))
        .setAttribute('NORMAL', delta('normal')),
    )
  }
  const mesh = doc
    .createMesh('hydraulics')
    .addPrimitive(p)
    .setWeights(Object.keys(targets).map(() => 0))
    .setExtras({ targetNames: Object.keys(targets) })
  steer.addChild(doc.createNode('hydraulics').setMesh(mesh))
}
