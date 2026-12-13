import { Engine, idleInput } from './engine'
declare const sampleRate: number
declare class AudioWorkletProcessor {
  port: MessagePort
}
declare function registerProcessor(name: string, cls: typeof AudioWorkletProcessor): void

class Combustion extends AudioWorkletProcessor {
  engine = new Engine(sampleRate)
  input = idleInput
  constructor() {
    super()
    this.port.onmessage = ({ data }) => {
      this.input = data
    }
  }
  process(_: Float32Array[][], outputs: Float32Array[][]) {
    this.engine.process(this.input, outputs[0][0], outputs[1][0])
    return true
  }
}
registerProcessor('aether-combustion', Combustion)
