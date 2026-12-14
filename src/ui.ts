import {
  createElement,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  Play,
  RotateCcw,
  Globe2,
  Settings2,
  Pause,
  Keyboard,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Sunset,
  CloudSun,
  CloudRain,
  Sun,
  Moon,
  Snowflake,
  MountainSnow,
  Warehouse,
  Camera,
  Navigation,
  Link2,
  Plus,
  Check,
  Shuffle,
  EyeOff,
  AudioLines,
  SlidersHorizontal,
  Bike,
  CloudFog,
  X,
} from 'lucide'
import {
  actions,
  bikes,
  cameras,
  clock,
  colors,
  toSpeed,
  unit,
  weathers,
  worlds,
  type Settings,
} from './config'
import type { Ride } from './physics'
import type { Atmosphere } from './atmosphere'
import type { Snapshot } from './storage'
import type { View } from './machine'
const icons = {
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  Play,
  RotateCcw,
  Globe2,
  Settings2,
  Pause,
  Keyboard,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Sunset,
  CloudSun,
  CloudRain,
  Sun,
  Moon,
  Snowflake,
  MountainSnow,
  Warehouse,
  Camera,
  Navigation,
  Link2,
  Plus,
  Check,
  Shuffle,
  EyeOff,
  AudioLines,
  SlidersHorizontal,
  Bike,
  CloudFog,
  X,
}
type Icon = keyof typeof icons
const icon = (id: Icon) => createElement(icons[id]).outerHTML
const btn = (id: string, text: string, i?: Icon, style = '') =>
  `<button data-do="${id}" class="${style}">${i ? icon(i) : ''}${text}</button>`
const circle = (id: string, i: Icon, text: string) =>
  `<button class="circle" data-do="${id}" aria-label="${text}" title="${text}">${icon(i)}</button>`
const wordmark = `<svg viewBox="0 0 564 85" class="wordmark" role="img" aria-label="AETHER"><g fill="currentColor" transform="translate(16 2) skewX(-11)">
<path d="M-1 80 39 0h23l38 80H78L51 20 34 56h28l7 15H27l-5 9z"/>
<path id="e" d="M108 0h74v16h-74zm0 32h68v15h-48v17h54v16h-74z"/>
<path d="M193 0h81v17h-30v63h-21V17h-30zM286 0h20v31h41V0h20v80h-20V48h-41v32h-20z"/>
<use href="#e" x="275"/>
<path fill-rule="evenodd" d="M473 0h49q26 0 26 25 0 19-17 23l21 32h-24l-19-29h-16v29h-20V34h46q9 0 9-9t-9-9h-46z"/></g></svg>`
export type Mode =
  'menu' | 'ride' | 'pause' | 'garage' | 'world' | 'settings' | 'keys' | 'photo' | 'quick'
export const ui = document.querySelector<HTMLDivElement>('#ui')!
let toastId = 0
export function toast(msg: string) {
  const e = document.querySelector<HTMLDivElement>('#note')!
  e.textContent = msg
  e.classList.add('show')
  clearTimeout(toastId)
  toastId = window.setTimeout(() => e.classList.remove('show'), 2150)
}
const condition = (c: Settings, a: Atmosphere): Icon =>
  a.condition === 9
    ? 'Snowflake'
    : a.rain > 0.1
      ? 'CloudRain'
      : a.haze > 0.5
        ? 'CloudFog'
        : c.time > 19 || c.time < 5
          ? 'Moon'
          : c.time > 16 || c.time < 8
            ? 'Sunset'
            : a.clouds > 0.2
              ? 'CloudSun'
              : 'Sun'
