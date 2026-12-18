export const bikes = [
  {
    id: 'vortex',
    name: 'Vortex R1000',
    type: 'Superbike',
    engine: '1000 cc inline-four',
    cyl: 4,
    hp: 200,
    mass: 201,
    red: 14200,
    idle: 1350,
    torque: 115,
    ratios: [13, 10, 8.2, 7.1, 6.25, 5.55],
    lean: 53,
    brakes: 12,
    drag: 0.31,
    seat: 0.792,
    bar: 0.94,
    rate: 12,
  },
  {
    id: 'spectre',
    name: 'Spectre V4',
    type: 'Superbike',
    engine: '1100 cc V4',
    cyl: 4,
    hp: 214,
    mass: 198,
    red: 14800,
    idle: 1510,
    torque: 123,
    ratios: [12.8, 10.3, 8.45, 7.25, 6.3, 5.65],
    lean: 55,
    brakes: 12.4,
    drag: 0.32,
    seat: 0.792,
    bar: 0.964,
    rate: 13,
  },
  {
    id: 'atlas',
    name: 'Atlas 1250',
    type: 'Adventure',
    engine: '1250 cc boxer twin',
    cyl: 2,
    hp: 136,
    mass: 249,
    red: 9300,
    idle: 1060,
    torque: 143,
    ratios: [12.1, 9.1, 7.5, 6.4, 5.6, 4.85],
    lean: 44,
    brakes: 10,
    drag: 0.53,
    seat: 0.844,
    bar: 1.13,
    rate: 7,
  },
  {
    id: 'nomad',
    name: 'Nomad 650',
    type: 'Roadster',
    engine: '650 cc parallel twin',
    cyl: 2,
    hp: 68,
    mass: 195,
    red: 9050,
    idle: 1120,
    torque: 65,
    ratios: [15, 11, 9, 7.6, 6.7, 5.8],
    lean: 42,
    brakes: 9,
    drag: 0.48,
    seat: 0.792,
    bar: 1.03,
    rate: 9,
  },
  {
    id: 'phantom',
    name: 'Phantom 900',
    type: 'Street',
    engine: '900 cc inline-three',
    cyl: 3,
    hp: 121,
    mass: 188,
    red: 11500,
    idle: 1240,
    torque: 94,
    ratios: [14, 10.4, 8.8, 7.5, 6.7, 5.8],
    lean: 49,
    brakes: 11,
    drag: 0.42,
    seat: 0.792,
    bar: 1,
    rate: 11,
  },
  {
    id: 'monarch',
    name: 'Monarch 1800',
    type: 'Cruiser',
    engine: '1800 cc V-twin',
    cyl: 2,
    hp: 97,
    mass: 333,
    red: 6100,
    idle: 860,
    torque: 166,
    ratios: [10, 7.8, 6, 4.95, 4.1, 3.52],
    lean: 34,
    brakes: 8.5,
    drag: 0.51,
    seat: 0.69,
    bar: 0.993,
    rate: 6,
  },
]
export const FJORD = 11
export const JOURNEY = 10,
  PLAINS = 12,
  WOODS = 13,
  MOOR = 14
