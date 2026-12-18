import { clamp } from './config'

type Pad = { axis: number; gas: number; brake: number; buttons: number }
type Change = { at: number; source: string; action: number; down: boolean; pad?: Pad }
const neutral: Pad = { axis: 0, gas: 0, brake: 0, buttons: 0 }

// Timestamps share the rAF time origin. Apply a change only when the fixed
// tick reaches it, even if a long display frame spans both press and release.
export class RideControls {
  private held = new Map<string, number>()
  private pending: Change[] = []
  private pad = neutral
  private sampled = neutral
  private counts = new Uint16Array(21)
  private controls = { turn: 0, gas: 0, brake: 0, rear: 0, reverse: false }
  clear() {
    this.pending.length = 0
    this.counts.fill(0)
    this.held.clear()
    this.pad = this.sampled = neutral
  }
  private schedule(event: Change) {
    // Input device clocks sometimes deliver an older sample after a newer
    // keyboard event. Preserve arrival order for equal timestamps.
    const list = this.pending
    if (list.length >= 256) this.clear()
    let i = list.length
    while (i && list[i - 1].at > event.at) i--
    list.splice(i, 0, event)
  }
  set(at: number, source: string, action: number, down: boolean) {
    this.schedule({ at, source, action, down })
  }
  gamepad(at: number, axis: number, gas: number, brake: number, buttons: number) {
    const prior = this.sampled
    if (
      prior.axis === axis &&
      prior.gas === gas &&
      prior.brake === brake &&
      prior.buttons === buttons
    )
      return
    this.sampled = { axis, gas, brake, buttons }
    this.schedule({ at, source: 'pad', action: -1, down: false, pad: this.sampled })
  }
  at(time: number, command: (index: number) => void) {
    while (this.pending.length && this.pending[0].at <= time + 1e-6) {
      const { source, action, down, pad } = this.pending.shift()!
      if (pad) {
        const pressed = pad.buttons & ~this.pad.buttons
        this.pad = pad
        if (pressed & 2) command(10)
        if (pressed & 4) command(5)
        if (pressed & 8) command(6)
      } else if (action === 5 || action === 6 || action === 10) {
        if (down) command(action)
      } else {
        const old = this.held.get(source)
        if (old !== undefined) {
          this.counts[old]--
          this.held.delete(source)
        }
        if (down && ((action >= 0 && action <= 4) || action === 20)) {
          this.held.set(source, action)
          this.counts[action]++
        }
      }
    }
    const c = this.controls
    c.turn = clamp(Math.sign(this.counts[3]) - Math.sign(this.counts[2]) + this.pad.axis, -1, 1)
    c.gas = this.counts[0] ? 1 : this.pad.gas
    c.brake = this.counts[1] ? 1 : this.pad.brake
    c.rear = this.counts[4] || (this.pad.buttons & 32) ? 1 : 0
    c.reverse = Boolean(this.counts[20] || (this.pad.buttons & 16))
    return c
  }
}
