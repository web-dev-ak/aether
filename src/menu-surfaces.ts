import {
  createElement, ArrowLeft, ArrowRight, RotateCcw, Globe2, Settings2, Keyboard, Camera,
  Navigation, MountainSnow, Warehouse, Play, Check, CloudSun, Volume2,
  VolumeX, Minimize, Maximize, SlidersHorizontal,
} from 'lucide'
import { actions, bikes, cameras, clock, JOURNEY, unit, weathers, worlds, type Settings } from './config'
import type { Snapshot } from './storage'
import { worldPreviews } from './world-previews'
import { offroadCatalog, offroadEntry } from './offroad-catalog'

const icons = {
  ArrowLeft, ArrowRight, RotateCcw, Globe2, Settings2, Keyboard, Camera, Navigation,
  MountainSnow, Warehouse, Play, Check, CloudSun, Volume2,
  VolumeX, Minimize, Maximize, SlidersHorizontal,
}
type Icon = keyof typeof icons
const icon = (name: Icon) => {
  const element = createElement(icons[name])
  element.setAttribute('aria-hidden', 'true')
  element.setAttribute('focusable', 'false')
  return element.outerHTML
}
const button = (id: string, label: string, name?: Icon, css = '', attrs = '') =>
  `<button type="button" class="${css}" data-do="${id}"${attrs ? ' ' + attrs : ''}>${name ? icon(name) : ''}${label}</button>`
const chip = (key: string) => `<kbd>${keyName(key)}</kbd>`
const esc = (str: string) => str.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
function keyName(code = '') {
  const labels: Record<string, string> = {
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Space', Escape: 'Esc',
    ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl',
    Equal: '+', Minus: '−',
  }
  return esc(labels[code] ?? code.replace(/^(Key|Digit)/, ''))
}
const wordmark = `<svg viewBox="0 0 564 85" class="wordmark" aria-hidden="true" focusable="false"><g fill="currentColor" transform="translate(16 2) skewX(-11)">
<path d="M-1 80 39 0h23l38 80H78L51 20 34 56h28l7 15H27l-5 9z"/>
<path id="home-e" d="M108 0h74v16h-74zm0 32h68v15h-48v17h54v16h-74z"/>
<path d="M193 0h81v17h-30v63h-21V17h-30zM286 0h20v31h41V0h20v80h-20V48h-41v32h-20z"/>
<use href="#home-e" x="275"/>
<path fill-rule="evenodd" d="M473 0h49q26 0 26 25 0 19-17 23l21 32h-24l-19-29h-16v29h-20V34h46q9 0 9-9t-9-9h-46z"/></g></svg>`
const brand = `<span class="menu-brand"><img src="${import.meta.env.BASE_URL}mark.svg" alt="" width="23" height="23"> AETHER</span>`
const placeName = (c: Settings) => offroadEntry(c.offroad)?.name ?? worlds[c.biome] ?? worlds[JOURNEY]
const status = (c: Settings) => `<div class="menu-kicker"><span>${placeName(c)}</span><b data-quick-time>${clock(c.time)}</b></div>`
const card = (id: string, title: string, description: string, name: Icon) =>
  button(id, `<span><strong>${title}</strong><small>${description}</small></span>${icon('ArrowRight')}`, name, 'pause-card', `aria-label="${title}"`)
const quickNote = (name: Icon, title: string, help: string) =>
  `<header class="quick-card-title">${icon(name)}<div><h2>${title}</h2><p>${help}</p></div></header>`
const range = (label: string, key: string, min: number, max: number, step: number, value: number, display: string) =>
  `<label class="row"><span>${label}</span><div class="slider"><input type="range" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${value}"><output>${display}</output></div></label>`
const option = (group: string, id: number, title: string, selected: boolean) =>
  button(`quick-${group}-${id}`, title, undefined, 'quick-option', `aria-pressed="${selected}"`)

