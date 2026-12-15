// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { deckOffset, decks, defaults, JOURNEY } from '../src/config'
import { CHUNK, Road, point } from '../src/road'
import { surfaceGrid, elevation, waterLevel, hasRail } from '../src/ground'
import { runTerrainJob } from '../src/terrain-jobs'
import { fitViaduct, isViaduct } from '../src/viaduct'
import { viaductModel } from '../src/viaduct-model'

test('the Sculta bridge decodes into one indexed worker mesh with seated towers and a clear central opening', async () => {
  const bytes = readFileSync('public/assets/viaduct.glb')
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
  const { data, template } = viaductModel(scene)
  expect(data.idx.length / 3).toBeLessThan(15000)
  expect(data.idx.length / 3).toBeGreaterThan(5000)
  expect(data.idx.every((i) => 3 * i < template.pos.length)).toBe(true)
  for (const biome of [1, 4]) {
    const c = { ...defaults, biome, density: 0.1 }
    const { result, transfer } = runTerrainJob({ i: 4, version: 1, c }, template)
    const tile = structuredClone(result, { transfer })
    expect(tile.tile?.viaduct).toBe(1232)
    expect(tile.tile?.props.bridge).toEqual([])
    expect(tile.arch?.pos.every(Number.isFinite)).toBe(true)
    expect(tile.arch?.normal.every(Number.isFinite)).toBe(true)
    expect(tile.arch?.pos.length).toBe(data.col.length)
    expect(template.pos.byteLength).toBeGreaterThan(0)
    expect(runTerrainJob({ i: 5, version: 1, c }, template).result.arch).toBeUndefined()
  }
  for (const [hills, width] of [
    [0, 6],
    [1.6, 11],
  ]) {
    const c = { ...defaults, biome: 4, hills, width, bends: 0 }
    const road = new Road(c)
    const { pos } = fitViaduct(template, c, 4, 1232)
    const towers = new Set<string>()
    for (let k = 0; k < pos.length; k += 3) {
      const s = 4 * CHUNK - pos[k + 2]
      if (Math.abs(s - 1232) < 1 && pos[k + 1] < road.at(s).y - 10) throw Error('Blocked opening')
      if (template.pos[k + 1] < -46) {
        const y = elevation(road, s, pos[k])
        if (!(pos[k + 1] < y)) throw Error('Exposed foundation')
        towers.add(Math.sign(s - 1232) + ',' + Math.sign(pos[k]))
      }
    }
    expect(towers.size).toBe(4)
  }
})

test('parapets meet both approach rails and the asphalt stays flush across the scheduled bridges', () => {
  const source = {
    pos: new Float32Array([-4.75, 0, 80, 4.75, 0, -80]),
    normal: new Float32Array([1, 0, 0, 1, 0, 0]),
  }
  for (const biome of [1, 4, JOURNEY])
    for (const width of [6, 11]) {
      const c = { ...defaults, biome, width, hills: 1.6, bends: 1.55 }
      const { ground } = surfaceGrid(c),
        road = new Road(c)
      for (const [i, station] of decks.entries()) {
        const centre = station + 2240 * (i - 24)
        if (!isViaduct(centre, c)) continue
        expect(deckOffset(centre)).toBe(0)
        const index = Math.floor(centre / CHUNK)
        const { pos } = fitViaduct(source, c, index, centre)
        for (const side of [-1, 1]) {
          const s = centre + 80 * side
          expect(isViaduct(s, c)).toBe(true)
          const p = point(road.at(s), side * (width * 0.5 + 0.65))
          const k = side < 0 ? 0 : 3
          expect(pos[k]).toBeCloseTo(p.x, 4)
          expect(pos[k + 1]).toBeCloseTo(p.y, 4)
          expect(pos[k + 2]).toBeCloseTo(p.z + index * CHUNK, 4)
          for (const d of [-2, 2]) {
            expect(hasRail(c, s + d, side)).toBe(true)
            expect(elevation(road, s + d, side * width * 0.35)).toBeCloseTo(
              point(road.at(s + d), side * width * 0.35).y,
              7,
            )
          }
        }
        expect(ground(road.at(centre), 0).y).toBeLessThan(waterLevel(c))
      }
    }
})
test('an ordinary bridge keeps its original piers', () => {
  const c = { ...defaults, biome: 0, density: 0 }
  const { result } = runTerrainJob({ i: 4, c, version: 1 })
  expect(result.tile?.viaduct).toBeUndefined()
  expect(result.tile?.props.bridge.length).toBeGreaterThan(0)
})
