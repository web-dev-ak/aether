// Reproduce the measurements from the eight original PNGs in attachment order.
// Use --bundle once to package full-frame WebP copies for the offline plan.
// The game never loads these images. Reading the report needs no source folder.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = fileURLToPath(new URL('../', import.meta.url))
const folder = resolve(root, 'docs/realism')
const source = resolve(process.env.AETHER_REFERENCE_DIR || resolve(root, '..'))
const bundle = process.argv.includes('--bundle')
const studies = [
  [
    'oq506loq506loq50',
    'winter',
    [
      ['Shadowed fir', 435, 453],
      ['Packed lane', 1852, 1173],
      ['Plow bank', 2242, 938],
      ['Headlight pool', 1709, 997],
    ],
  ],
  [
    'nfno0nnfno0nnfno',
    'coast',
    [
      ['Split rock', 551, 425],
      ['Worn lane', 1640, 1034],
      ['Road glint', 1980, 1160],
      ['Sea glint', 2141, 573],
    ],
  ],
  [
    'ahwym0ahwym0ahwy',
    'bend',
    [
      ['Left waterfall', 520, 411],
      ['Damp lane', 993, 721],
      ['Reflected sky', 1667, 657],
      ['Windscreen', 1438, 810],
    ],
  ],
  [
    'ahwym0ahwym0ahwy (1)',
    'bridge',
    [
      ['Beneath arch', 780, 546],
      ['Lit rock by pier', 1060, 550],
      ['Bike shadow', 1657, 960],
      ['Lit pavement', 2083, 896],
    ],
  ],
  [
    'wen74wen74wen74w',
    'mesa',
    [
      ['Distant mesa', 1050, 498],
      ['Near cliff', 2209, 209],
      ['Dust veil', 904, 808],
      ['Cracked road', 891, 1195],
    ],
  ],
  [
    'wen74wen74wen74w (1)',
    'mist',
    [
      ['Trunk furrow', 384, 554],
      ['Forest opening', 1328, 487],
      ['Moss cap', 1945, 662],
      ['Sun patch', 1097, 842],
    ],
  ],
  [
    '6iksat6iksat6iks',
    'lake',
    [
      ['Near escarpment', 608, 556],
      ['Distant ridge', 1241, 512],
      ['Gravel bar', 1935, 690],
      ['River glint', 1910, 724],
    ],
  ],
  [
    '6iksat6iksat6iks (1)',
    'shore',
    [
      ['Cliff cut', 801, 531],
      ['Marine layer', 2142, 495],
      ['Ocean gap', 2400, 811],
      ['Sun path', 1898, 816],
    ],
  ],
]

if (bundle) await mkdir(folder, { recursive: true })
const data = []
for (const [i, [suffix, control, samples]] of studies.entries()) {
  const id = 'R' + (i + 1)
  const name = 'Gemini_Generated_Image_' + suffix + '.png'
  const png = await readFile(resolve(source, name))
  const sha256 = createHash('sha256').update(png).digest('hex')
  const { data: pixels, info } = await sharp(png)
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true })
  if (info.width !== 2688 || info.height !== 1512 || info.channels !== 3) throw Error(name)
  const points = samples.map(([label, x, y]) => {
    const levels = []
    const rgb = [[], [], []]
    for (let j = y - 16; j < y + 16; j++) {
      for (let k = x - 16; k < x + 16; k++) {
        const offset = 3 * (j * info.width + k)
        for (let c = 0; c < 3; c++) rgb[c].push(pixels[offset + c])
        levels.push(
          0.2126 * pixels[offset] + 0.7152 * pixels[offset + 1] + 0.0722 * pixels[offset + 2],
        )
      }
    }
    const median = (values) => {
      values.sort((a, b) => a - b)
      return Math.round((values[511] + values[512]) / 2)
    }
    const color = '#' + rgb.map((channel) => median(channel).toString(16).padStart(2, '0')).join('')
    return { label, x, y, tone: median(levels), color }
  })
  const preview = 'docs/realism/' + id + '.webp'
  if (bundle) await sharp(png).webp({ quality: 88, effort: 5 }).toFile(resolve(root, preview))
  data.push({ id, name, sha256, preview, baseline: 'previews/range-' + control + '.jpg', points })
  console.log(id, points.map((p) => p.label + ' ' + p.tone).join(' / '))
}
const path = resolve(folder, 'references.json')
const json = JSON.stringify(data, null, 2) + '\n'
if (bundle) await writeFile(path, json)
else if ((await readFile(path, 'utf8')).replaceAll('\r', '') !== json)
  throw Error('Reference measurements or source identities changed')