export function renderHome(c: Settings, saved?: Snapshot) {
  const current = saved?.c ?? c
  const place = placeName(current)
  const art = offroadEntry(current.offroad)?.art ?? worldPreviews[current.biome] ?? worldPreviews[JOURNEY]
  const road = worldPreviews[JOURNEY]
  const dirt = offroadCatalog[0].art
  const distance = saved ? (saved.m.km * (c.mph ? 0.621371 : 1)).toFixed(1) + (c.mph ? ' mi' : ' km') : ''
  const metadata = saved ? `${bikes[saved.c.bike]?.name ?? 'Motorcycle'} · ${place} · ${distance}` : ''
  const launch = saved
    ? button('resume', `<span><strong>Continue</strong><small class="home-session" id="continue-details">${place} · ${distance}</small></span>${icon('ArrowRight')}`, undefined, 'menu-primary primary home-launch', `aria-label="Continue" aria-describedby="continue-details" title="${metadata}"`)
    : ''
  const modeCard = (id: string, name: string, detail: string, image: string) =>
    `<button type="button" class="home-atlas home-mode" data-do="world-${id}" aria-label="${name}">
      <img src="${image}" alt="" decoding="async">
      <span><strong>${name}</strong><small>${detail}</small></span>${icon('ArrowRight')}
    </button>`
  return `<main class="menu-home" aria-labelledby="home-title">
    <div class="home-scene" aria-hidden="true"><img src="${art.image}" alt="" fetchpriority="high" decoding="async" style="object-position:${art.position ?? 'center'}"></div>
    <header class="home-top">${brand}<div class="home-tools" aria-label="Display and sound">
      ${button('mute', '', c.mute ? 'VolumeX' : 'Volume2', 'circle', `aria-label="${c.mute ? 'Unmute' : 'Mute'}" title="${c.mute ? 'Unmute' : 'Mute'}"`)}
      ${button('full', '', document.fullscreenElement ? 'Minimize' : 'Maximize', 'circle', 'aria-label="Toggle fullscreen" title="Toggle fullscreen"')}
    </div></header>
    <div class="home-content"><section class="home-hero">
      <p class="menu-eyebrow">AN ENDLESS MOTORCYCLE GAME</p>
      <h1 class="menu-title" id="home-title" aria-label="AETHER">${wordmark}</h1>
      <p class="menu-copy">Choose how you want to ride.</p>
      <nav class="home-actions home-mode-actions${saved ? ' with-save' : ''}" aria-label="Main menu">${launch}
        ${modeCard('onroad', 'On Road', 'Ride scenic routes', road.image)}
        ${modeCard('offroad', 'Off Road', 'Follow a trail or roam freely', dirt.image)}
      </nav>
      <div class="home-shortcuts" aria-label="More options">
        ${button('garage', 'Garage', 'Warehouse')}${button('settings', 'Settings', 'Settings2')}${button('keys', 'Controls', 'Keyboard')}
      </div>
      <div class="home-hint">
        <p class="control-keyboard">${chip(c.keys[0])} Accelerate <b>·</b> ${chip(c.keys[2])} ${chip(c.keys[3])} Steer</p>
        <p class="control-touch">Hold <strong>Ride</strong> to accelerate. Use the left and right buttons to steer.</p>
      </div>
    </section></div>
    <footer class="home-footer"><span>ON ROAD / OFF ROAD</span><span>${saved ? place : 'YOUR RIDE, YOUR PACE.'}</span></footer>
  </main>`
}

export function renderPause(c: Settings, distanceKm = 0, auto = false) {
  const exploring = !!c.offroad
  const distance = (distanceKm * (c.mph ? 0.621371 : 1)).toFixed(1) + (c.mph ? ' mi' : ' km')
  return `<main class="menu-pause" aria-labelledby="pause-title">
    <div class="pause-content">
      <header class="pause-heading"><div><p class="menu-eyebrow">CURRENT RIDE</p><h1 class="menu-title" id="pause-title">Paused</h1>
      <p class="menu-copy">${placeName(c)} · ${distance} · ${exploring ? 'Off Road' : auto ? 'Auto-ride' : 'Manual ride'}</p></div>${brand}</header>
      ${button('back', `<span><strong>Resume Ride</strong><small>Get back to ${exploring ? 'exploring' : 'the road'}</small></span>` + icon('ArrowRight'), 'Play', 'primary menu-primary pause-resume', 'aria-label="Resume Ride"')}
      <nav class="pause-grid" aria-label="Pause menu">
        ${card('quick', 'Ride Setup', exploring ? 'Camera, weather and time' : 'Camera, weather and auto-ride', 'SlidersHorizontal')}
        ${card('world', 'Worlds', 'Switch mode or preview another map', 'Globe2')}
        ${card('garage', 'Garage', 'Change or customize your bike', 'Warehouse')}
        ${card('settings', 'Settings', 'Riding, display, sound and HUD', 'Settings2')}
        ${card('photo', 'Photo Mode', 'Frame and save a picture', 'Camera')}
        ${card('keys', 'Controls', 'Driving help and key bindings', 'Keyboard')}
      </nav>
      <footer class="pause-footer">
        ${button('recover', exploring ? 'Reset bike' : 'Return to road', 'RotateCcw', 'menu-quiet')}
        ${button('menu', 'Save &amp; exit', 'ArrowLeft', 'menu-quiet pause-exit')}
      </footer>
    </div>
  </main>`
}

