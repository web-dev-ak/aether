import fs from 'node:fs'
import sharp from 'sharp'
fs.mkdirSync('.source', { recursive: true })
for (const [type, file] of [
  ['hdris', 'hdri'],
  ['textures', 'tex'],
]) {
  if (!fs.existsSync('.source/' + file + '.json')) {
    const result = await fetch('https://api.polyhaven.com/assets?t=' + type)
    if (!result.ok) throw new Error(result.statusText)
    fs.writeFileSync('.source/' + file + '.json', await result.text())
  }
}
const downloads = [
  ['asphalt_02', 'diff', 'asphalt'],
  ['asphalt_02', 'nor_gl', 'normal'],
  ['asphalt_02', 'rough', 'rough'],
  ['rock_face_03', 'diff', 'rock'],
  ['grass_ground', 'diff', 'grass'],
  ['gravel_ground_01', 'diff', 'gravel'],
  ['qwantani_sunset_puresky', 'hdr', 'dusk'],
  ['qwantani_noon_puresky', 'hdr', 'day'],
]
const manifest = []
await Promise.all(
  downloads.map(async ([id, kind, name]) => {
    const hdr = kind === 'hdr'
    const file = '.source/' + name + (hdr ? '.hdr' : '.jpg')
    const catalog = JSON.parse(fs.readFileSync('.source/' + (hdr ? 'hdri' : 'tex') + '.json'))
    const url = hdr
      ? 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/' + id + '_2k.hdr'
      : 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/' +
        id +
        '/' +
        id +
        '_' +
        kind +
        '_1k.jpg'
    const dst = 'assets/' + name + (hdr ? '.hdr' : '.webp')
    if (!fs.existsSync(file)) {
      const response = await fetch(url, { signal: AbortSignal.timeout(130000) })
      if (!response.ok) throw new Error(url + ' ' + response.status)
      fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()))
    }
    if (hdr) fs.copyFileSync(file, 'public/' + dst)
    else
      await sharp(file)
        .webp({ quality: 91 })
        .toFile('public/' + dst)
    manifest.push({
      file: dst,
      source: 'https://polyhaven.com/a/' + id,
      author: Object.keys(catalog[id].authors).join(', '),
      license: 'CC0-1.0',
      attribution: false,
    })
    console.log(dst)
  }),
)
fs.writeFileSync('.source/materials.json', JSON.stringify(manifest, null, 2))
