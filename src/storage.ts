import { defaults, JOURNEY, worlds, type Settings } from './config'
import type { State } from './physics'
export interface Snapshot {
  version: 1
  c: Settings
  m: State
  at: number
}
const storage = 'aether-1'
const normalizeMode = (c: Settings) => {
  c.offroad = Number.isInteger(c.offroad) && c.offroad >= 1 && c.offroad <= 4 ? c.offroad : 0
  c.trail = c.trail !== false
  // Older saves have 20 bindings. Preserve a custom action already on B.
  if (!Array.isArray(c.keys)) c.keys = [...defaults.keys]
  if (!c.keys[20]) {
    const used = new Set(c.keys)
    c.keys[20] = [...'BVZXNTYUIOJK'].map(letter => 'Key' + letter)
      .concat(Array.from({length: 10}, (_, i) => 'Digit' + i)).find(key => !used.has(key))!
  }
  return c
}
export function preferences(): Settings {
  try {
    return normalizeMode({
      ...structuredClone(defaults),
      biome: JOURNEY,
      ...JSON.parse(localStorage.getItem(storage) || '{}'),
    })
  } catch {
    return { ...structuredClone(defaults), biome: JOURNEY }
  }
}
export function write(c: Settings) {
  try {
    localStorage.setItem(storage, JSON.stringify(c))
  } catch {}
}
function db() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('aether', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('rides')
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}
export async function latest(): Promise<Snapshot | undefined> {
  let snap: Snapshot | undefined
  try {
    snap = JSON.parse(localStorage.getItem('ride') || 'null')
  } catch {}
  try {
    const store = await db(),
      record = await new Promise<Snapshot>((resolve, reject) => {
        const r = store.transaction('rides').objectStore('rides').get('last')
        r.onsuccess = () => resolve(r.result)
        r.onerror = () => reject()
      })
    store.close()
    if (record && (!snap || record.at > snap.at)) snap = record
  } catch {}
  return snap?.version === 1 && snap.c && snap.m ? { ...snap, c: normalizeMode(snap.c) } : undefined
}
export function save(c: Settings, m: State): Snapshot {
  const snap: Snapshot = { version: 1, c: structuredClone(c), m: { ...m, backSpeed: 0, lift: 0, airGrade: 0, stoneF: 0, stoneR: 0 }, at: Date.now() }
  write(c)
  try {
    localStorage.setItem('ride', JSON.stringify(snap))
  } catch {}
  void db()
    .then((store) => {
      store.transaction('rides', 'readwrite').objectStore('rides').put(snap, 'last')
      store.close()
    })
    .catch(() => {})
  return snap
}
const params = {
  seed: [1, 999999999],
  biome: [0, worlds.length - 1],
  bends: [0, 1.6],
  hills: [0, 1.6],
  width: [6, 11],
  peaks: [0.3, 1.6],
  weather: [0, 13],
  time: [0, 23.99],
  surface: [0, 1],
} as const
export function share(c: Settings, read = false) {
  const url = new URL(location.href)
  if (!read) {
    url.searchParams.delete('ride')
    if (c.offroad) {
      url.searchParams.set('offroad', String(c.offroad))
      url.searchParams.set('trail', c.trail ? '1' : '0')
    } else {
      url.searchParams.delete('offroad')
      url.searchParams.delete('trail')
    }
  } else if (url.searchParams.has('offroad')) {
    c.offroad = Number(url.searchParams.get('offroad'))
    if (url.searchParams.has('trail')) c.trail = url.searchParams.get('trail') !== '0'
    normalizeMode(c)
  } else if (url.searchParams.has('biome') || url.searchParams.has('ride')) {
    c.offroad = 0 // Explicit legacy road links don't inherit a previous dirt session.
  }
  for (const k of Object.keys(params) as (keyof typeof params)[]) {
    if (!read) url.searchParams.set(k, String(c[k]))
    else if (url.searchParams.has(k)) {
      const val = Number(url.searchParams.get(k))
      if (val >= params[k][0] && val <= params[k][1])
        c[k] = ['weather', 'biome', 'surface', 'seed'].includes(k) ? Math.floor(val) : val
    }
  }
  return url.href
}
