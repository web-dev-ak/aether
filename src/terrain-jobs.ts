import { packGrass, prepareTerrain, type GrassPlan } from './terrain'
import type { Settings } from './config'

export type TerrainJob = { i: number; version: number } & (
  { c: Settings; plan?: never } | { plan: GrassPlan }
)

export function runTerrainJob(job: TerrainJob) {
  const { i, version } = job
  const start = performance.now()
  if (job.plan) {
    const detail = packGrass(job.plan)
    return {
      result: { i, version, detail, ms: performance.now() - start },
      transfer: [detail.strips[0].pos.buffer],
    }
  }
  const { tile, plan } = prepareTerrain(job.c, i)
  return {
    result: { i, version, tile, plan, ms: performance.now() - start },
    transfer: [
      plan.roots.buffer,
      ...[tile.land, tile.pavement, tile.gravel, tile.timber].flatMap((obj) =>
        Object.values(obj)
          .filter(Boolean)
          .map((a) => a.buffer),
      ),
    ],
  }
}
export type TerrainReply = ReturnType<typeof runTerrainJob>['result']
