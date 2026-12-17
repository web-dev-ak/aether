import { MotorEvents } from './motor-events'
declare const sampleRate: number
declare const currentFrame: number
declare class AudioWorkletProcessor {
  port: MessagePort
}
declare function registerProcessor(name: string, cls: typeof AudioWorkletProcessor): void

class Combustion extends AudioWorkletProcessor {
  private readonly motor = new MotorEvents(sampleRate)
  constructor() {
    super()
    this.port.onmessage = ({ data }) => {
      this.motor.post(data)
    }
  }
  process(_: Float32Array[][], outputs: Float32Array[][]) {
    this.motor.render(currentFrame, outputs[0][0], outputs[1][0])
    return true
  }
}
registerProcessor('aether-combustion', Combustion)
