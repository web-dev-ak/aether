import { runTerrainJob, type TerrainJob } from './terrain-jobs'

import type { ArchTemplate } from './viaduct'
let template: ArchTemplate | undefined

self.onmessage = ({ data }: MessageEvent<TerrainJob | { template: ArchTemplate }>) => {
  if ('template' in data) {
    template = data.template
    return
  }
  const { result, transfer } = runTerrainJob(data, template)
  self.postMessage(result, { transfer })
}
