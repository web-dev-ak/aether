import { dressing, offroadHorizonGeometry, offroadTileGeometry, packOffroadGeometry, type OffroadMeshData } from './offroad-mesh'
import { createFreeTerrain, OFFROAD_TILE } from './offroad-terrain'
import type { OffroadJob, OffroadReply } from './offroad-jobs'

self.onmessage = (message: MessageEvent<OffroadJob>) => {
  const job = message.data
  const source = createFreeTerrain(job.source)
  const packets: Transferable[] = []
  const pack = (data: OffroadMeshData) => {
    packets.push(data.position.buffer, data.color.buffer, data.normal.buffer)
    if (data.index) packets.push(data.index.buffer)
    return data
  }
  const land = job.land.map(([x, z]): [string, OffroadMeshData] => [
    x + ':' + z, pack(packOffroadGeometry(offroadTileGeometry(source, x, z))),
  ])
  const plants = job.dressing.map(([x, z]): [string, OffroadMeshData] => [
    x + ':' + z, pack(packOffroadGeometry(dressing(source, x, z), true)),
  ])
  const horizon = pack(packOffroadGeometry(offroadHorizonGeometry(source, (job.ix + 0.5) * OFFROAD_TILE, (job.iz + 0.5) * OFFROAD_TILE)))
  const reply: OffroadReply = { serial: job.serial, land, dressing: plants, horizon }
  self.postMessage(reply, { transfer: packets })
}
