import {
  ArrowLeft,
  AudioLines,
  Bike,
  Check,
  ChevronLeft,
  ChevronRight,
  createElement,
  Gauge,
  Keyboard,
  Monitor,
  SlidersHorizontal,
  Volume2,
} from 'lucide'
import { bikes, cameras, colors, type Settings } from './config'

const symbols = {
  ArrowLeft,
  AudioLines,
  Bike,
  Check,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Keyboard,
  Monitor,
  SlidersHorizontal,
  Volume2,
}
type Icon = keyof typeof symbols
type BooleanKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]
type NumberKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings]
const encode = (label: string) =>
  label.replace(
    /[&<>"']/g,
    (s) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[s]!,
  )
function icon(id: Icon) {
  const svg = createElement(symbols[id])
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  return svg.outerHTML
}
function action(id: string, label: string, symbol?: Icon, classes = '') {
  return `<button type="button" data-do="${id}" class="${classes}">${symbol ? icon(symbol) : ''}<span>${encode(label)}</span></button>`
}
function circle(id: string, label: string, symbol: Icon) {
  return `<button type="button" class="circle" data-do="${id}" aria-label="${encode(label)}" title="${encode(label)}">${icon(symbol)}</button>`
}

// Keep input, output and callback IDs compatible with the existing delegated
// input handlers: an output immediately follows its slider.
function controls(c: Settings, prefix: string) {
  const fieldId = (key: keyof Settings) => `${prefix}-${key}`
  function field(key: keyof Settings, title: string, hint: string, input: string) {
    const id = fieldId(key)
    return `<label class="row settings-control" for="${id}">
      <span class="settings-control-copy">
        <strong>${title}</strong><small id="${id}-hint">${hint}</small>
      </span>${input}</label>`
  }
  function attrs(key: keyof Settings) {
    const id = fieldId(key)
    return ` id="${id}" aria-describedby="${id}-hint" data-key="${key}"`
  }
  return {
    select(key: NumberKey, title: string, hint: string, options: readonly string[]) {
      return field(
        key,
        title,
        hint,
        `<select${attrs(key)}>${options.map((label, i) => `<option value="${i}"${c[key] === i ? ' selected' : ''}>${label}</option>`).join('')}</select>`,
      )
    },
    check(key: BooleanKey, title: string, hint: string) {
      return field(
        key,
        title,
        hint,
        `<input type="checkbox"${attrs(key)}${c[key] ? ' checked' : ''}>`,
      )
    },
    slider(key: NumberKey, title: string, hint: string, min = 0, max = 1, step = 0.05) {
      return field(
        key,
        title,
        hint,
        `<div class="slider"><input type="range"${attrs(key)} min="${min}" max="${max}" step="${step}" value="${c[key]}"${key === 'minScale' && !c.dynamic ? ' disabled' : ''}><output for="${fieldId(key)}">${c[key]}</output></div>`,
      )
    },
  }
}

const categories: { nav: string; summary: string; icon: Icon; title: string; intro: string }[] = [
  {
    nav: 'Riding',
    summary: 'Handling, camera & assists',
    icon: 'Bike',
    title: 'Riding & camera',
    intro: 'Pick how the bike feels and where you see the road from.',
  },
  {
    nav: 'Graphics',
    summary: 'Quality & performance',
    icon: 'Monitor',
    title: 'Graphics',
    intro:
      'Start with a quality preset. Fine-tune it if your screen or hardware needs something different.',
  },
  {
    nav: 'Audio',
    summary: 'Engine, world & music',
    icon: 'Volume2',
    title: 'Audio',
    intro: 'Set how much engine, road and background sound you hear.',
  },
  {
    nav: 'HUD & units',
    summary: 'Ride display & FPS meter',
    icon: 'Gauge',
    title: 'HUD & units',
    intro: 'Keep the readouts you want and leave the rest of the view clear.',
  },
]
const quality = ['Low', 'Medium', 'High', 'Ultra', 'Cinematic', 'Custom'] as const
const engineProfile = ['Bike’s own engine', '900 twin (270°)'] as const
const section = (title: string, fields: string) =>
  `<section class="settings-section"><h3>${title}</h3><div class="settings-rows">${fields}</div></section>`
function advanced(id: string, title: string, fields: string) {
  return `<details class="settings-advanced" data-settings-advanced data-menu-details="settings-${id}">
    <summary>${icon('SlidersHorizontal')}<span><strong>Advanced</strong><small>${title}</small></span></summary>
    <div class="settings-rows">${fields}</div>
  </details>`
}

export function renderSettings(c: Settings, tab: number, backLabel = 'Back'): string {
  const active = categories[tab] ? tab : 0
  const selected = categories[active]
  const { check, select, slider } = controls(c, 'settings')
  const tuning = [
    () =>
      section(
        'Ride basics',
        select(
          'handling',
          'Handling feel',
          'Relaxed is forgiving; Simulation leaves more of the work to you.',
          ['Relaxed', 'Sport', 'Simulation'],
        ) +
          select(
            'camera',
            'Riding camera',
            'Choose a chase camera, an on-bike view, or a cinematic angle.',
            cameras,
          ) +
          check(
            'manual',
            'Shift gears manually',
            'Turn off automatic shifting and use the gear-up and gear-down controls.',
          ) +
          check(
            'reducedMotion',
            'Reduce camera movement',
            'Tones down camera motion while you ride.',
          ),
      ) +
      section(
        'Auto-ride · On Road',
        select(
          'style',
          'Pace through turns',
          'Scenic takes bends gently. Sport carries more speed.',
          ['Scenic', 'Relaxed', 'Touring', 'Sport'],
        ) +
          slider(
            'cruise',
            'Cruise target (km/h)',
            'Auto-ride aims for this speed when the road allows.',
            20,
            200,
            5,
          ),
      ) +
      advanced(
        'riding',
        'Braking, traction and camera position',
        check(
          'assist',
          'Road edge assist',
          'On Road only. Helps steer the motorcycle away from the edge of the road.',
        ) +
          check(
            'abs',
            'Anti-lock brakes',
            'Helps prevent the tyres from locking when you brake hard.',
          ) +
          check('traction', 'Traction control', 'Reduces wheelspin under throttle.') +
          slider(
            'fov',
            'Field of view (°)',
            'A wider view shows more around you; a narrower one feels closer.',
            44,
            86,
            1,
          ) +
          slider(
            'speedFov',
            'Field-of-view boost at speed (°)',
            'Set how much the view widens as you speed up.',
            0,
            10,
            1,
          ) +
          slider(
            'distance',
            'Chase camera distance (×)',
            'Bring the camera in or let it sit farther back.',
            0.7,
            1.7,
          ) +
          slider(
            'height',
            'Chase camera height (×)',
            'Raise or lower the view behind the motorcycle.',
            0.7,
            1.6,
          ),
      ) +
      `<div class="settings-shortcut">${action('keys', 'Controls & key bindings', 'Keyboard', 'secondary')}</div>`,
    () =>
      section(
        'Graphics basics',
        select(
          'quality',
          'Graphics preset',
          'Sets a starting point for detail, shadows, and render resolution.',
          quality,
        ) +
          check(
            'dynamic',
            'Adaptive resolution',
            'Lowers rendering resolution when needed to help maintain a steady frame rate.',
          ) +
          slider(
            'limit',
            'Frame rate cap (FPS)',
            'Limit how many frames are drawn per second.',
            30,
            120,
            15,
          ) +
          check('flash', 'Lightning flashes', 'Turn off the bright flashes during storms.'),
      ) +
      advanced(
        'graphics',
        'Rendering, shadows and effects',
        slider(
          'scale',
          'Resolution scale (×)',
          'Set the render size relative to the screen. Lower values are less demanding.',
          0.5,
          1.5,
        ) +
          slider(
            'minScale',
            'Minimum adaptive scale (%)',
            'Set the lowest render scale adaptation can use.',
            50,
            100,
            5,
          ) +
          check('film', 'Filmic effects', 'Use filmic post-processing at High quality and above.') +
          slider('blur', 'Motion blur', 'Set the blur strength. Zero gives the cleanest motion.') +
          select('shadow', 'Shadow detail', 'Higher detail costs more graphics time.', [
            'Off',
            'Soft',
            'Detailed',
            'Very high',
          ]) +
          slider(
            'density',
            'Vegetation density (×)',
            'Choose how thick roadside plants and trees appear.',
            0.2,
            1.5,
            0.1,
          ) +
          check('stats', 'Developer diagnostics', 'Show extra performance information on screen.'),
      ),
    () =>
      section(
        'Audio basics',
        check(
          'mute',
          'Mute all sound',
          'Silence the game without changing your individual volume levels.',
        ) +
          select(
            'voice',
            'Engine sound profile',
            'Use the selected motorcycle’s sound or listen to the alternative twin.',
            engineProfile,
          ) +
          slider('engine', 'Engine level', 'Set how prominent the engine is. Zero is silent.') +
          slider('music', 'Music level', 'Adjust just the music.'),
      ) +
      advanced(
        'audio',
        'Exhaust, wind, surroundings and interface',
        slider(
          'exhaust',
          'Exhaust level',
          'Change the balance between motor and tailpipe sounds.',
        ) +
          slider('wind', 'Wind level', 'Adjust the rush of air you hear at speed.') +
          slider('ambient', 'Environment level', 'Adjust the sounds of the surroundings.') +
          slider('rain', 'Rain level', 'Adjust rain and weather sound.') +
          slider('ui', 'Interface level', 'Adjust menu clicks and other interface sounds.'),
      ),
    () =>
      section(
        'Ride display',
        select('hud', 'HUD layout', 'Choose how much ride information appears over the road.', [
          'Full',
          'Minimal',
          'Off',
        ]) +
          check('mph', 'Use miles and MPH', 'Turn off to use kilometres and km/h.') +
          slider(
            'touch',
            'Touch control size (×)',
            'Make the on-screen driving buttons smaller or larger.',
            0.7,
            1.4,
          ),
      ) +
      section(
        'Performance meter',
        select('fpsCorner', 'Corner', 'Choose where the FPS meter sits.', [
          'Top right',
          'Top left',
          'Bottom right',
          'Bottom left',
        ]) +
          select(
            'fpsStyle',
            'Readout',
            'Add frame time to the FPS number or use a simpler display.',
            ['Compact', 'Text only', 'FPS + frame time'],
          ) +
          select('fpsSize', 'Text size', 'Set how large the FPS numbers appear.', [
            'Small',
            'Medium',
            'Large',
          ]) +
          select('fpsColor', 'Text color', 'Choose a color that stays legible over the road.', [
            'Lime',
            'White',
            'Amber',
            'Ice blue',
          ]),
      ),
  ]
  const navigation = categories
    .map(
      ({ nav, summary, icon: symbol }, i) =>
        `<button type="button" class="settings-tab${active === i ? ' live' : ''}" data-do="tab${i}" aria-controls="settings-content"${active === i ? ' aria-current="page"' : ''}>
      ${icon(symbol)}<span><strong>${nav}</strong><small>${summary}</small></span>${icon('ChevronRight')}
    </button>`,
    )
    .join('')
  return `<main class="menu-settings" aria-labelledby="settings-title">
    <header class="settings-header">
      ${action('back', backLabel, 'ArrowLeft', 'menu-back')}
      <div><p class="menu-eyebrow">AETHER</p><h1 class="menu-title" id="settings-title">Settings</h1></div>
      <p class="menu-copy settings-save">Settings save as you change them.</p>
    </header>
    <div class="settings-layout">
      <nav class="settings-nav" aria-label="Settings categories">${navigation}</nav>
      <section class="settings-main" id="settings-content" aria-labelledby="settings-category">
        <header class="settings-intro">
          <h2 id="settings-category">${selected.title}</h2><p class="menu-copy">${selected.intro}</p>
        </header>
        ${tuning[active]()}
      </section>
    </div>
  </main>`
}

const garagePalette = ['Vermilion', 'Acid', 'Pearl', 'Azure', 'Pine', 'Graphite', 'Amber']
// Original mini silhouettes intentionally use the same scale and wheel
// line so the six distinct riding positions read together in the catalogue.
const profiles = {
  vortex: {
    color: '#ef7a68',
    body: 'M10 24 37 22l12 10 19-10 27 4 11-12 18 7-10 7-8 37-25 4-18-25-21-4-18-8Z',
    inset: 'm73 35 29-4-14 21H74Zm3 25h24l-4 5H80Z',
    steel: 'M29 58 63 42l19 18m16-43 15 39m-18-42 7-9 13 5',
    intro: 'A compact superbike with low clip-ons and a high-revving inline-four.',
  },
  spectre: {
    color: '#c7b6ec',
    body: 'm10 22 22-3 17 15 16-10 27 1 9-14 25 7-12 9-13 35-28 6-19-23-22-5Z',
    inset: 'm73 36 37-10-8 11-26 8Zm25 7 14-2-11 10-8-1Z',
    steel: 'M29 58 60 44l20 17m22-44 11 40m-13-44 5-12 12 8',
    intro: 'The sharpest, most powerful bike in the garage, with an aggressive V4.',
  },
  atlas: {
    color: '#91c9ad',
    body: 'm8 30 15-3 16 5 13 2 14-12 24 1 9-15h7l5 14 17 6-3 7-23-1-5 15-19 2-18-14-18 3-5 19H12Z',
    inset: 'M15 38h17v16H15Zm57-7 24-2-5 9-17 3Zm-4 18 12-3 17 5-3 11H69Z',
    steel: 'M29 58 58 40l13 15m32-29 10 33m-15-38 7-18 7 5m-18 45-2 12-21 1',
    intro:
      'Tall, upright and built for the long way round, with boxer torque and optional panniers.',
  },
  nomad: {
    color: '#d3bc8a',
    body: 'M11 32q18-4 37 2l8-2 7-10q14-8 33 4l-4 9-24 9-29-7-20 2Z',
    inset: 'M62 41h27v12l-5 11H67Zm-22 7h16l4 6H44Z',
    steel: 'M29 58 58 40l12 21m22-32 22 30m-7-34v-7m-11 6-4-10 11-2m4 8h10v12h-10M18 64l49 4',
    intro: 'An easygoing roadster with an exposed parallel twin and a relaxed upright stance.',
  },
  phantom: {
    color: '#b1c9dd',
    body: 'm12 29 20-3 17 8 13-14 24-7 16 10-6 9-7 14-27-3-27-4Z',
    inset: 'm66 42 23 2 5 11-9 11H70L60 54Zm35-24 13 2 8 6-10 6-11-5Z',
    steel: 'M29 58 57 40l15 22m31-36 10 32m-10-29-4-13 9-7',
    intro: 'A compact, unfaired street bike with a punchy inline-three.',
  },
  monarch: {
    color: '#daa788',
    body: 'M10 38q16-8 40 5l10-4 8-14q16-10 37 0l-6 13-29 8-26 4-26-2Z',
    inset: 'm64 45 9-2 9 14 14-12 10 8-17 15H73Zm-20 12 25 8-4 5H30Z',
    steel: 'M29 58 49 48l23 15m28-31 23 25m-24-26 7-19 15 2m-9 15h10v9h-8',
    intro: 'A low seat, long wheelbase and big V-twin for steady, unhurried miles.',
  },
} as const

function bikeMark(profile: (typeof profiles)[keyof typeof profiles], cruiser: boolean) {
  return `<svg class="garage-bike" viewBox="0 0 144 86" focusable="false" aria-hidden="true" style="--garage-bike-color:${profile.color}">
    <path fill="none" stroke="currentColor" opacity=".24" d="M6 79h132"/>
    <g fill="none" stroke="currentColor">
      <circle cx="29" cy="59" r="18" stroke-width="4"/>
      <circle cx="${cruiser ? 123 : 113}" cy="59" r="18" stroke-width="4"/>
      <circle cx="29" cy="59" r="11" stroke-width="1" opacity=".4"/>
      <circle cx="${cruiser ? 123 : 113}" cy="59" r="11" stroke-width="1" opacity=".4"/>
      <path d="${profile.steel}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
    <path fill="currentColor" opacity=".68" d="${profile.inset}"/>
    <path fill="var(--garage-bike-color)" d="${profile.body}"/>
  </svg>`
}

export function renderGarage(c: Settings, backLabel = 'Back'): string {
  const selected = bikes[c.bike] ?? bikes[0]
  const id = selected.id as keyof typeof profiles
  const profile = profiles[id]
  const { check, select } = controls(c, 'garage')
  const fleet = bikes
    .map(
      (bike, i) =>
        `<button type="button" class="garage-card" data-do="garage-pick-${i}" aria-pressed="${bike.id === id}" style="--garage-bike-color:${profiles[bike.id as keyof typeof profiles].color}">
      ${bikeMark(profiles[bike.id as keyof typeof profiles], bike.id === 'monarch')}
      <span class="garage-card-info"><small>${bike.type}</small><strong>${bike.name}</strong></span>
      ${bike.id === id ? `<span class="garage-card-selected">${icon('Check')}<span>Selected</span></span>` : ''}
    </button>`,
    )
    .join('')
  const swatches = colors
    .map(
      (color, i) =>
        `<button type="button" aria-label="${garagePalette[i]}" title="${garagePalette[i]}" aria-pressed="${c.paint === i}"
      class="garage-swatch${c.paint === i ? ' chosen' : ''}" data-do="paint${i}" style="--garage-swatch:${color};background:${color}">
      ${c.paint === i ? icon('Check') : ''}</button>`,
    )
    .join('')

  return `<main class="menu-garage" aria-labelledby="garage-title">
    <header class="garage-intro">
      ${action('back', backLabel, 'ArrowLeft', 'menu-back')}
      <div><p class="menu-eyebrow">AETHER</p><h1 id="garage-title" class="menu-title">Garage</h1></div>
      <p class="menu-copy">Six motorcycles, ready to ride.</p>
    </header>
    <div class="garage-layout">
      <section class="garage-stage" aria-label="Live view of the selected motorcycle">
        <p class="garage-stage-note"><span></span> Live preview <i></i> Drag to look around</p>
      </section>
      <div class="garage-side">
        <section class="garage-spec" aria-label="Selected motorcycle">
          <p class="menu-eyebrow garage-type">${selected.type}</p>
          <h2>${selected.name}</h2>
          <p class="garage-engine">${selected.engine}</p>
          <p class="menu-copy">${profile.intro}</p>
          <dl class="garage-stats">
            <div><dt>Power</dt><dd>${selected.hp} <small>hp</small></dd></div>
            <div><dt>Torque</dt><dd>${selected.torque} <small>Nm</small></dd></div>
            <div><dt>Weight</dt><dd>${selected.mass} <small>kg</small></dd></div>
          </dl>
        </section>
        <section class="garage-controls" aria-label="Customize motorcycle">
          <div class="garage-paint">
            <div><strong>Factory paint</strong><span>${garagePalette[c.paint] ?? garagePalette[0]}</span></div>
            <div class="swatches garage-swatches" role="group" aria-label="Factory paint color">${swatches}</div>
          </div>
          <details class="garage-options" data-garage-options data-menu-details="garage-options">
            <summary>${icon('SlidersHorizontal')}<span>Bike options</span></summary>
            ${check('stripe', 'Contrast stripe', 'Show contrasting accents on the bodywork.')}
            ${id === 'atlas' ? check('panniers', 'Side panniers', 'Show the Atlas’s removable side cases.') : ''}
            ${select('voice', 'Engine sound profile', 'Use this motorcycle’s own sound or the alternative twin.', engineProfile)}
          </details>
          <div class="garage-actions">
            ${action('rev', 'Hear the engine', 'AudioLines', 'secondary garage-listen')}
            ${action('back', 'Done', 'Check', 'primary garage-confirm')}
          </div>
        </section>
      </div>
    </div>
    <section class="garage-catalog" aria-label="Motorcycle catalogue">
      <header class="garage-catalog-header">
        <div><p class="menu-eyebrow">THE FLEET</p><h2>Motorcycles</h2></div>
        <div class="garage-nav">${circle('prev', 'Previous motorcycle', 'ChevronLeft')}${circle('next', 'Next motorcycle', 'ChevronRight')}</div>
      </header>
      <div class="garage-grid" role="group" aria-label="Motorcycles">${fleet}</div>
    </section>
  </main>`
}
