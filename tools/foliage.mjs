import fs from 'node:fs'
import sharp from 'sharp'
import { chromium } from '@playwright/test'
const fetchFile = async (url, path) => {
  if (fs.existsSync(path)) return
  const res = await fetch(url)
  if (!res.ok) throw new Error(res.status + ' ' + url)
  fs.writeFileSync(path, Buffer.from(await res.arrayBuffer()))
}
const root = '.source/'
const list = ['grass_medium_01', 'island_tree_01']
for (const name of list) {
  fs.mkdirSync(root + 'textures', { recursive: true })
  await fetchFile('https://api.polyhaven.com/files/' + name, root + name + '.json')
  const meta = JSON.parse(fs.readFileSync(root + name + '.json')),
    info = meta.gltf['1k'].gltf
  await fetchFile(info.url, root + name + '.gltf')
  await Promise.all(Object.entries(info.include).map(([p, v]) => fetchFile(v.url, root + p)))
  await fetchFile((meta.Alpha || meta.leaves_alpha)['1k'].jpg.url, root + name + '-alpha.jpg')
  console.log('Loaded', name)
}
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage()
  await page.route('**/bake.html', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><body></body>',
    }),
  )
  await page.goto('http://127.0.0.1:5180/bake.html')
  page.on('console', (msg) => console.log(msg.text()))
  for (const name of list) {
    const result = await page.evaluate(async (name) => {
      const T = await import('/node_modules/three/build/three.module.js')
      const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
      const group = (await new GLTFLoader().loadAsync('/.source/' + name + '.gltf')).scene
      console.log(group.children.map((m) => m.name).join(','))
      const blade = name.includes('grass')
      const alpha = await new T.TextureLoader().loadAsync('/.source/' + name + '-alpha.jpg')
      alpha.flipY = false
      alpha.wrapS = alpha.wrapT = T.RepeatWrapping
      const scene = new T.Scene()
      scene.add(group, new T.HemisphereLight(0xfffcef, 0x7b8590, 1.74))
      const key = new T.DirectionalLight(0xffebc6, 2.6)
      key.position.set(-4, 7, 1)
      scene.add(key)
      group.traverse((m) => {
        if (m.isMesh) {
          const mat = m.material
          if (blade || /lea(f|ve)/i.test(mat.name + ' ' + m.name)) {
            mat.alphaMap = alpha
            mat.alphaTest = 0.34
          }
          mat.side = T.DoubleSide
        }
      })
      let target = group.children.find((o) => !o.name.toLowerCase().includes('lod')) || group.children[0]
      if (blade && group.children.length > 1) group.children.forEach((o) => (o.visible = o === target))
      const box = new T.Box3().setFromObject(blade ? target : group),
        mid = box.getCenter(new T.Vector3()),
        size = box.getSize(new T.Vector3())
      console.log(size.toArray().join(','))
      const h = (size.y * 1.02) / 2,
        w = (size.x * 1.02) / 2
      const camera = new T.OrthographicCamera(-w, w, h, -h, 0.01, 200)
      camera.position.copy(mid)
      camera.position.z += 50
      camera.lookAt(mid)
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
      renderer.setSize(1800, 1800)
      renderer.render(scene, camera)
      return renderer.domElement.toDataURL()
    }, name)
    const input = Buffer.from(result.split(',')[1], 'base64')
    await sharp(input)
      .resize(name.startsWith('grass') ? 512 : 1024)
      .webp({ quality: 93 })
      .toFile('public/assets/' + name + '.webp')
    await sharp(input)
      .resize(360)
      .toFile(root + name + '.png')
  }
} finally {
  await browser.close()
}
