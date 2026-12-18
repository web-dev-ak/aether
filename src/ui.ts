import {
  createElement,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  Pause,
  Sunset,
  CloudSun,
  CloudRain,
  Sun,
  Moon,
  Snowflake,
  MountainSnow,
  Camera,
  Navigation,
  Link2,
  Check,
  Shuffle,
  EyeOff,
  SlidersHorizontal,
  CloudFog,
} from 'lucide'
import {
  clock,
  FJORD,
  JOURNEY,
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
import { Road } from './road'
import { worldPreviews } from './world-previews'
import { offroadCatalog, offroadEntry } from './offroad-catalog'
import { offroadTrailX } from './offroad-world'
import { renderHome, renderPause, renderQuick, renderControls } from './menu-surfaces'
import { renderSettings, renderGarage } from './menu-settings'
import { renderPhoto } from './menu-photo'
const icons = {
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  Pause,
  Sunset,
  CloudSun,
  CloudRain,
  Sun,
  Moon,
  Snowflake,
  MountainSnow,
  Camera,
  Navigation,
  Link2,
  Check,
  Shuffle,
  EyeOff,
  SlidersHorizontal,
  CloudFog,
}
type Icon = keyof typeof icons
const icon = (id: Icon) => createElement(icons[id]).outerHTML
const btn = (id: string, text: string, i?: Icon, style = '') =>
  `<button data-do="${id}" class="${style}">${i ? icon(i) : ''}${text}</button>`
const circle = (id: string, i: Icon, text: string) =>
  `<button class="circle" data-do="${id}" aria-label="${text}" title="${text}">${icon(i)}</button>`
export type Mode =
  'menu' | 'ride' | 'pause' | 'garage' | 'world' | 'settings' | 'keys' | 'photo' | 'quick'
export type MenuContext = {
  backLabel?: string
  distance?: number
  auto?: boolean
}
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
// Short, authored descriptions of the game's existing route art and surfaces.
const atlasCopy = [
  ['ALPINE / TARMAC', 'Mountain bends', 'Climb through clear lakes, pine valleys, and tight bends beneath the snowy peaks.'],
  ['HIGH DESERT / TARMAC', 'High-altitude passes', 'A narrow road between bare Himalayan slopes, distant snow and open sky.'],
  ['TROPICAL / TARMAC', 'Rainforest ridge', 'Follow a winding shelf road through dense broadleaf forest and the mist of the Ghats.'],
  ['VALLEY / TARMAC', 'Open meadows', 'Take the long way through wildflowers and green ridges, with room to watch the light change.'],
  ['COAST / TARMAC', 'Ocean cliffs', 'Ride the edge of the Pacific, with rocky headlands to one side and open water to the other.'],
  ['WOODLAND / TARMAC', 'Golden canopy', 'A quieter road under the reds and golds of an autumn forest.'],
  ['HILLS / TARMAC', 'Cherry blossoms', 'Flow through soft hills and flowering trees on a relaxed country ride.'],
  ['DESERT / TARMAC', 'Canyon curves', 'Thread the gaps between rust-colored cliffs and wide desert shelves.'],
  ['WINTER / TARMAC', 'Snow-lined bends', 'A cold route through snow-covered evergreens and open Nordic ridges.'],
  ['NIGHT / TARMAC', 'After dark', 'Follow the road markings and your headlight through the dark.'],
  ['MULTI-REGION / TARMAC', '12 changing landscapes', 'Start in the alpine country, then ride into forests, plains, canyons and new landscapes without stopping.'],
  ['FJORD / TARMAC', 'Waterfront sweepers', 'A road beside deep water, steep mountains and sheltered coves.'],
  ['PLAINS / TARMAC', 'Long horizons', 'Stretch out on open roads through golden grass and gently rolling country.'],
  ['FOREST / TARMAC', 'Deep evergreen cover', 'Ride beneath old trees, through shaded curves and occasional clearings.'],
  ['MOOR / TARMAC', 'Open uplands', 'A spare, sweeping route across grass, rock and exposed high country.'],
]
const atlasOrder = [JOURNEY, FJORD, ...worlds.map((_, i) => i).filter((i) => i !== JOURNEY && i !== FJORD)]
const routeNumber = (i: number) => String(i + 1).padStart(2, '0')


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
  updateAtlas(c: Settings, focus = false, scroll = true) {
    const root = ui.querySelector<HTMLElement>('.route-atlas')
    if (!root) return
    const off = offroadEntry(c.offroad)
    const id = off ? c.offroad : atlasCopy[c.biome] ? c.biome : JOURNEY
    const text = (selector: string, value: string) => {
      const element = root.querySelector(selector)
      if (element && element.textContent !== value) element.textContent = value
    }
    const [setting, character, description] = off
      ? [off.terrain, off.character, off.description] : atlasCopy[id]
    const art = off?.art ?? worldPreviews[id]
    const image = root.querySelector<HTMLImageElement>('[data-world-hero]')!
    if (art && image.getAttribute('src') !== art.image) image.src = art.image
    image.alt = art?.alt ?? ''
    image.style.objectPosition = art?.position ?? 'center'
    text('[data-world-title]', off?.name ?? worlds[id])
    text('[data-world-class]', setting)
    text('[data-world-character]', character)
    text('[data-world-description]', description)
    text('[data-world-count]', off
      ? routeNumber(id - 1) + ' / ' + offroadCatalog.length
      : routeNumber(atlasOrder.indexOf(id)) + ' / ' + worlds.length)
    text('[data-world-road]', off ? (c.trail ? 'Dirt trail' : 'No trail') : c.surface ? 'Gravel' : 'Asphalt')
    text('[data-trail-label]', c.trail ? 'Trail on' : 'Trail off')
    const trailToggle = root.querySelector<HTMLInputElement>('input[data-key="trail"]')
    if (trailToggle) trailToggle.checked = !!c.trail
    text('[data-world-seed]', String(c.seed))
    const strip = root.querySelector<HTMLElement>('.atlas-strip')!
    let selected: HTMLButtonElement | undefined
    for (const tile of strip.querySelectorAll<HTMLButtonElement>('[data-world]')) {
      const active = Number(tile.dataset.world) === id
      tile.setAttribute('aria-pressed', String(active))
      tile.tabIndex = active ? 0 : -1
      if (active) selected = tile
    }
    for (const input of root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-key]')) {
      const key = input.dataset.key as keyof Settings
      if (key === 'trail') continue
      const value = Number(c[key])
      const rendered = String(value)
      if (input.value !== rendered) input.value = rendered
      if (input.nextElementSibling instanceof HTMLOutputElement)
        input.nextElementSibling.value = key === 'time' ? clock(value) : value + (key === 'rate' ? '×' : '')
    }
    if (selected && scroll) {
      const a = strip.getBoundingClientRect(), b = selected.getBoundingClientRect()
      if (b.left < a.left + 3 || b.right > a.right - 3)
        strip.scrollLeft += b.left - a.left - (strip.clientWidth - b.width) / 2
    }
    if (focus) selected?.focus({ preventScroll: true })
    const road = off ? undefined : new Road(c)
    const points = Array.from({ length: 26 }, (_, i) =>
      off ? offroadTrailX(c.seed, (id - 1) as 0 | 1 | 2 | 3, -i * 40) : road!.lateral(i * 40))
    const min = Math.min(...points), width = Math.max(35, Math.max(...points) - min)
    const path = points
      .map((x, i) => (i ? 'L' : 'M') + (18 + 148 * (x - min) / width).toFixed(1) + ' ' + (106 - 3.6 * i).toFixed(1))
      .join('')
    root.querySelector('[data-world-trace]')?.setAttribute('d', off && !c.trail ? '' : path)
  }

  render(saved?: Snapshot, c = this.c, worldCanRide = true, context: MenuContext = {}) {
    const { mode } = this
    ui.className = mode + (this.hidden ? ' hidden' : '')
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
    const weather = select('Weather', 'weather', weathers),
      time = range('Time of day', 'time', 0, 23.99, 0.01)
    const backLabel = context.backLabel ?? 'Back'
    if (mode === 'menu') {
      ui.innerHTML = renderHome(c, saved)
      return
    }
    if (mode === 'ride') {
      const dirt = !!c.offroad
      ui.innerHTML = `<div class="rideHUD h${c.hud}${dirt ? ' free-roam-hud' : ''}">
   <div class="tools"><span id="weather"></span>${circle('quick', 'SlidersHorizontal', 'Ride Setup')}${circle('pause', 'Pause', 'Pause')}</div>
   ${dirt ? '<div class="roam-status"><span id="roam-heading"></span><span id="roam-surface"></span></div>' : '<button data-do="auto" id="auto"></button>'}
   <aside><svg viewBox="0 0 175 104" ${dirt ? 'aria-label="Local trail map, north up" role="img"' : ''}>${dirt ? '<path class="roam-grid" d="M19 34h138M19 69h138M53 12v79M121 12v79"/><text x="87" y="12" text-anchor="middle" class="roam-north">N</text>' : ''}<path id="route" stroke="white" stroke-width="${dirt ? 2.5 : 4}" fill="none" stroke-linecap="round"/><path id="rider-pin" d="m87 75-8 17 8-4 8 4z" fill="#d2fc75"/></svg>
   <b id="place"></b><span id="distance"></span></aside>
   <div id="dial"><svg viewBox="0 0 220 182"><path d="M19 154A101 101 0 1 1 201 154" stroke="#ffffff44"/><path d="M19 154A101 101 0 1 1 201 154" id="rpm" pathLength="100"/><path d="M203 73A101 101 0 0 1 201 154" stroke="#f46448"/></svg><strong id="speed"></strong><small>${c.mph ? 'MPH' : 'KM/H'}</small><b id="gear"></b></div></div>
   <div class="touch${dirt ? ' touch-roam' : ''}">${btn('left', '', 'ChevronLeft')}${btn('right', '', 'ChevronRight')}${dirt ? '' : btn('auto', '', 'Navigation')}${btn('reverse', 'Rev')}${btn('rear', 'Rear')}${btn('brake', 'Brake')}${btn('gas', 'Ride')}</div>`
      return
    }
    if (mode === 'pause') {
      ui.innerHTML = renderPause(c, context.distance, context.auto)
      return
    }
    if (mode === 'garage') {
      ui.innerHTML = renderGarage(c, backLabel)
      return
    }
    if (mode === 'world') {
      const dirt = !!offroadEntry(c.offroad)
      const selected = dirt ? c.offroad : c.biome
      const ids = dirt ? offroadCatalog.map((_, i) => i + 1) : atlasOrder
      const cards = ids.map((id, i) => {
        const entry = dirt ? offroadEntry(id) : undefined
        const art = entry?.art ?? worldPreviews[id]
        const routeName = entry?.name ?? worlds[id]
        return `<button type="button" class="atlas-tile" data-do="${dirt ? 'offroad' : 'world'}-pick-${id}" data-world="${id}" tabindex="${id === selected ? 0 : -1}" aria-pressed="${id === selected}">
          <img src="${art.image}" alt="" loading="${i < 6 || id === selected ? 'eager' : 'lazy'}" decoding="async" style="object-position:${art.position ?? 'center'}">
          <span class="atlas-tile-number" aria-hidden="true">${routeNumber(i)}</span><span class="atlas-tile-name">${routeName}</span>
        </button>`
      }).join('')
      const advanced =
        `<div class="seed"><label>Seed <input type="number" min="1" max="999999999" data-key="seed" value="${c.seed}"></label>${circle('roll', 'Shuffle', 'Random seed')}${circle('link', 'Link2', 'Copy world link')}</div>` +
        time + weather + range('Clock speed', 'rate', 0, 240, 1, c.rate, '×') +
        (dirt ? '' : range('Curves', 'bends', 0, 1.6, 0.1) + range('Elevation', 'hills', 0, 1.6, 0.1) +
        range('Mountains', 'peaks', 0.3, 1.6, 0.1) + range('Road width · m', 'width', 6, 11, 0.2) +
        select('Surface', 'surface', ['Asphalt', 'Gravel']) +
        btn('fjord', 'Fjord signature setup', 'MountainSnow', 'secondary'))
      ui.innerHTML = `<main class="route-atlas${dirt ? ' atlas-dirt' : ''}" aria-label="Route Atlas">
        <div class="atlas-art"><img data-world-hero alt="" decoding="async" fetchpriority="high"></div>
        <header class="atlas-top">
          ${btn('back', backLabel, 'ArrowLeft', 'atlas-back')}
          <div class="atlas-modes" role="group" aria-label="Ride mode">
            <button type="button" data-do="world-onroad" aria-pressed="${!dirt}">On Road</button>
            <button type="button" data-do="world-offroad" aria-pressed="${dirt}">Off Road</button>
          </div>
          <details class="atlas-setup"><summary>${icon('SlidersHorizontal')}<span>${dirt ? 'Map setup' : 'Route setup'}</span></summary>
            <div class="atlas-options"><small>Draft settings</small><p>Changes apply when you use this world.</p>${advanced}</div>
          </details>
        </header>
        <section class="atlas-hero">
          <div class="atlas-copy" aria-live="polite">
            <p class="atlas-kicker"><span></span> ${dirt ? 'Off Road · Free Roam' : 'On Road · Route Atlas'} <i></i> <b data-world-count></b></p>
            <h1 data-world-title></h1>
            <p class="atlas-description" data-world-description></p>
            <div class="atlas-tags"><span data-world-class></span><span data-world-character></span></div>
            ${dirt ? '<label class="atlas-trail"><input type="checkbox" data-key="trail" aria-label="Show dirt trail"><span><strong data-trail-label></strong><small>Leave the trail any time, or turn it off for open terrain.</small></span></label>' : ''}
            <div class="atlas-actions">
              ${worldCanRide ? btn('world-ride', dirt ? 'Start off-road ride' : 'Ride this world', 'ArrowRight', 'primary atlas-ride') : ''}
              ${(!dirt || !worldCanRide) ? btn('world-apply', dirt ? 'Use this map' : 'Use this world', 'Check', worldCanRide ? 'atlas-confirm' : 'primary atlas-confirm') : ''}
            </div>
          </div>
          <div class="atlas-trace" aria-label="${dirt ? 'Optional trail trace' : 'Seed route trace for the first kilometre'}">
            <div><span>${dirt ? 'Trail trace' : 'Route trace'}</span><b>01 KM</b></div>
            <svg viewBox="0 0 180 120" aria-hidden="true"><path class="trace-grid" d="M17 15v94m36-94v94m36-94v94m36-94v94m36-94v94M12 19h156M12 43h156M12 67h156M12 91h156"/><path data-world-trace/></svg>
            <div><span data-world-road></span><b>#<span data-world-seed></span></b></div>
          </div>
        </section>
        <section class="atlas-deck" aria-label="Choose a world to preview">
          <header><div><small>${dirt ? 'MAP SELECT' : 'WORLD SELECT'}</small><strong>${dirt ? 'Choose where to explore' : 'Explore the open road'}</strong></div>
            <div class="atlas-deck-nav"><span class="atlas-hint atlas-key-hint">← → Preview · Esc Back</span><span class="atlas-hint atlas-pad-hint">D-pad Preview · B Back</span>
              ${circle('world-prev', 'ChevronLeft', 'Previous world')}${circle('world-next', 'ChevronRight', 'Next world')}</div>
          </header>
          <div class="atlas-strip" role="group" aria-label="World previews">${cards}</div>
          <footer><span>${dirt ? 'ORIGINAL TERRAIN ILLUSTRATION' : 'PREVIEW CAPTURED IN AETHER'}</span><span>${dirt ? 'The land keeps generating in every direction.' : 'Roads are generated from your seed.'}</span></footer>
        </section>
      </main>`
      this.updateAtlas(c)
      return
    }

    if (mode === 'quick') ui.innerHTML = renderQuick(c, context.auto)
    if (mode === 'keys') ui.innerHTML = renderControls(c, backLabel)
    if (mode === 'settings') {
      ui.innerHTML = renderSettings(c, this.tab, backLabel)
      this.updateMinimum()
    }
    if (mode === 'photo') {
      ui.innerHTML = renderPhoto({
        btn, range, select, check, time, weather, view: this.view,
        exposure: this.exposure, grade: this.grade, resolution: this.resolution,
        hideRider: this.hideRider, backLabel,
      })
    }
  }
  hud(ride: Ride, atm: Atmosphere, place: string) {
    const m = ride.state,
      c = this.c
    const put = (id: string, v: string) => {
      const el = document.getElementById(id)
      if (el && el.textContent !== v) el.textContent = v
    }
    const off = offroadEntry(c.offroad)
    put('place', off?.name ?? (this.mode === 'ride' && ride.offRoad ? 'Off-road' : place))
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
    put('speed', String(toSpeed(m.backSpeed || m.v, c.mph)))
    put('gear', m.backSpeed ? 'R' : String(m.gear))
    put('distance', (m.km * (c.mph ? 0.621371 : 1)).toFixed(2) + (c.mph ? ' mi' : ' km'))
    document.getElementById('rpm')!.style.strokeDasharray = (100 * m.rpm) / ride.bike.red + ' 100'
    if (off) {
      const heading = ((m.heading * 180 / Math.PI % 360) + 360) % 360
      const cardinal = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(heading / 45) % 8]
      put('roam-heading', cardinal + ' ' + (Math.round(heading) % 360) + '°')
      put('roam-surface', ride.onTrail ? 'ON TRAIL' : 'FREE ROAM')
      document.getElementById('rider-pin')!.setAttribute('transform', 'translate(0 -33) rotate(' + heading + ' 87 85)')
      const trail = ride.freeTerrain
      // The map stays north-up; the highlighted path uses the same world
      // coordinates as wheel contact and vanishes when the trail is disabled.
      const points: string[] = []
      if (c.trail && trail) {
        for (let i = -14; i <= 14; i++) {
          const x = 87 + (trail.trailX(-m.s - i * 16) - m.d) * 0.2
          const y = 52 - i * 2.7
          points.push((i === -14 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1))
        }
      }
      document.getElementById('route')!.setAttribute('d', points.join(' '))
      return
    }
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
