import { runTerrainJob, type TerrainJob } from './terrain-jobs'

self.onmessage = ({ data }: MessageEvent<TerrainJob>) => {
  const { result, transfer } = runTerrainJob(data)
  self.postMessage(result, { transfer })
}