// An opt-in scenic setup. Leave saved rides, input bindings and graphics choices alone.
export const fjordRide = {
  biome: FJORD,
  seed: 8347291,
  bike: 3,
  voice: 1,
  paint: 5,
  stripe: false,
  camera: 2,
  time: 16.55,
  weather: 0,
  rate: 0,
  width: 7,
  bends: 0.8,
  hills: 0.88,
  peaks: 1,
  surface: 0,
  hud: 1,
  fov: 62,
}
export const worlds = [
  'Alpine Pass',
  'Himalayan Ridge',
  'Western Ghats',
  'Flower Valley',
  'Pacific Coast',
  'Autumn Forest',
  'Sakura Hills',
  'Red Canyon',
  'Nordic Winter',
  'Night Highway',
  'Endless Journey',
  'Fjord Road',
  'Golden Plains',
  'Old Growth Forest',
  'Highland Moor',
]
export const cameras = ['Chase', 'Close chase', 'Rider', 'Handlebars', 'Cinematic']
export const weathers = [
  'Clear',
  'Sunny',
  'Partly cloudy',
  'Overcast',
  'Drizzle',
  'Heavy rain',
  'Thunderstorm',
  'Mist',
  'Fog',
  'Snow',
  'Windy',
  'Dust',
  'After rain',
  'Dynamic',
]
export const colors = ['#bd161c', '#dfed5b', '#ebeeed', '#4e91ee', '#23544c', '#252632', '#f1a233']
export const defaults = {
  seed: 8347291,
  biome: 0,
  offroad: 0,
  trail: true,
  bike: 0,
  paint: 0,
  stripe: true,
  panniers: true,
  width: 8.2,
  bends: 1,
  hills: 1,
  peaks: 1,
  surface: 0,
  time: 17.7,
  rate: 0,
  weather: 0,
  flash: true,
  cruise: 94,
  style: 1,
  handling: 0,
  manual: false,
  assist: true,
  abs: true,
  traction: true,
  camera: 0,
  fov: 62,
  speedFov: 10,
  reducedMotion: false,
  distance: 1,
  height: 1,
  hud: 0,
  mph: false,
  lights: true,
  mute: false,
  voice: 0,
  engine: 0.68,
  exhaust: 0.63,
  wind: 0.44,
  ambient: 0.46,
  rain: 0.55,
  music: 0,
  ui: 0.35,
  quality: 2,
  scale: 1,
  dynamic: true,
  minScale: 75,
  film: true,
  blur: 0.37,
  shadow: 2,
  density: 1,
  limit: 60,
  stats: false,
  fpsCorner: 0,
  fpsStyle: 0,
  fpsSize: 1,
  fpsColor: 0,
  touch: 1,
  keys: [
    'KeyW',
    'KeyS',
    'KeyA',
    'KeyD',
    'Space',
    'ShiftLeft',
    'ControlLeft',
    'KeyQ',
    'KeyE',
    'KeyC',
    'KeyF',
    'KeyH',
    'KeyL',
    'KeyR',
    'KeyP',
    'KeyM',
    'KeyG',
    'Escape',
    'Equal',
    'Minus',
    'KeyB',
  ],
}
export type Settings = typeof defaults
export const actions = [
  'Throttle',
  'Brake',
  'Left',
  'Right',
  'Rear brake / drift',
  'Shift up',
  'Shift down',
  'Look left',
  'Look right',
  'Camera',
  'Auto-ride',
  'HUD',
  'Headlights',
  'Recover',
  'Photo',
  'World',
  'Garage',
  'Pause',
  'Cruise +',
  'Cruise −',
  'Walk backward',
]
export const clamp = (x: number, l = 0, h = 1) => Math.min(h, Math.max(l, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (x: number) => {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}
export const damp = (a: number, b: number, k: number, dt: number) => mix(a, b, 1 - Math.exp(-k * dt))
export const clock = (h: number) =>
  [Math.floor(h) % 24, Math.floor(h * 60 + 1e-5) % 60].map((v) => String(v).padStart(2, '0')).join(':')
export const unit = (v: number, mph: boolean) => Math.round(v * (mph ? 0.621371 : 1))
export const toSpeed = (v: number, mph: boolean) => unit(v * 3.6, mph)
export function random(seed: number) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
// Keep the opening mountain, forest and grassland reveal. Shuffle later
// stretches in related pairs. Each block visits every landscape once.
const itinerary = [0, WOODS, PLAINS, 7, 4, 5, 1, 8, 6, 3, 2, MOOR]
const gates = [-248, 434, 988, 1732, 2416, 3100, 3816, 4632, 5408, 6160, 6976, 7744]
const plans = new Map<string, { order: number[]; starts: number[] }>()
function trip(seed: number, block: number) {
  const id = seed + '/' + block
  let plan = plans.get(id)
  if (plan) return plan
  const rng = random(seed ^ Math.imul(block, 0x9e3779b1))
  const order = itinerary.slice()
  if (block !== 0 || seed !== 8347291) {
    const first = block === 0 ? 4 : 0
    for (let i = 10; i > first; i -= 2) {
      const j = first + 2 * Math.floor(rng() * ((i - first) / 2 + 1))
      for (let k = 0; k < 2; k++) [order[i + k], order[j + k]] = [order[j + k], order[i + k]]
    }
  }
  const starts = gates.map((s, i) => s + (i ? Math.round((rng() - 0.5) * 144) : 0))
  plan = { order, starts }
  if (plans.size >= 12) plans.delete(plans.keys().next().value!)
  plans.set(id, plan)
  return plan
}

// A quintic transition has continuous grade and curvature at either end.
export function scenery(s: number, c: Settings) {
  const b = c.biome
  if (b !== JOURNEY) return { from: b, to: b, t: 0, dt: 0, ddt: 0 }
  const block = Math.floor((s + 248) / 8960),
    local = s - block * 8960
  const { order, starts } = trip(c.seed, block)
  let i = 0
  while (i < 11 && local >= starts[i + 1]) i++
  const end = i === 11 ? 8712 : starts[i + 1]
  const entering = local - starts[i] < 168
  if (!entering && end - local >= 168) return { from: order[i], to: order[i], t: 0, dt: 0, ddt: 0 }
  const j = entering ? i : i + 1
  const from = j ? order[j - 1] : trip(c.seed, block - 1).order[11]
  const to = j < 12 ? order[j] : trip(c.seed, block + 1).order[0]
  const u = (local - (entering ? starts[i] : end) + 168) / 336
  return {
    from,
    to,
    t: u * u * u * (10 + u * (6 * u - 15)),
    dt: (30 * u * u * (1 - u) * (1 - u)) / 336,
    ddt: (60 * u * (1 - u) * (1 - 2 * u)) / (336 * 336),
  }
}
export type Scenery = ReturnType<typeof scenery>
export function coverage(view: Scenery, b: number) {
  return (view.from === b ? 1 - view.t : 0) + (view.to === b ? view.t : 0)
}
export function region(s: number, c: Settings) {
  if (c.biome !== JOURNEY) return c.biome
  const v = scenery(s, c)
  return v.t < 0.5 ? v.from : v.to
}
// Keep deck joints on 16 m boundaries and gallery sections on 4 m
// boundaries. The 24 offsets share the pavement's 53,760 m period.
export const galleryOffsets = [
  0, 0, -368, -244, 440, -372, 184, 36, -404, 168, -88, 520, -164, 344, -284, 28, 380, -192, 196, -428,
  392, 112, -296, 0,
]
export const decks = [
  1232, 768, 1024, 912, 1136, 768, 1280, 640, 992, 784, 1232, 720, 1088, 1200, 816, 1344, 592, 1040,
  1200, 784, 1056, 672, 1280, 864,
]
const schedule = (i: number) => ((i % 24) + 24) % 24
export function tunnelDistance(s: number) {
  const i = Math.floor((s - 816) / 2240)
  return Math.abs(s - 1936 - i * 2240 - galleryOffsets[schedule(i)])
}
export const tunnel = (s: number) => tunnelDistance(s) < 72
// Ambient light reaches into either portal. Use the same curve on the way
// out, when reversing, and when resuming a saved trip inside the gallery.
const underRoof = (d: number, width: number) => 1 - smooth((Math.abs(d) - width * 0.5 - 1) / 2)
export const tunnelShade = (s: number, d: number, width: number) =>
  smooth((84 - tunnelDistance(s)) / 42) * underRoof(d, width)
// Precipitation stops at the portal even while the entrance is still lit.
export const tunnelCover = (s: number, d: number, width: number) =>
  smooth((84 - tunnelDistance(s)) / 12) * underRoof(d, width)
export function deckOffset(s: number) {
  const i = Math.floor(s / 2240)
  return s - i * 2240 - decks[schedule(i)]
}
export function bridge(s: number) {
  const offset = deckOffset(s)
  return offset >= -80 && offset < 80
}