export const hudTab = 3
export class Interface {
  private touch = matchMedia('(pointer: coarse)')
  readonly meter = document.querySelector<HTMLButtonElement>('#fps-meter')!
  private fps = document.getElementById('fps')!
  private frameTime = document.getElementById('frame-time')!
  setMeter() {
    const c = this.c
    const root = document.documentElement
    root.dataset.corner = ['top-right', 'top-left', 'bottom-right', 'bottom-left'][c.fpsCorner]
    root.dataset.meter = ['compact', 'text', 'time'][c.fpsStyle]
    root.style.setProperty('--fps-size', [12, 15, 19][c.fpsSize] + 'px')
    root.style.setProperty('--fps-color', ['#d1fa7d', '#ffffff', '#ffca71', '#97e6ff'][c.fpsColor])
    this.meter.hidden = false
  }
  updateMeter(rate: number) {
    const value = Math.round(rate).toString()
    if (this.fps.textContent !== value) this.fps.textContent = value
    this.frameTime.textContent = (1000 / rate).toFixed(1) + ' ms'
  }
  updateMinimum() {
    const minimum = ui.querySelector<HTMLInputElement>('input[data-key="minScale"]')
    if (minimum) minimum.disabled = !this.c.dynamic
  }
  mode: Mode = 'menu'
  tab = 0
  hideRider = false
  exposure = 1
  grade = 0
  resolution = 1
  hidden = false
  constructor(
    public c: Settings,
    public view: View,
  ) {}
  render(saved?: Snapshot, c = this.c) {
    const { mode } = this
    ui.className = mode + (this.hidden ? ' hidden' : '')
    const tools = `<div class="tools">${circle('keys', 'Keyboard', 'Controls')}${circle('mute', c.mute ? 'VolumeX' : 'Volume2', c.mute ? 'Unmute' : 'Mute')}${circle('full', document.fullscreenElement ? 'Minimize' : 'Maximize', 'Toggle fullscreen')}</div>`
    const close = (name: string, caption = '') =>
      `<header><div>${caption ? `<small>${caption}</small>` : ''}<h2>${name}</h2></div>${circle('back', 'X', 'Close')}</header>`
    const row = (label: string, key: string, control: string) =>
      `<label class="row"><span>${label}</span>${control.replace('<input', '<input data-key="' + key + '"').replace('<select', '<select data-key="' + key + '"')}</label>`
    const val = (k: string) => Number(c[k as keyof Settings])
    const select = (label: string, k: string, list: string[], v = val(k)) =>
      row(
        label,
        k,
        '<select>' +
          list
            .map((l, i) => `<option value="${i}" ${v === i ? 'selected' : ''}>${l}</option>`)
            .join('') +
          '</select>',
      )
    const check = (label: string, k: string, v = val(k)) =>
      row(label, k, '<input type="checkbox" ' + (v ? 'checked' : '') + '>')
    const range = (
      label: string,
      k: string,
      min = 0,
      max = 1,
      step = 0.05,
      v = val(k),
      suffix = '',
    ) =>
      row(
        label,
        k,
        `<div class="slider"><input type="range" min="${min}" max="${max}" step="${step}" value="${v}"><output>${k === 'time' ? clock(v) : v + suffix}</output></div>`,
      )
    const world = select('Environment', 'biome', worlds),
      weather = select('Weather', 'weather', weathers),
      time = range('Time of day', 'time', 0, 23.99, 0.01)
    const auto = range('Cruise · km/h', 'cruise', 20, 200, 5),
      cam = select('Camera', 'camera', cameras)
    const quality = select('Quality', 'quality', [
      'Low',
      'Medium',
      'High',
      'Ultra',
      'Cinematic',
      'Custom',
    ])
    const controls = btn('keys', 'Controls', 'Keyboard', 'secondary')
    let html = ''
    if (mode === 'menu') {
      const start = btn(
        'start',
        saved ? 'New ride' : 'Ride' + icon('ArrowRight'),
        saved ? 'Plus' : undefined,
        saved ? '' : 'primary',
      )
      const resume = saved
        ? btn('resume', 'Continue' + icon('ArrowRight'), undefined, 'primary')
        : ''
      ui.innerHTML = `<div class="shade"></div>
        <div class="place">${icon('MountainSnow')}<b id="place"></b><span id="weather"></span></div>
        ${tools}
        <main>
          <div class="title"><span>Endless rides</span>${wordmark}</div>
          <div class="actions">
            <nav aria-label="Main menu">${resume}${start}
              ${btn('garage', 'Garage', 'Warehouse')}${btn('world', 'Worlds', 'Globe2')}${btn('settings', 'Settings', 'Settings2')}
            </nav>
            <div class="picker" role="group" aria-label="Motorcycle">
              ${circle('prev', 'ChevronLeft', 'Previous bike')}
              <div><strong>${bikes[c.bike].name}</strong><div aria-hidden="true">${bikes.map((_, i) => `<i class="${i === c.bike ? 'selected' : ''}"></i>`).join('')}</div></div>
              ${circle('next', 'ChevronRight', 'Next bike')}
            </div>
          </div>
        </main>`
      if (saved) {
        const distance = (saved.m.km * (c.mph ? 0.621371 : 1)).toFixed(1) + (c.mph ? ' mi' : ' km')
        ui.querySelector<HTMLButtonElement>('[data-do="resume"]')!.title =
          bikes[saved.c.bike].name + ' · ' + worlds[saved.c.biome] + ' · ' + distance
      }
      return
    }
    if (mode === 'ride') {
      ui.innerHTML = `<div class="rideHUD h${c.hud}">
   <div class="tools"><span id="weather"></span>${circle('quick', 'SlidersHorizontal', 'Quick settings')}${circle('pause', 'Pause', 'Pause')}</div>
   <button data-do="auto" id="auto"></button>
   <aside><svg viewBox="0 0 175 104"><path id="route" stroke="white" stroke-width="4" fill="none" stroke-linecap="round"/><path id="rider-pin" d="m87 75-8 17 8-4 8 4z" fill="#d2fc75"/></svg>
   <b id="place"></b><span id="distance"></span></aside>
   <div id="dial"><svg viewBox="0 0 220 182"><path d="M19 154A101 101 0 1 1 201 154" stroke="#ffffff44"/><path d="M19 154A101 101 0 1 1 201 154" id="rpm" pathLength="100"/><path d="M203 73A101 101 0 0 1 201 154" stroke="#f46448"/></svg><strong id="speed"></strong><small>${c.mph ? 'MPH' : 'KM/H'}</small><b id="gear"></b></div></div>
   <div class="touch">${btn('left', '', 'ChevronLeft')}${btn('right', '', 'ChevronRight')}${btn('auto', '', 'Navigation')}${btn('rear', 'Rear')}${btn('brake', 'Brake')}${btn('gas', 'Ride')}</div>`
      return
    }
    if (mode === 'pause')
      html =
        close('Paused') +
        btn('back', 'Resume ride', 'Play', 'primary') +
        btn('recover', 'Return to road', 'RotateCcw') +
        btn('world', 'Worlds', 'Globe2') +
        btn('garage', 'Garage', 'Warehouse') +
        btn('photo', 'Photo Mode', 'Camera') +
        btn('settings', 'Settings', 'Settings2') +
        controls +
        btn('menu', 'Save & exit', 'ArrowLeft')
    if (mode === 'garage') {
      const b = bikes[c.bike]
      html =
        close('Garage', 'Motorcycles · 0' + (c.bike + 1) + ' / 06') +
        `<div class="cycle">${circle('prev', 'ChevronLeft', 'Previous bike')}<div><h3>${b.name}</h3>${b.type}</div>${circle('next', 'ChevronRight', 'Next bike')}</div>
   <div class="spec">${b.engine}<br>${b.hp} hp &nbsp; / &nbsp; ${b.mass} kg &nbsp; / &nbsp; ${b.torque} Nm</div><small>Factory paint</small>
   <div class="swatches">${colors.map((color, i) => `<button aria-label="${['Vermilion', 'Acid', 'Pearl', 'Azure', 'Pine', 'Graphite', 'Amber'][i]}" class="${c.paint === i ? 'chosen' : ''}" data-do="paint${i}" style="background:${color}"></button>`).join('')}</div>` +
        check('Contrast stripe', 'stripe') +
        (b.id === 'atlas' ? check('Side panniers', 'panniers') : '') +
        select('Sound profile', 'voice', ['Bike engine', '900 twin · 270°']) +
        btn('rev', 'Preview engine', 'AudioLines', 'secondary') +
        btn('back', 'Select motorcycle', 'Check', 'primary')
    }
    if (mode === 'world')
      html =
        close('Worlds') +
        btn('journey', 'Endless Journey · 12 landscapes', 'Globe2', 'secondary') +
        btn('fjord', 'Fjord Road · Twin & rider view', 'MountainSnow', 'secondary') +
        world +
        `<div class="seed"><label>Seed <input type="number" min="1" max="999999999" data-key="seed" value="${c.seed}"></label>${circle('roll', 'Shuffle', 'Random seed')}${circle('link', 'Link2', 'Copy world link')}</div>` +
        time +
        weather +
        range('Clock speed', 'rate', 0, 240, 1, c.rate, '×') +
        range('Curves', 'bends', 0, 1.6, 0.1) +
        range('Elevation', 'hills', 0, 1.6, 0.1) +
        range('Mountains', 'peaks', 0.3, 1.6, 0.1) +
        range('Road width · m', 'width', 6, 11, 0.2) +
        select('Surface', 'surface', ['Asphalt', 'Gravel']) +
        btn('back', 'Use this world', 'Check', 'primary')
    if (mode === 'quick')
      html =
        close('Quick settings', 'On the road') +
        btn('auto', 'Toggle auto-ride', 'Navigation', 'secondary') +
        auto +
        cam +
        time +
        weather +
        world +
        range('Curves', 'bends', 0, 1.6, 0.1) +
        quality +
        range('Engine', 'engine') +
        btn('garage', 'Change motorcycle', 'Bike') +
        btn('settings', 'All settings', 'Settings2')
    if (mode === 'keys')
      html =
        close('Controls', 'Select a key to rebind') +
        `<p class="ride-tips"><b>Burnout</b> Stop in first gear. Hold brake and throttle together. Release the brake to launch.<br><b>Drift</b> Above ${unit(29, c.mph)} ${c.mph ? 'mph' : 'km/h'}, hold the rear brake (RB/R1 on a controller) while turning. Add throttle to sustain the slide. Release the rear brake to regain grip.</p>` +
        actions
          .map(
            (label, i) =>
              `<div class="row">${label}${btn('bind' + i, c.keys[i].replace('Key', ''), 'Keyboard', 'key')}</div>`,
          )
          .join('') +
        btn('defaults', 'Reset bindings', 'RotateCcw', 'secondary')
    if (mode === 'settings') {
      const panes = [
        select('Riding mode', 'handling', ['Relaxed', 'Sport', 'Simulation']) +
          check('Manual shifting', 'manual') +
          check('Road edge assist', 'assist') +
          check('Anti-lock brakes', 'abs') +
          check('Traction control', 'traction') +
          select('Auto-ride style', 'style', ['Scenic', 'Relaxed', 'Touring', 'Sport']) +
          auto +
          cam +
          range('Field of view', 'fov', 44, 86, 1) +
          range('Speed FOV boost · °', 'speedFov', 0, 10, 1) +
          check('Reduced camera motion', 'reducedMotion') +
          range('Camera distance', 'distance', 0.7, 1.7) +
          range('Camera height', 'height', 0.7, 1.6) +
          controls,
        quality +
          range('Resolution', 'scale', 0.5, 1.5, 0.05) +
          check('Adaptive resolution', 'dynamic') +
          range('Minimum scale · %', 'minScale', 50, 100, 5) +
          check('Filmic lighting · High and up', 'film') +
          range('Motion blur', 'blur') +
          select('Shadows', 'shadow', ['Off', 'Soft', 'Detailed', 'Very high']) +
          range('Vegetation', 'density', 0.2, 1.5, 0.1) +
          range('Frame limit', 'limit', 30, 120, 15) +
          check('Lightning flashes', 'flash') +
          check('Diagnostics', 'stats'),
        check('Mute audio', 'mute') +
          select('Sound profile', 'voice', ['Bike engine', '900 twin · 270°']) +
          ['engine', 'exhaust', 'wind', 'ambient', 'rain', 'music', 'ui']
            .map((k, i) =>
              range(
                ['Engine', 'Exhaust', 'Wind', 'Environment', 'Weather', 'Music', 'Interface'][i],
                k,
              ),
            )
            .join(''),
        '<small>FPS meter</small>' +
          select('Corner', 'fpsCorner', ['Top right', 'Top left', 'Bottom right', 'Bottom left']) +
          select('Style', 'fpsStyle', ['Compact', 'Text only', 'FPS + frame time']) +
          select('Size', 'fpsSize', ['Small', 'Medium', 'Large']) +
          select('Color', 'fpsColor', ['Lime', 'White', 'Amber', 'Ice blue']) +
          '<small>Ride display</small>' +
          select('HUD', 'hud', ['Full', 'Minimal', 'Off']) +
          check('Show MPH', 'mph') +
          range('Touch size', 'touch', 0.7, 1.4),
      ]
      html =
        close('Settings') +
        '<div class="tabs">' +
        ['Riding', 'Display', 'Sound', 'HUD']
          .map((v, i) => btn('tab' + i, v, undefined, this.tab === i ? 'live' : ''))
          .join('') +
        '</div>' +
        panes[this.tab]
    }
    if (mode === 'photo')
      html =
        close('Photo mode', 'Drag to orbit · Scroll to zoom') +
        range('Field of view', 'photoFov', 18, 95, 1, this.view.photoFov) +
        range('Camera lift', 'lift', -2, 4, 0.05, this.view.lift) +
        range('Pan', 'pan', -5, 5, 0.1, this.view.pan) +
        range('Lens blur', 'aperture', 0, 1, 0.05, this.view.aperture) +
        range('Exposure', 'exposure', 0.35, 2, 0.05, this.exposure) +
        select('Grade', 'grade', ['Natural', 'Warm', 'Monochrome'], this.grade) +
        time +
        weather +
        check('Hide rider', 'hideRider', +this.hideRider) +
        range('Capture scale', 'resolution', 1, 4, 1, this.resolution, '×') +
        btn('hide', 'Hide interface · H', 'EyeOff', 'secondary') +
        btn('capture', 'Save PNG', 'Camera', 'primary')
    ui.innerHTML = `<div class="panel">${html}</div>`
    this.updateMinimum()
  }
  hud(ride: Ride, atm: Atmosphere, place: string) {
    const m = ride.state,
      c = this.c
    const put = (id: string, v: string) => {
      const el = document.getElementById(id)
      if (el && el.textContent !== v) el.textContent = v
    }
    put('place', this.mode === 'ride' && ride.offRoad ? 'Off-road' : place)
    const weather = document.getElementById('weather')
    if (weather) {
      const key = condition(c, atm) + clock(c.time) + atm.temp
      if (weather.dataset.key !== key) {
        weather.dataset.key = key
        weather.innerHTML =
          icon(condition(c, atm)) + clock(c.time) + ' <span>' + atm.temp + '°C</span>'
      }
    }
    if (this.mode !== 'ride') return
    put('speed', String(toSpeed(m.v, c.mph)))
    put('gear', String(m.gear))
    put('distance', (m.km * (c.mph ? 0.621371 : 1)).toFixed(2) + (c.mph ? ' mi' : ' km'))
    put(
      'auto',
      m.auto
        ? 'Auto-ride   ·   ' + unit(c.cruise, c.mph) + (c.mph ? ' mph' : ' km/h')
        : m.burnout > 0.35 && m.wheelR > 2
          ? 'Burnout'
          : Math.abs(m.drift) > 0.18 && Math.abs(m.side) > m.v * 0.055
            ? 'Drifting'
            : (this.touch.matches ? '' : c.keys[10].replace('Key', '') + '   ·   ') +
              (ride.offRoad ? 'Rejoin road' : 'Auto-ride'),
    )
    document.getElementById('auto')!.classList.toggle('enabled', m.auto)
    document.getElementById('rpm')!.style.strokeDasharray = (100 * m.rpm) / ride.bike.red + ' 100'
    const p = ride.road.at(m.s)
    const zoom = Math.min(0.52, 60 / Math.max(1, Math.abs(m.d)))
    const x0 = 87 - zoom * m.d
    document
      .getElementById('rider-pin')!
      .setAttribute('transform', 'rotate(' + (m.heading * 180) / Math.PI + ' 87 85)')
    let path = 'M' + x0 + ' 85'
    for (let i = 1; i <= 32; i++) {
      const x = ride.road.lateral(m.s + i * 6)
      path +=
        ' L' + (x0 + ((x - p.x) * p.nx - i * 6 * p.nz) * zoom).toFixed(1) + ' ' + (85 - i * 2.5)
    }
    document.getElementById('route')!.setAttribute('d', path)
  }
}
