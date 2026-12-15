import { packGrass, prepareTerrain, type GrassPlan } from './terrain'
import type { Settings } from './config'
import { fitViaduct, type ArchTemplate } from './viaduct'

export type TerrainJob = { i: number; version: number } & (
  { c: Settings; plan?: never } | { plan: GrassPlan }
)

export function runTerrainJob(job: TerrainJob, template?: ArchTemplate) {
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
  const arch =
    tile.viaduct !== undefined && template ? fitViaduct(template, job.c, i, tile.viaduct) : undefined
  return {
    result: { i, version, tile, arch, plan, ms: performance.now() - start },
    transfer: [
      plan.roots.buffer,
      ...(arch ? [arch.pos.buffer, arch.normal.buffer] : []),
      ...[tile.land, tile.pavement, tile.gravel, tile.timber].flatMap((obj) =>
        Object.values(obj)
          .filter(Boolean)
          .map((a) => a.buffer),
      ),
    ],
  }
}
export type TerrainReply = ReturnType<typeof runTerrainJob>['result']
