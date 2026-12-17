import type { OffroadMeshData } from './offroad-mesh'
import type { OffroadOptions } from './offroad-terrain'

export interface OffroadJob {
  serial: number
  source: OffroadOptions
  ix: number
  iz: number
  land: [number, number][]
  dressing: [number, number][]
}
export interface OffroadReply {
  serial: number
  land: [string, OffroadMeshData][]
  dressing: [string, OffroadMeshData][]
  horizon: OffroadMeshData
}
