import fs from 'node:fs'
import { createHash } from 'node:crypto'
const open = (name, author, source, license = 'CC0-1.0', attribution = false) => ({
  file: 'assets/' + name,
  author,
  source,
  license,
  attribution,
})
const add = (name, source) =>
  open(name + '.webp', 'Rob Tuytel, Rico Cilliers', 'https://polyhaven.com/a/' + source)
const materials = fs.existsSync('.source/materials.json')
  ? JSON.parse(fs.readFileSync('.source/materials.json'))
  : JSON.parse(fs.readFileSync('public/asset-manifest.json')).filter(
      (a) =>
        a.source.startsWith('https://polyhaven.com/') &&
        !a.source.includes('fir_tree_01') &&
        !a.source.includes('cliff_side') &&
        !a.source.includes('island_tree') &&
        !a.source.includes('grass_medium') &&
        !a.source.includes('quarry_wall_02') &&
        !a.source.includes('lago_disola') &&
        !a.source.includes('alps_field'),
    )
const items = [
  ...['gneiss', 'gneiss-nor'].map((id) =>
    open(
      id + '.webp',
      'James Ray Cock, Jenelle van Heerden, Dario Barresi',
      'https://polyhaven.com/a/cliff_side',
    ),
  ),
  open(
    'agumbe.webp',
    'Mapzen / U.S. Geological Survey / NASA',
    'https://registry.opendata.aws/terrain-tiles/',
    'Adapted global terrain elevation and horizon data',
    'notices/terrain.txt',
  ),
  open(
    'spiti.webp',
    'Mapzen / U.S. Geological Survey / NASA',
    'https://registry.opendata.aws/terrain-tiles/',
    'Adapted global terrain elevation and horizon data',
    'notices/terrain.txt',
  ),
  open(
    'big-sur.webp',
    'Mapzen / U.S. Geological Survey',
    'https://registry.opendata.aws/terrain-tiles/',
    'USGS 3DEP, adapted coastal transects and horizon data',
    'notices/terrain.txt',
  ),
  open(
    'colorado.webp',
    'Mapzen / U.S. Geological Survey',
    'https://registry.opendata.aws/terrain-tiles/',
    'USGS 3DEP, adapted elevation and horizon data',
    'notices/terrain.txt',
  ),
  open(
    'massif.webp',
    'Mapzen / European Union, Copernicus EU-DEM',
    'https://registry.opendata.aws/terrain-tiles/',
    'Copernicus EU-DEM, adapted height and occlusion',
    'notices/terrain.txt',
  ),
  ...materials.sort((a, b) => a.file.localeCompare(b.file)),
  open('pavement.webp', 'AETHER', 'tools/pavement-map.mjs', 'Original project work'),
  open(
    'rider.glb',
    'Innerscene',
    'https://www.innerscene.com/tools/library/3d-parts/motorcyclist-in-sport-crouch-helmet-and-jacket-8e483cf6',
  ),
  ...['lago_disola', 'alps_field'].map((id) =>
    open(id + '.webp', 'Andreas Mischok', 'https://polyhaven.com/a/' + id),
  ),
  ...['Diffuse', 'nor_gl'].map((suffix) =>
    open('quarry-' + suffix + '.webp', 'Dimitrios Savva', 'https://polyhaven.com/a/quarry_wall_02'),
  ),
  open('fir.webp', 'Rob Tuytel, Rico Cilliers', 'https://polyhaven.com/a/fir_tree_01'),
  open('spruce.webp', 'rubberduck', 'https://opengameart.org/content/high-res-tree-textures'),
  add('grass_medium_01', 'grass_medium_01'),
  add('island_tree_01', 'island_tree_01'),
  add('bark', 'island_tree_01'),
  add('bark-nor', 'island_tree_01'),
  ...fs
    .readdirSync('models')
    .filter((f) => f.endsWith('.pipe'))
    .map((f) => open(f.replace('.pipe', '.glb'), 'AETHER', 'models/' + f, 'Original project work')),
  ...fs
    .readdirSync('models/parts')
    .filter((f) => f.endsWith('.pipe'))
    .map((f) =>
      open(
        'parts/' + f.replace('.pipe', '.glb'),
        'AETHER',
        'models/parts/' + f,
        'Original project work',
      ),
    ),
  {
    file: 'mark.svg',
    author: 'AETHER',
    source: 'public/mark.svg',
    license: 'Original project work',
    attribution: false,
  },
]
for (const item of items) {
  const b = fs.readFileSync('public/' + item.file)
  item.bytes = b.length
  item.sha256 = createHash('sha256').update(b).digest('hex')
}
const libs = [
  ['@fontsource-variable/inter', 'Inter Project Authors', 'https://github.com/rsms/inter', 'OFL-1.1'],
  ['@fontsource/barlow-condensed', 'Barlow Project Authors', 'https://github.com/jpt/barlow', 'OFL-1.1'],
  ['lucide', 'Lucide and Feather contributors', 'https://lucide.dev/license', 'ISC AND MIT'],
]
fs.mkdirSync('public/notices', { recursive: true })
for (const [name, author, source, license] of libs) {
  const notice = 'notices/' + name.split('/').at(-1) + '.txt'
  fs.copyFileSync('node_modules/' + name + '/LICENSE', 'public/' + notice)
  items.push({ bundle: name, author, source, license, attribution: notice })
}
for (const name of ['three', 'meshoptimizer', 'simplex-noise', '@dimforge/rapier3d-compat']) {
  const licenseFile = name === 'meshoptimizer' ? 'LICENSE.md' : 'LICENSE'
  fs.copyFileSync(
    'node_modules/' + name + '/' + licenseFile,
    'public/notices/' + name.split('/').at(-1) + '.txt',
  )
}
fs.writeFileSync('public/asset-manifest.json', JSON.stringify(items, null, 2) + '\n')
