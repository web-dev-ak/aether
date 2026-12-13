import * as T from 'three'
import './style.css'
import { defaults, fjordRide, FJORD, worlds, region, clamp, cameras, bikes, actions } from './config'
import { Assets } from './assets'
import { Road, originAt } from './road'
import { Ride, blank, step } from './physics'
import { Presentation, nextScale } from './presentation'
import { Trail } from './trail'
import { Spray } from './spray'
import { Film } from './film'
import { Mirrors } from './mirrors'
import { Machine, View } from './machine'
import { Landscape } from './world'
import { Atmosphere } from './atmosphere'
import { Interface, hudTab, toast, ui, type Mode } from './ui'
import { latest, preferences, save, share, write } from './storage'
import { Sound } from './audio'
import { contactSolver } from './contact'

const loader = document.querySelector<HTMLDivElement>('#loading')!
async function init() {
  const c = preferences()
  if (new URL(location.href).searchParams.get('ride') === 'fjord') Object.assign(c, fjordRide)
  share(c, true)
  const canvas = document.getElementById('view') as HTMLCanvasElement
  // The film path filters edges in its full-screen resolve. MSAA on the
  // default framebuffer would only multisample that final rectangle.
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: !c.film || c.quality < 2,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    assets = new Assets(),
    ride = new Ride(new Road(c)),
    presentation = new Presentation(ride),
    view = new View(),
    sound = new Sound(c)
  const mirrors = new Mirrors(),
    film = new Film(renderer, c)
  const draw = (dt: number) =>
    film.draw(
      scene,
      cam,
      atm,
      dt,
      cam.position.distanceTo(view.target),
      menu.mode === 'photo' ? view.aperture : parked && !film.reduced ? 0.5 : 0,
      menu.mode === 'ride' ? ride.state.v : 0,
      bike.root.quaternion,
    )
  const menu = new Interface(c, view),
    cam = view.camera
  const [collision, resume] = await Promise.all([
    contactSolver(),
    latest(),
    assets.load(renderer, (v) => (loader.querySelector('progress')!.value = v * 84)),
  ])
  let saved = resume
  const world = new Landscape(scene, assets, c),
    atm = new Atmosphere(scene, world, c),
    bike = new Machine(scene, assets, c)
  const spray = new Spray(),
    trail = new Trail(scene)
  bike.root.add(spray.particles)
  let parked = true,
    origin = 0,
    previous = 0,
    accumulator = 0,
    lastSave = 0,
    lastHud = 0,
    ready = false,
    scale = 1,
    snap = true
  let due = 0
  let goodWindows = 0,
    adaptStart = 0,
    adaptCount = 0
  let fps = 0,
    count = 0,
    report = 0,
    bind = -1,
    frame = 0,
    mouse = -1,
    dragX = 0,
    dragY = 0
  const stats = document.getElementById('stats')!,
    keys = new Set<number>(),
    stack: Mode[] = []
  const paint = () => menu.render(saved)
  function resize() {
    const requested = Math.min(2, devicePixelRatio) * c.scale
    // Adaptive mode starts within a 1080p pixel budget even on a high-DPI
    // monitor. Fixed resolution and explicit photo captures retain their size.
    const dpr =
      (c.dynamic
        ? Math.min(requested, Math.sqrt(2097152 / Math.max(1, innerWidth * innerHeight)))
        : requested) * scale
    renderer.setDrawingBufferSize(innerWidth, innerHeight, dpr)
    cam.aspect = innerWidth / innerHeight
    cam.updateProjectionMatrix()
    document.documentElement.style.setProperty('--touch', String(c.touch))
  }
  function quality() {
    scale = 1
    goodWindows = adaptStart = adaptCount = 0
    resize()
    updateEffects()
  }
  function updateEffects() {
    // Separate thresholds keep shadows and post-processing from flickering
    // as the resolution controller probes for headroom.
    film.reduced = c.dynamic && scale < (film.reduced ? 0.88 : 0.79)
    world.detail(film.reduced)
    const size = Math.min(
      film.reduced ? 1024 : c.dynamic ? 2048 : 4096,
      [512, 1024, 2048, 4096][c.shadow],
    )
    atm.key.castShadow = c.shadow > 0
    if (atm.key.shadow.mapSize.x !== size) {
      atm.key.shadow.mapSize.set(size, size)
      atm.key.shadow.map?.dispose()
      atm.key.shadow.map = null
    }
  }
  function persist() {
    if (!parked) saved = save(c, ride.state)
    else write(c)
  }
  function redraw() {
    ride.road = new Road(c)
    world.reset()
    trail.reset()
    ride.predict = 0
    ride.state.d = clamp(ride.state.d, -c.width / 2, c.width / 2)
    view.instant = true
  }
  function open(mode: Mode, push = true) {
    if (menu.mode === 'ride') document.getElementById('note')!.classList.remove('show')
    if (push) stack.push(menu.mode)
    menu.mode = mode
    accumulator = 0
    presentation.reset()
    adaptStart = adaptCount = goodWindows = 0
    keys.clear()
    bind = -1
    view.reset()
    menu.hidden = false
    if (mode !== 'photo') {
      menu.hideRider = false
      menu.grade = 0
      menu.exposure = 1
    }
    report = count = 0
    due = previous = 0
    if (mode === 'ride' && parked) parked = false
    if (mode !== 'ride') persist()
    paint()
  }
  function back() {
    if (menu.hidden) {
      menu.hidden = false
      paint()
      return
    }
    if (menu.mode === 'ride') open('pause')
    else if (menu.mode !== 'menu') open(stack.pop() ?? (parked ? 'menu' : 'ride'), false)
  }
  function start(resuming: boolean) {
    stack.length = 0
    parked = false
    if (resuming && saved) {
      // A trip restores its route and machine. Display choices belong to this device.
      const { fpsCorner, fpsStyle, fpsSize, fpsColor, hud, mph, touch, stats: showStats } = c
      Object.assign(c, saved.c, {
        fpsCorner,
        fpsStyle,
        fpsSize,
        fpsColor,
        hud,
        mph,
        touch,
        stats: showStats,
      })
      ride.state = { ...blank(), ...saved.m }
      quality()
      redraw()
      bike.select()
      atm.reseed()
      snap = true
    } else {
      ride.state = { ...blank(), d: c.width * 0.25, v: 4, rpm: 1800 }
    }
    trail.reset()
    ride.predict = 0
    ride.shiftDelay = 0
    open('ride', false)
    persist()
    toast(ride.state.auto ? 'Auto-ride resumed' : 'W to accelerate   ·   F for auto-ride')
  }
  function toggle() {
    ride.state.auto = !ride.state.auto
    ride.predict = 0
    toast(ride.state.auto ? 'Auto-ride on' : 'Manual control')
  }
  function capture() {
    const old = renderer.getRenderTarget(),
      max = Math.min(renderer.capabilities.maxTextureSize, 8192)
    const factor = Math.min(
      menu.resolution,
      max / Math.max(innerWidth, innerHeight),
      Math.sqrt(32000000 / (innerWidth * innerHeight)),
    )
    const w = Math.floor(innerWidth * factor),
      h = Math.floor(innerHeight * factor)
    const target = new T.WebGLRenderTarget(w, h, { samples: 2 })
    target.texture.colorSpace = T.SRGBColorSpace
    try {
      renderer.setRenderTarget(target)
      draw(0)
      const buf = new Uint8Array(w * h * 4)
      renderer.readRenderTargetPixels(target, 0, 0, w, h, buf)
      const temp = document.createElement('canvas')
      temp.width = w
      temp.height = h
      const ctx = temp.getContext('2d')!
      ctx.putImageData(new ImageData(new Uint8ClampedArray(buf.buffer), w, h), 0, 0)
      const dest = document.createElement('canvas')
      dest.width = w
      dest.height = h
      const output = dest.getContext('2d')!
      output.scale(1, -1)
      output.filter = canvas.style.filter || 'none'
      output.drawImage(temp, 0, -h)
      dest.toBlob((blob) => {
        if (!blob) {
          toast('Try a smaller capture')
          return
        }
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = 'AETHER-' + c.seed + '-' + Date.now() + '.png'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 5000)
        toast('Saved ' + w + ' × ' + h + ' PNG')
      })
    } finally {
      renderer.setRenderTarget(old)
      target.dispose()
    }
  }
  function action(id: string) {
    sound.click()
    if (id.startsWith('paint')) {
      c.paint = +id.slice(5)
      bike.select()
      paint()
      return
    }
    if (id.startsWith('tab')) {
      menu.tab = +id.slice(3)
      paint()
      return
    }
    if (id.startsWith('bind')) {
      bind = +id.slice(4)
      toast('Press a key for ' + actions[bind])
      return
    }
    switch (id) {
      case 'fjord': {
        Object.assign(c, fjordRide)
        if (parked) ride.state.d = c.width * 0.25
        const ratioIndex = ride.bike.ratios.findIndex(
          (r) => ride.state.v * r * 30.41 < ride.bike.red * 0.76,
        )
        ride.state.gear = ratioIndex < 0 ? ride.bike.ratios.length : ratioIndex + 1
        ride.state.rpm = Math.max(
          ride.bike.idle,
          ride.bike.ratios[ride.state.gear - 1] * ride.state.v * 30.41,
        )
        ride.shiftDelay = 0
        bike.select()
        redraw()
        atm.reseed()
        snap = true
        paint()
        toast('Fjord Road · 270° twin · Rider view')
        break
      }
      case 'start':
      case 'resume':
        start(id === 'resume')
        break
      case 'menu':
        persist()
        parked = true
        stack.length = 0
        ride.state = blank()
        view.instant = true
        open('menu', false)
        break
      case 'back':
        back()
        break
      case 'auto':
        toggle()
        break
      case 'mute':
        c.mute = !c.mute
        paint()
        break
      case 'full':
        void (
          document.fullscreenElement
            ? document.exitFullscreen()
            : document.documentElement.requestFullscreen()
        ).catch(() => toast('Fullscreen unavailable'))
        break
      case 'rev':
        sound.rev = ride.bike.red * 0.66
        break
      case 'roll':
        c.seed = Math.floor(Math.random() * 999999999) + 1
        atm.reseed()
        redraw()
        paint()
        break
      case 'link':
        void navigator.clipboard
          .writeText(share(c))
          .then(() => toast('World link copied'))
          .catch(() => prompt('Copy world link', share(c)))
        break
      case 'prev':
      case 'next':
        c.bike = (c.bike + (id === 'prev' ? bikes.length - 1 : 1)) % bikes.length
        ride.state.gear = 1
        bike.select()
        paint()
        ui.querySelector<HTMLButtonElement>('[data-do="' + id + '"]')?.focus({ preventScroll: true })
        break
      case 'defaults':
        c.keys = [...defaults.keys]
        paint()
        break
      case 'capture':
        capture()
        break
      case 'hide':
        menu.hidden = true
        paint()
        break
      case 'gas':
      case 'brake':
      case 'left':
      case 'right':
        break
      default:
        open(id as Mode)
    }
    write(c)
  }
  ui.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button')
    if (b?.dataset.do) action(b.dataset.do)
  })
  menu.meter.addEventListener('click', () => {
    menu.meter.blur()
    if (menu.mode === 'settings' && menu.tab === hudTab) {
      back()
      return
    }
    menu.tab = hudTab
    if (menu.mode === 'settings') paint()
    else open('settings')
  })
  const touchIds = ['gas', 'brake', 'left', 'right']
  ui.addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).closest('button')
    const id = touchIds.indexOf(b?.dataset.do ?? '')
    if (id >= 0) {
      b!.setPointerCapture(e.pointerId)
      keys.add(id)
      sound.boot()
    }
  })
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    ui.addEventListener(event, (e) => {
      keys.delete(touchIds.indexOf((e.target as HTMLElement).closest('button')?.dataset.do ?? ''))
    })
  function change(e: Event) {
    const el = e.target as HTMLInputElement,
      key = el.dataset.key
    if (!key) return
    const v = el.type === 'checkbox' ? el.checked : Number(el.value)
    if (el.nextElementSibling instanceof HTMLOutputElement)
      el.nextElementSibling.value =
        key === 'time'
          ? String(Math.floor(+v)).padStart(2, '0') +
            ':' +
            String(Math.floor(+v * 60) % 60).padStart(2, '0')
          : String(v)
    const rebuild = [
      'bends',
      'width',
      'hills',
      'peaks',
      'biome',
      'quality',
      'density',
      'surface',
      'seed',
    ].includes(key)
    if (e.type === 'input' && (rebuild || el.tagName === 'SELECT')) return
    if (key === 'seed' && (+v < 1 || +v > 999999999 || !Number.isInteger(+v))) {
      el.value = String(c.seed)
      return
    }
    if (key in c) Object.assign(c, { [key]: v })
    else if (key in view) Object.assign(view, { [key]: v })
    else Object.assign(menu, { [key]: v })
    if (key.startsWith('fps')) menu.setMeter()
    if (key === 'time' || key === 'weather') snap = parked || menu.mode === 'photo'
    if (key === 'seed') atm.reseed()
    if (key === 'biome') {
      if (c.biome === FJORD) c.time = 16.55
      else if (c.biome === 9) c.time = 22
      else if (c.time === 22) c.time = 17.7
      c.weather = [0, 1, 4, 1, 0, 7, 2, 0, 9, 12, 13, 0][c.biome]
      snap = true
      paint()
    }
    if (key === 'stripe') bike.select()
    if (key === 'cruise' || key === 'style') ride.predict = 0
    if (key === 'quality' && +v !== 5) {
      c.shadow = [0, 1, 2, 2, 3][+v]
      c.density = [0.25, 0.55, 1, 1.2, 1.5][+v]
      c.scale = [0.66, 0.82, 1, 1.13, 1.28][+v]
      paint()
    }
    if (['scale', 'density', 'shadow'].includes(key)) c.quality = 5
    if (['quality', 'scale', 'shadow', 'dynamic', 'touch'].includes(key)) quality()
    if (rebuild) redraw()
    write(c)
  }
  ui.addEventListener('input', change)
  ui.addEventListener('change', change)
  const keyIndex = (code: string) =>
    (
      ({
        ArrowUp: 0,
        ArrowDown: 1,
        ArrowLeft: 2,
        ArrowRight: 3,
        ShiftRight: 5,
        ControlRight: 6,
        NumpadAdd: 18,
        NumpadSubtract: 19,
      }) as Record<string, number>
    )[code] ?? c.keys.indexOf(code)
  function command(i: number) {
    const m = ride.state
    if (i === 17) {
      back()
      return
    }
    if (menu.mode === 'photo' && i === 11) {
      menu.hidden = !menu.hidden
      paint()
      return
    }
    if (menu.mode !== 'ride') {
      if (
        (menu.mode === 'photo' && i === 14) ||
        (menu.mode === 'world' && i === 15) ||
        (menu.mode === 'garage' && i === 16)
      )
        back()
      return
    }
    switch (i) {
      case 5:
      case 6:
        ride.shift(i === 5 ? 1 : -1)
        break
      case 9:
        c.camera = (c.camera + 1) % cameras.length
        view.reset()
        toast(cameras[c.camera])
        break
      case 10:
        toggle()
        break
      case 11:
        c.hud = (c.hud + 1) % 3
        paint()
        break
      case 12:
        c.lights = !c.lights
        toast(c.lights ? 'Headlights on' : 'Headlights off')
        break
      case 13:
        ride.recover()
        trail.reset()
        presentation.reset()
        accumulator = 0
        toast('Back on the road')
        break
      case 14:
        open('photo')
        break
      case 15:
        open('world')
        break
      case 16:
        open('garage')
        break
      case 18:
      case 19:
        c.cruise = clamp(c.cruise + (i === 18 ? 5 : -5), 20, 200)
        toast('Cruise ' + c.cruise + ' km/h')
        break
    }
  }
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey) return
    if (bind >= 0) {
      e.preventDefault()
      const old = c.keys.indexOf(e.code)
      if (old !== -1) c.keys[old] = c.keys[bind]
      c.keys[bind] = e.code
      bind = -1
      write(c)
      paint()
      toast('Controls updated')
      return
    }
    if (
      e.target instanceof HTMLButtonElement &&
      ['Enter', 'Space'].includes(e.code) &&
      (menu.mode !== 'ride' || e.target === menu.meter)
    )
      return
    if (e.code !== 'Escape' && ['INPUT', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return
    if (menu.mode === 'menu') {
      if (e.code === 'Enter') {
        if (!e.repeat) ui.querySelector<HTMLButtonElement>('nav .primary')?.click()
        return
      }
      if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault()
        const all = [...ui.querySelectorAll<HTMLButtonElement>('nav button')]
        const i = all.indexOf(document.activeElement as HTMLButtonElement)
        const direction = e.code === 'ArrowLeft' || e.code === 'ArrowUp' ? -1 : 1
        const from = i < 0 && direction === -1 ? 0 : i
        all[(from + direction + all.length) % all.length].focus()
        return
      }
      if (e.code === 'KeyG') action('garage')
      if (e.code === 'KeyM') action('world')
      return
    }
    const i = keyIndex(e.code)
    if (i < 0) return
    e.preventDefault()
    if (!e.repeat) {
      sound.boot()
      keys.add(i)
      command(i)
    }
  })
  window.addEventListener('keyup', (e) => keys.delete(keyIndex(e.code)))
  window.addEventListener('blur', () => keys.clear())
  window.addEventListener('resize', resize)
  document.addEventListener('fullscreenchange', () => {
    paint()
    resize()
  })
  window.addEventListener('pagehide', persist)
  document.addEventListener('visibilitychange', () => {
    keys.clear()
    persist()
    previous = report = count = 0
    accumulator = 0
    presentation.reset()
    adaptStart = adaptCount = goodWindows = 0
    if (document.hidden) void sound.ctx?.suspend()
    else void sound.ctx?.resume()
  })
  canvas.onpointerdown = (e) => {
    mouse = e.pointerId
    canvas.setPointerCapture(mouse)
    dragX = e.clientX
    dragY = e.clientY
    sound.boot()
  }
  canvas.onpointermove = (e) => {
    if (mouse !== e.pointerId) return
    view.yaw -= (e.clientX - dragX) * 0.008
    view.pitch = clamp(view.pitch + (e.clientY - dragY) * 0.005, -0.48, 1.24)
    dragX = e.clientX
    dragY = e.clientY
  }
  canvas.onlostpointercapture = () => (mouse = -1)
  canvas.ondblclick = () => view.reset()
  canvas.onwheel = (e) => (view.zoom = clamp(view.zoom * Math.exp(e.deltaY * 0.001), 0.43, 4))
  let lastButtons = 0
  function input(dt: number) {
    const pad = navigator.getGamepads?.()[0],
      axis = (i: number) => (Math.abs(pad?.axes[i] ?? 0) > 0.13 ? pad!.axes[i] : 0)
    const buttons = pad
      ? pad.buttons.slice(0, 4).reduce((a, b, i) => a + (b.pressed ? 1 << i : 0), 0)
      : 0
    for (let i = 0; i < 4; i++) if (buttons & ~lastButtons & (1 << i)) command([9, 10, 5, 6][i])
    lastButtons = buttons
    view.yaw -= axis(2) * dt * 2
    view.pitch = clamp(view.pitch + axis(3) * dt, -0.35, 1.15)
    view.look += ((+keys.has(7) - +keys.has(8)) * 1.48 - view.look) * (1 - Math.exp(-dt * 9))
    return {
      turn: clamp(+keys.has(3) - +keys.has(2) + axis(0), -1, 1),
      gas: Math.max(+keys.has(0), pad?.buttons[7]?.value ?? 0),
      brake: Math.max(+keys.has(1), pad?.buttons[6]?.value ?? 0),
      rear: +keys.has(4),
    }
  }
  function loop(now: number) {
    requestAnimationFrame(loop)
    const idle = parked && menu.mode !== 'garage' && ready && mouse === -1
    const period = 1000 / (idle ? Math.min(c.limit, 30) : c.limit)
    // Allow for small variations in display refresh. Missing a 60 Hz slot
    // because of a 1 ms difference would turn it into a 33 ms frame.
    if (document.hidden || (previous && now < due - Math.min(2, period * 0.1))) return
    due = previous && now - due < period ? due + period : now + period
    const dt = previous ? clamp((now - previous) / 1000, 0, 0.115) : 0.016
    previous = now
    const m = ride.state,
      riding = menu.mode === 'ride',
      photo = menu.mode === 'photo'
    if (riding) {
      const controls = input(dt)
      accumulator += dt
      while (accumulator >= step) {
        presentation.beforeStep()
        ride.tick(controls, atm.wet, atm.snow)
        collision(ride)
        accumulator -= step
      }
      c.time = (c.time + (c.rate * dt) / 3600) % 24
      if (now - lastSave > 4000) {
        persist()
        lastSave = now
      }
    }
    const visual = riding ? presentation.sample(accumulator) : ride
    const station = visual.state.s
    origin = originAt(station)
    world.stream(station, origin)
    if (!world.chunks.has(world.last) || !world.chunks.has(world.last - 1)) return
    // Changing a canvas's backing size clears it. Apply any scale change
    // before drawing a ready frame, never between rendering and presentation.
    if (c.dynamic && riding) {
      if (!adaptStart) adaptStart = now
      else adaptCount++
      if (now - adaptStart >= 850) {
        const measured = (1000 * adaptCount) / (now - adaptStart)
        goodWindows = measured > c.limit * 0.976 ? goodWindows + 1 : 0
        const adjusted = nextScale(scale, measured, c.limit, goodWindows)
        if (adjusted !== scale) {
          scale = adjusted
          goodWindows = 0
          updateEffects()
          resize()
        }
        adaptCount = 0
        adaptStart = now
      }
    }
    bike.update(
      visual,
      origin,
      dt,
      parked || menu.mode === 'garage',
      menu.hideRider,
      menu.mode !== 'photo' && (c.camera === 2 || c.camera === 3),
      view.look,
    )
    view.update(visual, bike, dt, menu.mode, parked)
    const flash = atm.update(photo ? 0 : dt, cam, bike.root.position, station, snap, parked)
    spray.update(visual, atm, parked || menu.mode === 'garage')
    trail.update(visual, atm, origin, canvas.height, parked || menu.mode === 'garage')
    snap = false
    sound.rev *= Math.exp(-dt * 1.44)
    sound.update(ride, atm, !parked && !riding && menu.mode !== 'garage', flash)
    renderer.toneMappingExposure = menu.exposure
    const filter = ['none', 'sepia(.25) saturate(1.2)', 'grayscale(1)'][menu.grade]
    if (canvas.style.filter !== filter) canvas.style.filter = filter
    if (menu.mode === 'ride') ui.classList.toggle('cinema', c.camera === 4 && m.auto)
    mirrors.draw(
      now,
      !parked && !photo && menu.mode !== 'garage' && bike.onboard && c.quality > 0,
      bike,
      scene,
      renderer,
    )
    // Exercise both the skinned depth pass and the actual color target before
    // input starts. Both renders are in the same frame behind the loader.
    if (!ready && parked) {
      bike.rider.visible = true
      draw(0)
      bike.rider.visible = false
    }
    draw(dt)
    if (now - lastHud > 48) {
      menu.hud(ride, atm, worlds[region(m.s, c)])
      lastHud = now
    }
    if (!ready) {
      previous = 0
      ready = true
      menu.setMeter()
      loader.querySelector('progress')!.value = 100
      loader.classList.add('hidden')
      setTimeout(() => loader.remove(), 800)
      return
    }
    // Count intervals between draws. Skipped animation callbacks and the
    // warm-up passes are not frames presented to the player.
    if (!report) report = now
    else count++
    if (now - report >= 650) {
      fps = (count * 1000) / (now - report)
      menu.updateMeter(fps)
      count = 0
      report = now
      const info = renderer.info
      stats.textContent = c.stats
        ? [
            fps.toFixed(1) +
              ' fps  ' +
              (1000 / fps).toFixed(1) +
              ' ms  ' +
              canvas.width +
              ' × ' +
              canvas.height,
            info.render.calls + ' calls  ' + info.render.triangles + ' triangles',
            world.chunks.size +
              ' chunks  ' +
              world.pending.size +
              ' pending  ' +
              world.ms.toFixed(1) +
              ' ms',
            info.memory.geometries + ' geometries  ' + info.memory.textures + ' textures',
            'Load F/R   ' + Math.round(m.loadF) + ' / ' + Math.round(m.loadR) + ' N',
            'Slip F/R   ' + (100 * m.slipF).toFixed(1) + ' / ' + (100 * m.slipR).toFixed(1) + ' %',
            'Travel F/R ' + Math.round(1000 * m.fork) + ' / ' + Math.round(1000 * m.shock) + ' mm',
            'Lean ' +
              (57.3 * m.lean).toFixed(1) +
              '°   ' +
              (m.acc / 9.81).toFixed(2) +
              ' g ' +
              (m.absActive ? ' ABS' : '') +
              (m.tcActive ? ' TC' : ''),
          ].join('\n')
        : ''
    }
    frame++
  }
  quality()
  world.stream(0, 0)
  paint()
  if (import.meta.env.DEV)
    Object.assign(window, {
      aether: {
        ride,
        world,
        view,
        bike,
        atm,
        menu,
        renderer,
        sound,
        metrics: () => ({ fps, frame, origin, scale, reduced: film.reduced }),
      },
    })
  requestAnimationFrame(loop)
}
init().catch((e) => {
  console.error(e)
  loader.querySelector('span')!.textContent = 'Unable to load this ride. ' + e.message
})
