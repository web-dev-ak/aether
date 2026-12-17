// Synthetic masked wheels against a depth-offset receiver. Exercises the exact
// WebGL Film class, not a replica of the shader or a full-game Atlas capture.
import * as T from 'three'
import { Film as Before } from '/src/outline-release-film.ts'
import { Film as After } from '../src/film'
import { defaults } from '../src/config'
import type { Atmosphere } from '../src/atmosphere'
const defaultBlur = defaults.blur
const w = 640,
  h = 360
const renderer = new T.WebGLRenderer({
  antialias: false,
  preserveDrawingBuffer: true,
})
renderer.setSize(w, h)
renderer.setClearColor(0x798178)
document.body.append(renderer.domElement)
const cam = new T.PerspectiveCamera(47, w / h, 0.04, 1200)
cam.updateMatrixWorld()
const atm = {
  wet: 0,
  clouds: 0,
  u: { daylight: { value: 0 }, highSun: { value: 0 } },
  sun: new T.Vector3(0, 1, 0),
  world: { writeRoadMask: { value: 0 }, leafPass: { value: 0 } },
} as Atmosphere
const scene = new T.Scene()
const mat = (c: number, a: number) =>
  new T.ShaderMaterial({
    uniforms: { a: { value: a }, rgb: { value: new T.Color(c) } },
    vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      uniform float a; uniform vec3 rgb;
      void main(){
        gl_FragColor=vec4(rgb,a);
        #include <colorspace_fragment>
      }
    `,
    toneMapped: false,
  })
function add(
  shape: T.BufferGeometry,
  c: number,
  a: number,
  x: number,
  y: number,
  z: number,
  parent: T.Object3D = scene,
) {
  const m = new T.Mesh(shape, mat(c, a))
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
add(new T.PlaneGeometry(20, 10), 0x7a8173, 0.92, 0, 0, -3.29)
const vehicle = new T.Group()
scene.add(vehicle)
const wheels = []
for (const i of [0, 1]) {
  const x = i ? 0.69 : -0.69
  const wheel = add(
    new T.TorusGeometry(0.312, 0.047, 22, 92),
    0x252629,
    5 + i,
    x,
    -0.22,
    -3.0,
    vehicle,
  )
  const axle = new T.Object3D()
  axle.position.copy(wheel.position)
  axle.rotation.y = Math.PI / 2
  vehicle.add(axle)
  wheels.push(axle)
  add(new T.TorusGeometry(0.26, 0.017, 12, 76), 0x57595b, 5 + i, x, -0.22, -3.003, vehicle)
  add(new T.SphereGeometry(0.069, 16, 12), 0x555757, 5 + i, x, -0.22, -3.0, vehicle)
  for (let j = 0; j < 9; j++) {
    const angle = (j * Math.PI * 2) / 9
    const spoke = add(
      new T.BoxGeometry(0.022, 0.262, 0.018),
      0x626568,
      5 + i,
      x - Math.sin(angle) * 0.131,
      -0.22 + Math.cos(angle) * 0.131,
      -3.015,
      vehicle,
    )
    spoke.rotation.z = angle
  }
}
add(new T.CapsuleGeometry(0.15, 0.53, 8, 16), 0x3e5449, 2, 0, 0.11, -3.0, vehicle).rotation.z =
  -1.55
add(new T.BoxGeometry(0.06, 0.53, 0.073), 0x505457, 2, 0.57, 0.035, -3.04, vehicle).rotation.z =
  0.45
add(new T.BoxGeometry(0.51, 0.08, 0.1), 0x494f51, 2, -0.45, -0.15, -3.04, vehicle).rotation.z = 0.27
add(new T.BoxGeometry(0.099, 0.34, 0.095), 0x565451, 2, 0.17, -0.02, -3.03, vehicle)
const c = {
  ...defaults,
  quality: 2,
  film: true,
  dynamic: false,
  reducedMotion: false,
  blur: defaultBlur,
  camera: 1,
}
const oldFilm = new Before(renderer, c),
  newFilm = new After(renderer, c)
if (!oldFilm.available || !newFilm.available) throw new Error('HDR WebGL unavailable')
const pixels = () => {
  const gl = renderer.getContext(),
    p = new Uint8Array(w * h * 4)
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p)
  return p
}
const image = (p: Uint8Array) => {
  const scratch = document.createElement('canvas')
  scratch.width = w
  scratch.height = h
  const c = scratch.getContext('2d')!,
    d = c.createImageData(w, h)
  for (let y = 0; y < h; y++)
    d.data.set(p.subarray((h - y - 1) * w * 4, (h - y) * w * 4), y * w * 4)
  c.putImageData(d, 0, 0)
  return scratch.toDataURL('image/png')
}
const draw = (film: Before | After) => {
  film.exposure = 1
  film.draw(scene, cam, atm, 1 / 60, 3, 0, 0, new T.Quaternion(), 0)
  return pixels()
}
const run = (film: Before | After, setting: boolean, blur: number) => {
  c.film = setting
  c.blur = blur
  vehicle.visible = false
  const bg = draw(film)
  vehicle.visible = true
  const all = draw(film)
  return { bg, all }
}
const old = run(oldFilm, true, 0),
  stock = run(oldFilm, true, defaultBlur),
  next = run(newFilm, true, 0),
  raw = run(oldFilm, false, 0)
const full = vehicle.children
  .filter((o) => o instanceof T.Mesh)
  .map((o) => (o as T.Mesh).material as T.ShaderMaterial)
const saved = full.map((x) => x.uniforms.a.value)
full.forEach((x) => (x.uniforms.a.value = 1))
const unclassified = run(newFilm, true, 0)
full.forEach((x, i) => (x.uniforms.a.value = saved[i]))
const lum = (p: Uint8Array, i: number) => (p[i] + p[i + 1] + p[i + 2]) / 3
const mask = new Uint8Array(w * h)
for (let i = 0; i < mask.length; i++)
  mask[i] = Number(Math.abs(lum(raw.all, i * 4) - lum(raw.bg, i * 4)) > 5)
function orbit(film: Before | After, blur: number) {
  c.film = true
  c.blur = blur
  const sample = (visible: boolean) => {
    vehicle.visible = visible
    cam.position.x = -0.26
    cam.lookAt(0, 0, -3)
    film.exposure = 1
    film.draw(scene, cam, atm, 1 / 60, 3, 0, 15, new T.Quaternion(), 0)
    cam.position.x = 0
    cam.lookAt(0, 0, -3)
    film.exposure = 1
    film.draw(
      scene,
      cam,
      atm,
      1 / 60,
      3,
      0,
      15,
      new T.Quaternion(),
      0,
      visible ? { front: wheels[0], rear: wheels[1], wheelF: 15, wheelR: 15 } : undefined,
    )
    return pixels()
  }
  const bg = sample(false),
    all = sample(true)
  return {
    bg,
    all,
    shutter: film.uniforms.shutter.value,
    axleSweep: film.uniforms.frontHub.value.w,
  }
}
const movingOld = orbit(oldFilm, defaultBlur),
  movingNew = orbit(newFilm, defaultBlur),
  movingOff = orbit(newFilm, 0)
// Replay a moving road receiver containing a shadow whose pixels are
// deliberately tagged as road. A silhouette mask alone cannot protect it.
const projectShadow = add(new T.CircleGeometry(.13, 64), 0x343b36, .92, .69, -.55, -3.288)
projectShadow.scale.y = .47
function shadowOrbit(film: Before | After, blur: number) {
  c.film = true
  c.blur = blur
  vehicle.visible = false
  cam.position.x = -.26
  cam.lookAt(0, 0, -3)
  film.exposure=1
  film.draw(scene, cam, atm, 1/60, 3, 0, 15, new T.Quaternion(), 0)
  cam.position.x = 0
  cam.lookAt(0, 0, -3)
  film.exposure=1
  film.draw(scene, cam, atm, 1/60, 3, 0, 15, new T.Quaternion(), 0,
    { front: wheels[0], rear: wheels[1], wheelF: 15, wheelR: 15 })
  return pixels()
}
const shadowStill = shadowOrbit(oldFilm, 0)
const shadowBefore = shadowOrbit(oldFilm, defaultBlur)
const shadowAfter = shadowOrbit(newFilm, defaultBlur)
scene.remove(projectShadow)
vehicle.visible = true
const shadowChanges = (p: Uint8Array) => p.reduce((count, value, i) =>
  count + Number(i%4===0 && (
    Math.abs(value-shadowStill[i]) > 1 ||
    Math.abs(p[i+1]-shadowStill[i+1]) > 1 ||
    Math.abs(p[i+2]-shadowStill[i+2]) > 1
  )), 0)
function measure(data: ReturnType<typeof run>) {
  let affected = 0,
    maxDarkening = 0,
    mean = 0,
    deep = 0,
    exterior = 0
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) continue
    const gap = lum(data.bg, 4 * i) - lum(data.all, 4 * i)
    if (gap <= 1) continue
    affected++
    mean += gap
    maxDarkening = Math.max(maxDarkening, gap)
    const x = i % w,
      y = Math.floor(i / w)
    let touch = false
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = -2; dy <= 2; dy++) if (mask[(y + dy) * w + x + dx]) touch = true
    if (!touch) deep++
    // The inner radial aperture may legitimately receive intermittent passing spokes.
    const throughWheel = [-0.69, 0.69].some((cx) => {
      const center = new T.Vector3(cx, -0.22, -3).project(cam)
      const inner = new T.Vector3(cx + 0.267, -0.22, -3).project(cam)
      return (
        Math.hypot(x + 0.5 - (center.x * 0.5 + 0.5) * w, y + 0.5 - (center.y * 0.5 + 0.5) * h) <
        (inner.x - center.x) * 0.5 * w + 1
      )
    })
    if (!throughWheel) exterior++
  }
  return {
    affected,
    maxDarkening,
    mean: affected ? mean / affected : 0,
    overTwoPixels: deep,
    exteriorOutsideSpokeApertures: exterior,
  }
}
function showDiff(data: ReturnType<typeof run>) {
  const out = new Uint8Array(data.bg.length)
  for (let i = 0; i < mask.length; i++) {
    const j = i * 4,
      gap = lum(data.bg, j) - lum(data.all, j)
    out[j] = mask[i] ? 40 : Math.min(255, Math.max(0, gap) * 14)
    out[j + 1] = mask[i] ? 65 : 0
    out[j + 2] = mask[i] ? 75 : 0
    out[j + 3] = 255
  }
  return image(out)
}
;(window as any).result = {
  size: [w, h],
  settings: { parked: true, dry: true, quality: 2, aperture: 0, defaultBlur, minDarkeningRGB8: 1 },
  baseline: measure(old),
  defaultBlur: measure(stock),
  filmOff: measure(raw),
  newFilm: measure(next),
  unclassifiedGeometry: measure(unclassified),
  identicalBaselineDefaultBlur: old.all.every((p, i) => p === stock.all[i]),
  roadContactShadow: { baselineChanged: shadowChanges(shadowBefore), candidateChanged: shadowChanges(shadowAfter) },
  maskPixels: mask.reduce((a, b) => a + b, 0),
  moving: {
    baseline: measure(movingOld),
    candidate: measure(movingNew),
    noBlur: measure(movingOff),
    shutter: movingNew.shutter,
    axleSweep: movingNew.axleSweep,
    noBlurShutter: movingOff.shutter,
    noBlurAxleSweep: movingOff.axleSweep,
    pixelsChangedByMovingBlur: movingNew.all.reduce(
      (n, v, i) =>
        n +
        Number(
          i % 4 === 0 &&
            (v !== movingOff.all[i] ||
              movingNew.all[i + 1] !== movingOff.all[i + 1] ||
              movingNew.all[i + 2] !== movingOff.all[i + 2]),
        ),
      0,
    ),
  },
  images: {
    movingBaseline: image(movingOld.all),
    movingCandidate: image(movingNew.all),
    movingCandidateDiff: showDiff(movingNew),
    baseline: image(old.all),
    candidate: image(next.all),
    raw: image(raw.all),
    baselineDiff: showDiff(old),
    candidateDiff: showDiff(next),
  },
}
