import * as T from 'three'
import './style.css'
import './menu.css'
import {
  defaults,
  fjordRide,
  FJORD,
  JOURNEY,
  worlds,
  region,
  clamp,
  damp,
  cameras,
  bikes,
  actions,
  clock,
  type Settings,
} from './config'
import { Assets } from './assets'
import { Road, originAt } from './road'
import { Ride, blank, step } from './physics'
import { Presentation, frameDue } from './presentation'
import { DisplayRate, ResolutionController, renderRatio, type ScaleSample } from './adaptive'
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
import { RideControls } from './controls'
import { OffroadWorld, type OffroadRegion } from './offroad-world'
import { createFreeTerrain } from './offroad-terrain'
import { offroadCatalog } from './offroad-catalog'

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
  const film = new Film(renderer, c)
  const draw = (dt: number, warmRide = false) =>
    film.draw(
      scene,
      cam,
      atm,
      dt,
      cam.position.distanceTo(view.target),
      warmRide ? 0 : menu.mode === 'photo' ? view.aperture : parked && !film.reduced ? 0.21 : 0,
      warmRide ? 24 : menu.mode === 'ride' ? ride.state.v : 0,
      bike.root.quaternion,
      origin,
      menu.mode === 'ride' ? bike : undefined,
    )
  const menu = new Interface(c, view),
    cam = view.camera
  const display = new DisplayRate()
  const resolution = new ResolutionController()
  let adaptation: ScaleSample | undefined
  // Sample unthrottled callbacks under the loader while the GPU is idle.
  let calibrating = true
  function calibrate(now: number) {
    if (!calibrating) return
    display.observe(now)
    if (!display.hz) requestAnimationFrame(calibrate)
  }
  requestAnimationFrame(calibrate)
  sound.prepare()
  const [collision, resume] = await Promise.all([
    contactSolver(),
    latest(),
    assets.load(renderer, (v) => (loader.querySelector('progress')!.value = v * 84)),
  ])
  let saved = resume
  calibrating = false
  const roadScene = new T.Group()
  scene.add(roadScene)
  const world = new Landscape(scene, assets, c, roadScene),
    atm = new Atmosphere(scene, world, c),
    bike = new Machine(scene, assets, c, world.canopy),
    mirrors = new Mirrors(atm.peaks, world.firReach)
  const spray = new Spray(),
    trail = new Trail(scene)
  ride.stoneHeight = world.stoneHeight.bind(world)
  bike.root.add(spray.particles)
  let parked = true,
    origin = 0,
    originX = 0,
    previous = 0,
    accumulator = 0,
    lastSave = 0,
    lastHud = 0,
    primed = false,
    ready = false,
    snap = true
  let hillHint = 0
  let due = 0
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
    ridingInput = new RideControls(),
    stack: { mode: Mode; focus?: string }[] = []
  let gatedRideButtons = 0
  const terrainKeys = ['biome', 'seed', 'bends', 'hills', 'peaks', 'width', 'surface'] as const
  const atmosphereKeys = ['time', 'weather', 'rate'] as const
  const layoutKeys = [...terrainKeys, 'offroad', 'trail'] as const
  const atlasSettings = [...layoutKeys, ...atmosphereKeys] as const
  let freeWorld: OffroadWorld | undefined
  let freeKey = ''
  const selected = () => c.offroad ? { ...c } : world.selected
  let lastOffroadDraft = c.offroad || 1
  let beforeOffroad: Pick<Settings, 'time' | 'weather'> | undefined
  let worldDraft: Settings | undefined
  let beforeFjord: Settings | undefined
  const homePrimary = '.home-launch, [data-do="world-onroad"]'
  const focusTarget = (el: Element | null) => {
    if (!(el instanceof HTMLElement) || !ui.contains(el)) return undefined
    if (el.dataset.do) return `[data-do="${CSS.escape(el.dataset.do)}"]`
    if (el.dataset.key) return `[data-key="${CSS.escape(el.dataset.key)}"]`
    if (el.matches('summary') && el.parentElement?.dataset.menuDetails)
      return `[data-menu-details="${CSS.escape(el.parentElement.dataset.menuDetails)}"] > summary`
    return undefined
  }
  const backLabel = () => {
    const origin = stack.at(-1)?.mode
    return origin === 'menu' ? 'Back to Home'
      : origin === 'pause' ? 'Back to Pause'
      : origin === 'quick' ? 'Back to Ride Setup'
      : origin === 'settings' ? 'Back to Settings'
      : origin === 'ride' ? 'Resume Ride' : 'Back'
  }
  const paint = (preserve = false) => {
    const focus = preserve && focusTarget(document.activeElement)
    const current = ui.firstElementChild
    const top = preserve && current instanceof HTMLElement ? current.scrollTop : 0
    const disclosures = preserve
      ? [...ui.querySelectorAll<HTMLDetailsElement>('details')].map(detail => detail.open)
      : []
    menu.render(
      saved,
      menu.mode === 'world' && worldDraft ? worldDraft : selected(),
      stack.at(-1)?.mode === 'menu',
      { backLabel: backLabel(), distance: ride.state.km, auto: ride.state.auto },
    )
    if (preserve) {
      ui.querySelectorAll<HTMLDetailsElement>('details').forEach((detail, i) => {
        if (i < disclosures.length) detail.open = disclosures[i]
      })
      if (ui.firstElementChild instanceof HTMLElement) ui.firstElementChild.scrollTop = top
      if (focus) ui.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true })
    }
  }

  // Only the dedicated Vite benchmark build can install trace/replay hooks.
  const probe =
    import.meta.env.MODE === 'benchmark'
      ? {
          begin: (_now: number, _dt: number) => {},
          tick: (_controls: ReturnType<RideControls['at']>) => {},
          finish: (_submitted: boolean, _fraction: number) => {},
        }
      : undefined
  function resize() {
    const dpr = renderRatio(
      innerWidth,
      innerHeight,
      devicePixelRatio,
      c.scale,
      c.dynamic,
      resolution.scale,
    )
    if (
      renderer.getPixelRatio() !== dpr ||
      canvas.width !== Math.floor(innerWidth * dpr) ||
      canvas.height !== Math.floor(innerHeight * dpr)
    )
      renderer.setDrawingBufferSize(innerWidth, innerHeight, dpr)
    cam.aspect = innerWidth / innerHeight
    cam.updateProjectionMatrix()
    document.documentElement.style.setProperty('--touch', String(c.touch))
  }
  function quality() {
    resolution.reset()
    resize()
    updateEffects()
  }
  function updateEffects() {
    const scale = resolution.scale
    // Separate thresholds keep shadows and post-processing from flickering
    // as the resolution controller probes for headroom.
    film.reduced = c.dynamic && scale < (film.reduced ? 0.85 : 0.8)
    if (!freeWorld) world.detail(film.reduced)
    const size = Math.min(
      scale < 0.6 ? 512 : film.reduced ? 768 : c.dynamic ? 2048 : 4096,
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
    if (!parked) saved = save(selected(), ride.state)
    else write(selected())
  }
  const layout = () => [c.seed, c.biome, c.bends, c.width, c.hills, c.peaks, c.offroad, c.trail].join('/')
  let activeLayout = layout()
  let activeSeed = c.seed
  function installRoad(relocate = false) {
    // Recreate the off-road height sampler when the grid resolution changes.
    ride.road = new Road(c)
    ride.predict = 0
    if (c.seed !== activeSeed) atm.reseed()
    if (relocate || activeLayout !== layout()) {
      presentation.reset()
      trail.reset()
      view.instant = true
      snap = true
    }
    if (parked) ride.state.d = c.width * 0.25
    activeSeed = c.seed
    activeLayout = layout()
  }
  function redraw(next = selected(), relocate = false) {
    const nextFree = next.offroad > 0
    if (nextFree) {
      const region = (next.offroad - 1) as OffroadRegion
      const map = { seed: next.seed, region, trail: next.trail }
      const key = [map.seed, map.region, map.trail].join('/')
      if (!freeWorld || key !== freeKey) {
        freeWorld?.dispose()
        freeWorld = new OffroadWorld(map)
        scene.add(freeWorld.group)
        ride.freeTerrain = createFreeTerrain(map)
        freeKey = key
        relocate = true
      }
      roadScene.visible = false
      for (const key of [...layoutKeys, 'quality', 'density'] as const) Object.assign(c, { [key]: next[key] })
      ride.road = new Road(c)
      ride.predict = 0
      activeSeed = c.seed
      activeLayout = layout()
      if (relocate) {
        poseReset()
        snap = true
      }
      return
    }
    if (freeWorld) {
      freeWorld.dispose()
      freeWorld = undefined
      ride.freeTerrain = undefined
      freeKey = ''
      relocate = true
      // The road background may have been hidden while visiting a dirt world.
      atm.reseed()
    }
    roadScene.visible = true
    c.offroad = 0
    c.trail = next.trail
    world.reset(next, relocate)
    if (!world.rebuilding) installRoad(relocate)
  }
  function poseReset() {
    presentation.reset()
    trail.reset()
    view.instant = true
  }
  function placeAtStart(moving: boolean) {
    const contact = ride.freeTerrain
    const d = contact ? (c.trail ? contact.trailX(0) : 0) : selected().width * 0.25
    ride.state = {
      ...blank(), d, v: moving ? 4 : 0, rpm: moving ? 1800 : 1300,
      heading: contact && c.trail ? contact.trailHeading(d, 0) : 0,
    }
    poseReset()
  }
  const routeName = (s: number) => c.offroad
    ? offroadCatalog[c.offroad - 1]?.name ?? 'Off Road'
    : worlds[region(s, c)]
  function open(mode: Mode, push = true, opener?: string, restore?: string) {
    const leavingAtlas = menu.mode === 'world' && mode !== 'world' && !push
    if (mode === 'world' && !worldDraft) {
      worldDraft = selected()
      beforeFjord = undefined
      beforeOffroad = undefined
    } else if (leavingAtlas || mode === 'ride' || mode === 'menu') {
      worldDraft = undefined
      beforeFjord = undefined
      beforeOffroad = undefined
    }
    if (menu.mode === 'ride') document.getElementById('note')!.classList.remove('show')
    if (push) stack.push({
      mode: menu.mode,
      focus: opener ? `[data-do="${CSS.escape(opener)}"]` : focusTarget(document.activeElement),
    })
    if (mode === 'ride') gatedRideButtons = lastButtons
    menu.mode = mode
    accumulator = 0
    presentation.reset()
    resolution.pause()
    keys.clear()
    ridingInput.clear()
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
    if (mode !== 'ride' && mode !== 'world' && !leavingAtlas) persist()
    paint()
    if (mode === 'world') {
      if (worldDraft) menu.updateAtlas(worldDraft, true)
    } else {
      const recovered = restore ? ui.querySelector<HTMLElement>(restore) : null
      const fallback = mode === 'pause' ? '.pause-resume'
        : mode === 'quick' ? '.menu-quick [data-do="back"]'
        : mode === 'menu' ? homePrimary
        : mode === 'ride' ? '' : '[data-do="back"]'
      ;(recovered ?? (fallback ? ui.querySelector<HTMLElement>(fallback) : null))?.focus({ preventScroll: true })
    }
  }
  function back() {
    if (menu.hidden) {
      menu.hidden = false
      paint()
      return
    }
    if (menu.mode === 'ride') open('pause')
    else if (menu.mode !== 'menu') {
      const entry = stack.pop()
      open(entry?.mode ?? (parked ? 'menu' : 'ride'), false, undefined, entry?.focus)
    }
  }
  function start(resuming: boolean) {
    stack.length = 0
    parked = false
    if (resuming && saved) {
      // A trip restores its route and machine. Display choices belong to this device.
      const {
        fpsCorner,
        fpsStyle,
        fpsSize,
        fpsColor,
        hud,
        mph,
        touch,
        stats: showStats,
        speedFov,
        reducedMotion,
        minScale,
        dynamic,
        limit,
        scale,
        shadow,
        quality: graphics,
        density,
        film: filmEnabled,
        blur,
      } = c
      Object.assign(c, { offroad: 0, trail: true }, saved.c, {
        fpsCorner,
        fpsStyle,
        fpsSize,
        fpsColor,
        hud,
        mph,
        touch,
        stats: showStats,
        speedFov,
        reducedMotion,
        minScale,
        dynamic,
        limit,
        scale,
        shadow,
        quality: graphics,
        density,
        film: filmEnabled,
        blur,
      })
      ride.state = { ...blank(), ...saved.m }
      redraw(c, true)
      if (ride.freeRoam) ride.state.auto = false
      quality()
      bike.select()
      snap = true
    } else {
      if (world.rebuilding) redraw(selected(), true)
      placeAtStart(true)
    }
    trail.reset()
    ride.predict = 0
    ride.shiftDelay = 0
    open('ride', false)
    if (!resuming) view.leaveMenu()
    persist()
    if (ride.state.auto) toast('Auto-ride resumed')
    else if (matchMedia('(pointer: coarse)').matches) toast('Hold Ride to accelerate')
    else {
      const label = (i: number) => c.keys[i].replace('Key', '')
      toast(ride.freeRoam ? `${label(0)} to accelerate   ·   ${label(2)} / ${label(3)} to steer` : `${label(0)} to accelerate   ·   ${label(10)} for auto-ride`)
    }
  }
  function returnToRoad() {
    ride.recover()
    poseReset()
    // Auto re-entry can run inside a fixed tick. Its remaining time must
    // still be consumed once by the outer loop.
    toast(ride.freeRoam ? 'Bike reset in place' : 'Back on the road')
  }
  function toggle() {
    if (ride.freeRoam) return
    const rejoin = !ride.state.auto && (ride.offRoad || Math.cos(ride.state.heading) < 0.55)
    if (rejoin) returnToRoad()
    ride.state.auto = !ride.state.auto
    ride.predict = 0
    toast(
      rejoin
        ? 'Back on the road · Auto-ride on'
        : ride.state.auto
          ? 'Auto-ride on'
          : 'Manual control',
    )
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
  const roadWeather = [0, 1, 4, 1, 0, 7, 2, 0, 9, 12, 2, 0, 1, 2, 3]
  function leaveFjord() {
    if (!worldDraft || !beforeFjord) return
    // Keep manual changes without carrying a signature bike or road preset into a new map.
    for (const key of Object.keys(fjordRide) as (keyof typeof fjordRide)[]) {
      if (worldDraft[key] === fjordRide[key]) Object.assign(worldDraft, { [key]: beforeFjord[key] })
    }
    beforeFjord = undefined
  }
  function previewWorld(id: number, focus = true) {
    if (!worldDraft || !Number.isInteger(id) || id < 0 || id >= worlds.length) return
    const fromDirt = worldDraft.offroad > 0
    if (worldDraft.biome !== id || fromDirt) {
      if (id !== FJORD) leaveFjord()
      if (fromDirt) {
        if (beforeOffroad) Object.assign(worldDraft, beforeOffroad)
        else {
          worldDraft.time = 17.7
          worldDraft.weather = roadWeather[worldDraft.biome] ?? 0
        }
        worldDraft.offroad = 0
      }
      if (worldDraft.biome !== id || (fromDirt && !beforeOffroad)) {
        worldDraft.biome = id
        if (id === FJORD) worldDraft.time = 16.55
        else if (id === 9) worldDraft.time = 22
        else if (worldDraft.time === 22) worldDraft.time = 17.7
        worldDraft.weather = roadWeather[id] ?? 0
      }
    }
    if (fromDirt) paint()
    menu.updateAtlas(worldDraft, focus)
  }
  function previewOffroad(id: number, focus = true) {
    if (!worldDraft || !Number.isInteger(id) || !offroadCatalog[id - 1]) return
    const fromRoad = !worldDraft.offroad
    if (fromRoad) {
      leaveFjord()
      beforeOffroad = { time: worldDraft.time, weather: worldDraft.weather }
    }
    if (worldDraft.offroad !== id) {
      const map = offroadCatalog[id - 1]
      Object.assign(worldDraft, { offroad: id, time: map.time, weather: map.weather })
    }
    lastOffroadDraft = id
    if (fromRoad) paint()
    menu.updateAtlas(worldDraft, focus)
  }
  function stepWorld(direction: number, end = false) {
    if (!worldDraft) return
    const cards = [...ui.querySelectorAll<HTMLButtonElement>('.atlas-strip [data-world]')]
    if (!cards.length) return
    const index = cards.findIndex((b) => Number(b.dataset.world) === (worldDraft?.offroad || worldDraft?.biome))
    const next = end ? (direction < 0 ? 0 : cards.length - 1) : (index + direction + cards.length) % cards.length
    const id = Number(cards[next].dataset.world)
    if (worldDraft.offroad) previewOffroad(id)
    else previewWorld(id)
  }
  function acceptWorld(rideNow: boolean) {
    if (!worldDraft || (rideNow && stack.at(-1)?.mode !== 'menu')) return
    const previousWorld = selected()
    const next = { ...previousWorld }
    for (const key of atlasSettings) Object.assign(next, { [key]: worldDraft[key] })
    for (const key of atmosphereKeys) Object.assign(c, { [key]: next[key] })
    if (beforeFjord && !worldDraft.offroad && worldDraft.biome === FJORD) {
      const { bike: model, voice, paint, stripe, camera, hud, fov } = worldDraft
      Object.assign(c, { bike: model, voice, paint, stripe, camera, hud, fov })
      const gear = ride.bike.ratios.findIndex((ratio) => ride.state.v * ratio * 30.41 < ride.bike.red * 0.76)
      ride.state.gear = gear < 0 ? ride.bike.ratios.length : gear + 1
      ride.state.rpm = Math.max(ride.bike.idle, ride.bike.ratios[ride.state.gear - 1] * ride.state.v * 30.41)
      ride.shiftDelay = 0
      bike.select()
    }
    const switchedMap = next.offroad !== previousWorld.offroad || Boolean(next.offroad && next.seed !== previousWorld.seed)
    if (layoutKeys.some((key) => next[key] !== previousWorld[key]) || (rideNow && world.rebuilding))
      redraw(next, rideNow || switchedMap)
    if (!rideNow && switchedMap) placeAtStart(!parked)
    snap = true
    write(selected())
    if (rideNow) start(false)
    else back()
  }

  function action(id: string) {
    sound.click()
    if (id === 'world-onroad' || id === 'world-offroad') {
      if (menu.mode !== 'world') open('world', true, id)
      if (worldDraft) {
        if (id === 'world-offroad') previewOffroad(worldDraft.offroad || lastOffroadDraft)
        else previewWorld(worldDraft.biome)
      }
      return
    }
    if (menu.mode === 'world' && worldDraft) {
      if (id.startsWith('offroad-pick-')) {
        previewOffroad(Number(id.slice('offroad-pick-'.length)))
        return
      }
      if (id.startsWith('world-pick-')) {
        previewWorld(Number(id.slice(11)))
        return
      }
      switch (id) {
        case 'world-prev':
        case 'world-next':
          stepWorld(id === 'world-prev' ? -1 : 1)
          return
        case 'world-apply':
        case 'world-ride':
          acceptWorld(id === 'world-ride')
          return
        case 'back':
          back()
          return
        case 'journey':
          previewWorld(JOURNEY)
          return
        case 'fjord':
          beforeFjord ??= { ...worldDraft }
          Object.assign(worldDraft, fjordRide)
          menu.updateAtlas(worldDraft)
          toast('Fjord setup preview · applies when you use this world')
          return
        case 'roll':
          worldDraft.seed = Math.floor(Math.random() * 999999999) + 1
          menu.updateAtlas(worldDraft, false, false)
          return
        case 'link': {
          const url = share(worldDraft)
          void navigator.clipboard.writeText(url).then(() => toast('World link copied')).catch(() => prompt('Copy world link', url))
          return
        }
      }
    }

    if (menu.mode === 'quick' && id.startsWith('quick-camera-')) {
      const next = Number(id.slice('quick-camera-'.length))
      if (!Number.isInteger(next) || next < 0 || next >= cameras.length) return
      c.camera = next
      view.reset()
      paint(true)
      write(selected())
      return
    }
    if (id.startsWith('garage-pick-')) {
      const next = Number(id.slice('garage-pick-'.length))
      if (menu.mode !== 'garage' || !Number.isInteger(next) || next < 0 || next >= bikes.length) return
      selectBike(next, id)
      write(selected())
      return
    }
    if (id === 'auto' && ride.freeRoam) return
    if (id.startsWith('paint')) {
      c.paint = +id.slice(5)
      bike.select()
      paint(true)
      write(selected())
      return
    }
    if (id.startsWith('tab')) {
      menu.tab = +id.slice(3)
      paint()
      ui.querySelector<HTMLElement>(`[data-do="${CSS.escape(id)}"]`)?.focus({ preventScroll: true })
      return
    }
    if (id.startsWith('bind')) {
      bind = +id.slice(4)
      toast('Press a key for ' + actions[bind])
      return
    }
    switch (id) {
      case 'start':
      case 'resume':
        start(id === 'resume')
        break
      case 'menu':
        persist()
        parked = true
        stack.length = 0
        placeAtStart(false)
        open('menu', false)
        break
      case 'back':
        back()
        break
      case 'recover':
        returnToRoad()
        back()
        break
      case 'auto':
        if (menu.mode === 'ride') ridingInput.set(performance.now(), 'auto', 10, true)
        else {
          toggle()
          paint(true)
          persist()
        }
        break
      case 'mute':
        c.mute = !c.mute
        paint(true)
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
        redraw({ ...selected(), seed: Math.floor(Math.random() * 999999999) + 1 })
        paint()
        break
      case 'link':
        void navigator.clipboard
          .writeText(share(selected()))
          .then(() => toast('World link copied'))
          .catch(() => prompt('Copy world link', share(selected())))
        break
      case 'prev':
      case 'next':
        selectBike((c.bike + (id === 'prev' ? bikes.length - 1 : 1)) % bikes.length, id)
        break
      case 'defaults':
        c.keys = [...defaults.keys]
        paint(true)
        break
      case 'capture':
        capture()
        break
      case 'hide':
        menu.hidden = true
        paint()
        break
      case 'gas':
      case 'reverse':
      case 'brake':
      case 'rear':
      case 'left':
      case 'right':
        break
      default:
        open(id as Mode, true, id)
    }
    write(selected())
  }
  function selectBike(next: number, focus: string) {
    c.bike = next
    ride.state.gear = 1
    bike.select()
    paint(true)
    ui.querySelector<HTMLButtonElement>(`[data-do="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true })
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
    if (menu.mode === 'settings') paint(true)
    else open('settings')
  })
  const touchIds = ['gas', 'brake', 'left', 'right', 'rear']
  ui.addEventListener('pointerdown', (e) => {
    delete document.documentElement.dataset.atlasPad
    const b = (e.target as HTMLElement).closest('button')
    const id = b?.dataset.do === 'reverse' ? 20 : touchIds.indexOf(b?.dataset.do ?? '')
    if (id >= 0) {
      b!.setPointerCapture(e.pointerId)
      ridingInput.set(e.timeStamp, 'touch-' + e.pointerId, id, true)
      sound.boot()
    }
  })
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    ui.addEventListener(event, (e) => {
      ridingInput.set(e.timeStamp, 'touch-' + e.pointerId, -1, false)
    })
  function change(e: Event) {
    const el = e.target as HTMLInputElement,
      key = el.dataset.key
    if (!key) return
    const v = el.type === 'checkbox' ? el.checked : Number(el.value)
    if (menu.mode === 'world' && worldDraft && atlasSettings.some((k) => k === key)) {
      if (el.nextElementSibling instanceof HTMLOutputElement)
        el.nextElementSibling.value =
          key === 'time' ? clock(+v) : String(v) + (key === 'rate' ? '×' : '')
      if (e.type === 'input' && (el.tagName === 'SELECT' || layoutKeys.some((k) => k === key))) return
      if (key === 'seed' && (!Number.isInteger(v) || +v < 1 || +v > 999999999)) {
        el.value = String(worldDraft.seed)
        return
      }
      Object.assign(worldDraft, { [key]: v })
      menu.updateAtlas(worldDraft, false, false)
      return
    }
    if (el.nextElementSibling instanceof HTMLOutputElement)
      el.nextElementSibling.value =
        key === 'time'
          ? String(Math.floor(+v)).padStart(2, '0') +
            ':' +
            String(Math.floor(+v * 60) % 60).padStart(2, '0')
          : String(v)
    const next = selected()
    const custom = ['scale', 'density', 'shadow'].includes(key)
    const rebuild =
      (custom && next.quality !== 5) ||
      [
        'bends',
        'width',
        'hills',
        'peaks',
        'biome',
        'quality',
        'density',
        'surface',
        'trail',
        'seed',
      ].includes(key)
    if (e.type === 'input' && (rebuild || el.tagName === 'SELECT')) return
    if (key === 'seed' && (+v < 1 || +v > 999999999 || !Number.isInteger(+v))) {
      el.value = String(next.seed)
      return
    }
    if (key in c)
      Object.assign(rebuild && key !== 'scale' && key !== 'shadow' ? next : c, { [key]: v })
    else if (key in view) Object.assign(view, { [key]: v })
    else Object.assign(menu, { [key]: v })
    if (key.startsWith('fps')) menu.setMeter()
    if (key === 'dynamic') menu.updateMinimum()
    if (key === 'time' || key === 'weather') snap = parked || menu.mode === 'photo'
    if (key === 'time' && menu.mode === 'quick') {
      const quickTime = ui.querySelector('[data-quick-time]')
      if (quickTime) quickTime.textContent = clock(c.time)
    }
    if (key === 'biome') {
      if (next.biome === FJORD) c.time = 16.55
      else if (next.biome === 9) c.time = 22
      else if (c.time === 22) c.time = 17.7
      c.weather = [0, 1, 4, 1, 0, 7, 2, 0, 9, 12, 2, 0, 1, 2, 3][next.biome]
      snap = true
    }
    if (key === 'stripe' || key === 'panniers') bike.select()
    if (key === 'cruise' || key === 'style') ride.predict = 0
    if (key === 'quality' && +v !== 5) {
      c.shadow = [0, 1, 2, 2, 3][+v]
      next.density = [0.25, 0.55, 1, 1.2, 1.5][+v]
      c.scale = [0.66, 0.82, 1, 1.13, 1.28][+v]
    }
    if (custom) next.quality = 5
    if (rebuild) redraw(next)
    if (key === 'biome' || key === 'quality') paint(true)
    if (['quality', 'scale', 'shadow', 'dynamic', 'minScale', 'limit'].includes(key)) quality()
    if (key === 'touch') resize()
    write(selected())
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
        returnToRoad()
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
    if (!ready) return
    if (e.altKey || e.metaKey) return
    delete document.documentElement.dataset.atlasPad
    if (bind >= 0) {
      e.preventDefault()
      if (e.code === 'Escape') {
        bind = -1
        toast('Binding unchanged')
        return
      }
      const old = c.keys.indexOf(e.code)
      if (old !== -1) c.keys[old] = c.keys[bind]
      c.keys[bind] = e.code
      bind = -1
      write(selected())
      paint(true)
      toast('Controls updated')
      return
    }
    if (e.code === 'Escape') {
      e.preventDefault()
      if (!e.repeat) back()
      return
    }
    if (
      (e.target instanceof HTMLButtonElement || (e.target instanceof HTMLElement && e.target.matches('summary'))) &&
      ['Enter', 'Space'].includes(e.code) &&
      (menu.mode !== 'ride' || e.target === menu.meter)
    )
      return
    if (e.code !== 'Escape' && ['INPUT', 'SELECT'].includes((e.target as HTMLElement)?.tagName))
      return
    if (menu.mode === 'world' &&
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.code)) {
      const focused = e.target as HTMLElement
      if (!focused.closest('.atlas-options') && !focused.closest('summary')) {
        e.preventDefault()
        stepWorld(['ArrowLeft', 'ArrowUp', 'Home'].includes(e.code) ? -1 : 1,
          e.code === 'Home' || e.code === 'End')
        return
      }
    }
    if (menu.mode === 'menu') {
      if (e.code === 'Enter') {
        if (!e.repeat) ui.querySelector<HTMLButtonElement>(homePrimary)?.click()
        return
      }
      if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault()
        const all = [...ui.querySelectorAll<HTMLButtonElement>('.home-actions button, .home-shortcuts button')]
        if (!all.length) return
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
      if (menu.mode === 'ride' && (i <= 6 || i === 10 || i === 20)) {
        ridingInput.set(e.timeStamp, e.code, i, true)
      } else {
        keys.add(i)
        command(i)
      }
    }
  })
  window.addEventListener('keyup', (e) => {
    keys.delete(keyIndex(e.code))
    if (menu.mode === 'ride') ridingInput.set(e.timeStamp, e.code, -1, false)
  })
  window.addEventListener('blur', () => {
    keys.clear()
    ridingInput.clear()
  })
  window.addEventListener('resize', () => {
    display.reset()
    resolution.pause()
    resize()
  })
  document.addEventListener('fullscreenchange', () => {
    paint(true)
    resize()
  })
  window.addEventListener('pagehide', persist)
  document.addEventListener('visibilitychange', () => {
    keys.clear()
    ridingInput.clear()
    persist()
    previous = report = count = 0
    accumulator = 0
    presentation.reset()
    resolution.pause()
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
  let atlasButtons = 0
  function menuInput() {
    const pad = navigator.getGamepads?.()[0]
    if (!pad) {
      atlasButtons = 0
      return
    }
    const pressed = (i: number) => Boolean(pad.buttons[i]?.pressed)
    const axes = [pad.axes[0] ?? 0, pad.axes[1] ?? 0]
    const bits = [+pressed(0), +pressed(1), +pressed(3), +(pressed(14) || axes[0] < -0.57),
      +(pressed(15) || axes[0] > 0.57), +(pressed(12) || axes[1] < -0.57),
      +(pressed(13) || axes[1] > 0.57)]
      .reduce((mask, bit, i) => mask | (bit << i), 0)
    const tap = bits & ~atlasButtons
    atlasButtons = bits
    // Keep the riding camera-button edge in sync while its control loop is paused.
    lastButtons = pad.buttons.slice(0, 6).reduce((mask, b, i) => mask | (+b.pressed << i), 0)
    if (!tap) return
    if (menu.mode === 'world') document.documentElement.dataset.atlasPad = '1'
    if (tap & 2) {
      back()
      return
    }
    const active = document.activeElement as HTMLElement | null
    if (menu.mode === 'world') {
      const apply = ui.querySelector<HTMLButtonElement>('[data-do="world-apply"]') ?? ui.querySelector<HTMLButtonElement>('[data-do="world-ride"]')
      if (tap & 4) apply?.click()
      else if (tap & 8) stepWorld(-1)
      else if (tap & 16) stepWorld(1)
      else if (tap & 32) apply?.focus()
      else if (tap & 64) worldDraft && menu.updateAtlas(worldDraft, true)
      else if (tap & 1) {
        if (active && ui.contains(active) && active.matches('button, summary')) active.click()
        else ui.querySelector<HTMLButtonElement>('.atlas-strip [aria-pressed="true"]')?.focus()
      }
      return
    }
    const buttons = [...ui.querySelectorAll<HTMLElement>(menu.mode === 'menu'
      ? '.home-actions button, .home-shortcuts button, .home-tools button'
      : 'button:not([disabled]), summary')].filter(el => {
      const collapsed = el.closest('details:not([open])')
      return el.getClientRects().length && (!collapsed || (el.matches('summary') && el.parentElement === collapsed))
    })
    if (!buttons.length) return
    if (tap & 1) (active && buttons.includes(active)
      ? active : ui.querySelector<HTMLElement>('.menu-primary, .primary') ?? buttons[0]).click()
    else if (tap & (8 | 16 | 32 | 64)) {
      const index = active ? buttons.indexOf(active) : -1, direction = tap & (8 | 32) ? -1 : 1
      const from = index < 0 && direction < 0 ? 0 : index
      buttons[(from + direction + buttons.length) % buttons.length].focus()
    }
  }

  function input(now: number, dt: number) {
    const pad = navigator.getGamepads?.()[0],
      axis = (i: number) => (Math.abs(pad?.axes[i] ?? 0) > 0.13 ? pad!.axes[i] : 0)
    const buttons = pad
      ? pad.buttons.slice(0, 6).reduce((a, b, i) => a + (b.pressed ? 1 << i : 0), 0)
      : 0
    gatedRideButtons &= buttons
    if (buttons & ~lastButtons & 1) command(9)
    lastButtons = buttons
    ridingInput.gamepad(
      now,
      axis(0),
      pad?.buttons[7]?.value ?? 0,
      pad?.buttons[6]?.value ?? 0,
      buttons & ~gatedRideButtons,
    )
    view.yaw -= axis(2) * dt * 2
    view.pitch = clamp(view.pitch + axis(3) * dt, -0.35, 1.15)
    view.look += ((+keys.has(7) - +keys.has(8)) * 1.48 - view.look) * (1 - Math.exp(-dt * 9))
  }
  function loop(now: number) {
    requestAnimationFrame(loop)
    display.observe(now)
    const idle = parked && menu.mode !== 'garage' && ready && mouse === -1
    const period = 1000 / (idle ? Math.min(c.limit, 30) : c.limit)
    // Allow for small variations in display refresh. Missing a 60 Hz slot
    // because of a 1 ms difference would turn it into a 33 ms frame.
    if (document.hidden || !frameDue(now, previous, due, period)) return
    due = previous && now - due < period ? due + period : now + period
    const dt = previous ? clamp((now - previous) / 1000, 0, 0.115) : 0.016
    previous = now
    if (ready && menu.mode !== 'ride') menuInput()
    if (menu.mode === 'world') {
      // The static atlas already covers the screen. Don't expend the frame
      // budget rendering the old world behind it while browsing a draft.
      sound.update(ride, atm, !parked, false)
      return
    }
    const m = ride.state,
      riding = menu.mode === 'ride',
      photo = menu.mode === 'photo'
    if (!freeWorld && world.activate(m.s)) installRoad()
    if (riding) {
      adaptation = undefined
      probe?.begin(now, dt)
      // A world rebuild or late worker must not move the bike behind a
      // frozen image. Keep the last pose and discard only the wait time.
      if (freeWorld ? !freeWorld.covers(m.d, -m.s) : !world.coversRide(m.s)) {
        if (freeWorld) freeWorld.stream(m.d, -m.s, originAt(m.d), -originAt(m.s))
        else world.stream(m.s, originAt(m.s))
        resolution.pause()
        previous = due = 0
        probe?.finish(false, accumulator / step)
        return
      }
      input(now, dt)
      accumulator += dt
      while (accumulator >= step) {
        const beforeGear = m.gear, beforeHits = ride.collisions
        const controls = ridingInput.at(now - (accumulator - step) * 1000, command)
        probe?.tick(controls)
        presentation.beforeStep()
        const moving = m.v > 0
        ride.tick(controls, atm.wet, atm.snow)
        if (moving && !m.v && now > hillHint && ride.offRoad && !m.auto && !controls.reverse && ride.pose().grade > 0.12) {
          hillHint = now + 8000
          toast(matchMedia('(pointer: coarse)').matches
            ? 'Hold Rev to back down · Brake to hold'
            : 'Hold ' + c.keys[20].replace('Key', '') + ' to back down · Brake to hold')
        }
        if (beforeGear !== m.gear && ride.shiftDelay > 0) sound.shift(m.clock)
        if (!freeWorld) world.checkScenery(ride, presentation.previous)
        if (!freeWorld && collision(ride, presentation.previous.d)) {
          trail.reset()
          presentation.reset()
          view.instant = true
          toast('Back on the road')
        }
        if (ride.collisions !== beforeHits) ride.cancelFlight()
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
    originX = freeWorld ? originAt(visual.state.d) : 0
    // Free-roam rebases both horizontal axes; road streaming retains its measured sweep.
    if (freeWorld) freeWorld.stream(visual.state.d, -station, originX, -origin)
    else world.stream(station, origin, riding ? visual.state : undefined, cam)
    if (freeWorld ? !freeWorld.covers(visual.state.d, -station) : (
      !world.chunks.has(world.last) || !world.chunks.has(world.last - 1) || (!ready && !world.nearDetailReady())
    )) {
      if (riding) {
        resolution.pause()
        probe?.finish(false, accumulator / step)
      }
      return
    }
    // Changing a canvas's backing size clears it. Apply any scale change
    // before drawing a ready frame, never between rendering and presentation.
    if (c.dynamic && riding) {
      adaptation = resolution.sample(now, c.limit, c.minScale, display.hz)
      if (adaptation && adaptation.scale !== adaptation.previous) {
        updateEffects()
        resize()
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
      originX,
    )
    view.update(visual, bike, dt, menu.mode, parked)
    const flash = atm.update(
      photo ? 0 : dt,
      cam,
      bike.root.position,
      station,
      snap,
      film.reduced,
      visual.state.d,
      freeWorld ? { x: originX, north: origin } : undefined,
    )
    bike.assets.surfaceWater.value = atm.wet
    const kit = bike.pilot.weather.value
    kit.x = atm.wet
    kit.y = atm.snow
    if (parked) kit.z = 0
    else if (riding) {
      const dust = (visual.state.lift > 0 ? 0 : visual.dirt) * clamp(Math.abs(visual.state.v) / 12) * (1 - atm.wet) * (1 - atm.snow)
      kit.z = damp(kit.z, dust, dust > kit.z ? 0.84 : 0.018 + atm.wet * 0.34, dt)
    }
    if (visual.bike.id === 'atlas') {
      const load = bike.assets.atlasResidue.value
      if (parked) load.set(0, 0)
      else if (riding) {
        const speed = clamp(Math.abs(visual.state.v) / 12)
        const dust = (visual.state.lift > 0 ? 0 : visual.dirt) * speed * (1 - atm.snow) * (1 - atm.wet)
        load.x = damp(load.x, dust, dust > load.x ? 0.8 : 0.018 + atm.wet * 0.34, dt)
        load.y = damp(load.y, atm.snow * speed, 0.32, dt)
      }
    }
    if (!freeWorld) {
      world.groundShade.follow(bike)
      world.groundShade.refresh(bike.root.position, origin, world.canopyVersion, world.chunks)
    }
    const canopyUpdated = world.canopy.draw(
      renderer,
      scene,
      bike.root.position,
      atm.sun,
      origin,
      world.canopyVersion,
      !freeWorld && c.shadow > 0 ? atm.u.daylight.value * (1 - atm.clouds * 0.86) : 0,
      film.reduced,
    )
    // Reflection cameras use the full distant canopy. Detailed branches
    // only render on the main view layer.
    world.leafPass.value = -1
    const lakeUpdated = !freeWorld && atm.lake.capture(
      renderer,
      scene,
      cam,
      now,
      origin,
      film.reduced || c.quality === 0,
      snap,
      canopyUpdated,
    )
    spray.update(visual, atm, parked || menu.mode === 'garage')
    trail.update(visual, atm, origin, canvas.height, parked || menu.mode === 'garage', originX)
    snap = false
    sound.rev *= Math.exp(-dt * 1.44)
    sound.update(ride, atm, !parked && !riding && menu.mode !== 'garage', flash)
    renderer.toneMappingExposure = menu.exposure
    const filter = ['none', 'sepia(.25) saturate(1.2)', 'grayscale(1)'][menu.grade]
    if (canvas.style.filter !== filter) canvas.style.filter = filter
    if (menu.mode === 'ride') ui.classList.toggle('cinema', c.camera === 4 && m.auto)
    mirrors.draw(
      now,
      !freeWorld && !parked && !photo && menu.mode !== 'garage' && bike.onboard && c.quality > 0,
      bike,
      scene,
      renderer,
      film.reduced,
      canopyUpdated || lakeUpdated,
    )
    world.leafPass.value = 0
    // Render two distinct skeleton frames under the loader. Three updates the
    // bone texture at most once per renderer frame. The second pose exercises
    // the texture update path in addition to the initial allocation.
    if (!primed && parked) {
      // Restore the real menu after the browser has painted the HUD during
      // terrain generation. Keep it inert until the loader starts fading.
      paint()
      // Warm up the road-facing shader variants and the actual camera
      // transition while the loading screen still covers the framebuffer.
      const rotation = cam.quaternion.clone()
      const menuEye = cam.position.clone()
      const projection = cam.projectionMatrix.clone()
      const inverse = cam.projectionMatrixInverse.clone()
      const oldFov = cam.fov
      const oldView = cam.view
      cam.view = null
      cam.fov = c.fov + 10
      cam.updateProjectionMatrix()
      cam.position.set(0, 1.9, 4.32).applyQuaternion(bike.root.quaternion).add(bike.root.position)
      cam.quaternion.copy(bike.root.quaternion)
      bike.rider.visible = true
      bike.pilot.update(visual, bike.steer.quaternion, 0, false)
      // Compile the moving, zero-aperture resolve and wet-weather materials
      // while the loader is still opaque. Restore the actual forecast below.
      const rain = atm.drops.visible
      atm.drops.visible = spray.particles.visible = true
      // Include nearby static casters even when the small directional shadow
      // camera misses them at the spawn point. Restore normal culling at once.
      const casters: T.InstancedMesh[] = []
      for (const group of world.chunks.values())
        for (const o of group.children)
          if (o instanceof T.InstancedMesh && o.visible && o.castShadow && o.frustumCulled) {
            casters.push(o)
            o.frustumCulled = false
          }
      // Exercise both atlas halves and the live glass shader while the
      // loader is opaque. Release the glass again for the parked view.
      // A later camera switch still captures both sides at the new pose.
      if (c.quality > 0) mirrors.draw(now, true, bike, scene, renderer)
      // The first canyon guardrail can stream in at the 256 m rebase.
      // Compile its instanced shader and later scenery under the loader.
      const samples = new Map<T.Material, T.InstancedMesh>()
      const warm = (geometry: T.BufferGeometry, material: T.Material) => {
        if (samples.has(material)) return
        const sample = new T.InstancedMesh(geometry, material, 1)
        sample.receiveShadow = true
        sample.frustumCulled = false
        sample.position.copy(cam.position)
        sample.position.y -= 100
        samples.set(material, sample)
        scene.add(sample)
      }
      warm(world.turbine.geometry, world.turbine.material)
      assets.models.guardrail.traverse((o) => {
        if (o instanceof T.Mesh) warm(o.geometry, o.material)
      })
      // Precompile the non-instanced viaduct shader before the first
      // bridge enters the frustum, including on lower streaming distances.
      const archSample = new T.Mesh(world.cliff, world.concrete)
      if (c.biome === 1 || c.biome === 4 || c.biome === JOURNEY) {
        archSample.position.copy(cam.position)
        archSample.position.y -= 100
        archSample.frustumCulled = false
        archSample.receiveShadow = true
        scene.add(archSample)
      }
      const wash = new T.Mesh(world.cliff, world.wash)
      if (c.biome === JOURNEY) {
        warm(world.shelf, world.sediment)
        samples.get(world.sediment)!.setColorAt(0, new T.Color())
        warm(world.cliff, world.granite)
        samples.get(world.granite)!.setColorAt(0, new T.Color())
        wash.frustumCulled = false
        wash.position.copy(cam.position)
        wash.position.y -= 100
        scene.add(wash)
      }
      draw(0, true)
      wash.removeFromParent()
      archSample.removeFromParent()
      for (const sample of samples.values()) {
        scene.remove(sample)
        sample.dispose()
      }
      if (c.quality > 0) mirrors.draw(now, false, bike, scene, renderer)
      for (const o of casters) o.frustumCulled = true
      atm.drops.visible = rain
      spray.particles.visible = false
      cam.projectionMatrix.copy(projection)
      cam.projectionMatrixInverse.copy(inverse)
      cam.view = oldView
      cam.fov = oldFov
      cam.position.copy(menuEye)
      cam.quaternion.copy(rotation)
      bike.rider.visible = false
      primed = true
      return
    }
    if (!ready && parked) {
      // The first moving frame still sees the rider from the menu side.
      // Exercise this close-up, including the skinned rider and shadow,
      // before hiding the rider for the parked composition.
      bike.rider.visible = true
      bike.pilot.update(visual, bike.steer.quaternion, 0, false)
      draw(0, true)
      bike.rider.visible = false
    }
    draw(dt)
    if (now - lastHud > 48) {
      menu.hud(ride, atm, routeName(m.s))
      lastHud = now
    }
    if (!ready) {
      previous = 0
      ready = true
      ui.inert = false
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
            c.dynamic
              ? 'Adaptive ' +
                Math.round(resolution.scale * 100) +
                '%  ·  min ' +
                c.minScale +
                '%  ·  ' +
                (resolution.lastChange?.reason ?? 'base')
              : 'Fixed resolution',
            info.render.calls + ' calls  ' + info.render.triangles + ' triangles',
            freeWorld ? freeWorld.tileCount + ' off-road tiles' : world.chunks.size +
              ' chunks  ' + world.pending.size + ' pending  ' + world.ms.toFixed(1) + ' ms',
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
    if (riding) probe?.finish(true, accumulator / step)
  }
  if (c.offroad) {
    redraw({ ...c }, true)
    placeAtStart(false)
    freeWorld?.stream(ride.state.d, -ride.state.s)
  } else world.stream(0, 0)
  quality()
  // First rasterization of the map, tachometer and speed glyphs can block
  // the browser compositor. Exercise the actual layout under the opaque
  // loader without starting a simulation, audio playback or an input mode.
  ui.inert = true
  const instruments = new Interface(c, view)
  instruments.mode = 'ride'
  instruments.render()
  instruments.hud(ride, atm, routeName(ride.state.s))
  if (import.meta.env.DEV || import.meta.env.MODE === 'benchmark')
    Object.assign(window, {
      aether: {
        ride,
        world,
        get freeWorld() { return freeWorld },
        view,
        bike,
        atm,
        menu,
        renderer,
        sound,
        ...(import.meta.env.MODE === 'benchmark' && {
          lightStudy: async () => (await import('./light-study')).lightStudy(atm,film,renderer),
        }),
        ...(probe && { probe, mirrors, film }),
        resolution,
        metrics: () => ({
          fps,
          frame,
          origin,
          originX,
          scale: resolution.scale,
          reduced: film.reduced,
          adaptation,
        }),
      },
    })
  requestAnimationFrame(loop)
}
init().catch((e) => {
  console.error(e)
  loader.querySelector('span')!.textContent = 'Unable to load this ride. ' + e.message
})