export function renderQuick(c: Settings, auto = false) {
  return `<main class="menu-panel menu-quick" aria-labelledby="quick-title">
    <header class="menu-panel-header"><div><p class="menu-eyebrow">${c.offroad ? 'OFF ROAD' : 'ON ROAD'}</p><h1 class="menu-title" id="quick-title">Ride Setup</h1>
      <p class="menu-copy">Make a quick adjustment, then get back to the ride.</p>${status(c)}</div>
      ${button('back', 'Done', 'Check', 'primary menu-primary menu-panel-back')}</header>
    <div class="quick-stack">
      <section class="quick-control">${quickNote('Camera', 'Camera', 'Choose where you see the ride from.')}
        <div class="quick-options" role="group" aria-label="Camera">${cameras.map((title, id) => option('camera', id, title, c.camera === id)).join('')}</div>
      </section>
      <section class="quick-control">${quickNote('CloudSun', 'Conditions', 'Change the sky and time of day.')}
        <div class="quick-options quick-conditions">
          <label class="row"><span>Weather</span><select data-key="weather">${weathers.map((title, id) => `<option value="${id}"${c.weather === id ? ' selected' : ''}>${title}</option>`).join('')}</select></label>
          ${range('Time of day', 'time', 0, 23.99, 0.01, c.time, clock(c.time))}
        </div>
      </section>
      ${c.offroad ? '' : `<section class="quick-control">${quickNote('Navigation', 'Auto-ride', 'Let the bike follow the road, or take the controls yourself.')}
        <div class="quick-options quick-conditions">
          ${button('auto', `<strong>${auto ? 'On' : 'Off'}</strong>`, undefined, 'quick-option quick-auto', `aria-label="Auto-ride" aria-pressed="${auto}"`)}
          ${range('Cruise · km/h', 'cruise', 20, 200, 5, c.cruise, String(c.cruise))}
        </div>
      </section>`}
    </div>
    <footer class="menu-panel-actions">
      ${button('world', 'Browse worlds', 'Globe2', 'menu-quiet')}
      ${button('settings', 'All settings', 'Settings2', 'menu-quiet')}
    </footer>
  </main>`
}

export function renderControls(c: Settings, backLabel: string) {
  const legend = [
    ['Accelerate', chip(c.keys[0]) + ' / ↑', 'Hold Ride', 'RT / R2'],
    ['Brake', chip(c.keys[1]) + ' / ↓', 'Hold Brake', 'LT / L2'],
    ['Steer', chip(c.keys[2]) + ' ' + chip(c.keys[3]) + ' / ← →', 'Left / right buttons', 'Left stick'],
    ['Auto-ride (On Road)', chip(c.keys[10]), 'Tap navigation icon', 'B / Circle'],
  ]
  return `<main class="menu-panel menu-controls" aria-labelledby="controls-title">
    <header class="menu-panel-header"><div><p class="menu-eyebrow">DRIVING HELP</p><h1 class="menu-title" id="controls-title">Controls</h1>
      <p class="menu-copy">Hold ${chip(c.keys[20])}, Rev on touch or LB/L1 to back up from a stop. Steer while reversing. Brake to hold on a hill.</p></div>
      ${button('back', backLabel, 'ArrowLeft', 'primary menu-primary menu-panel-back')}</header>
    <div class="controls-grid">
      ${legend.map(([name, keys, touch, pad]) => `<section class="quick-control"><h2>${name}</h2><dl><div><dt>Keyboard</dt><dd>${keys}</dd></div><div><dt>Touch</dt><dd>${touch}</dd></div><div><dt>Controller</dt><dd>${pad}</dd></div></dl></section>`).join('')}
    </div>
    <details class="controls-bindings" data-menu-details="keys"><summary>Customize keyboard bindings</summary>
      <p>Select an action and press a new key. Press Esc to cancel.</p>
      <div class="controls-key-grid">${actions.map((label, id) =>
        `<div class="row"><span>${label}</span>${button('bind' + id, keyName(c.keys[id]), 'Keyboard', 'key', `aria-label="Rebind ${label}"`)}</div>`).join('')}</div>
      ${button('defaults', 'Reset bindings', 'RotateCcw', 'menu-quiet')}
    </details>
    <details class="controls-bindings" data-menu-details="technique"><summary>Advanced riding techniques</summary>
      <p><b>Burnout:</b> Stop in first gear. Hold brake and throttle together. Release the brake to launch.</p>
      <p><b>Drift:</b> Above ${unit(29, c.mph)} ${c.mph ? 'mph' : 'km/h'}, hold the rear brake (RB / R1 on a controller) while turning. Release the rear brake to regain grip.</p>
    </details>
  </main>`
}
