import { newRun } from './run-output.mjs'
const outputDir = newRun('listen')
// Offline audition of the same two audio buses that feed the browser mix.
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
})
try {
  const { Engine } = await server.ssrLoadModule('/src/engine.ts')
  const rate = 24000,
    n = rate * 10,
    buf = Buffer.alloc(44 + 2 * n)
  buf.write('RIFF')
  buf.writeUInt32LE(36 + n * 2, 4)
  buf.write('WAVEfmt ', 8)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24)
  buf.writeUInt32LE(rate * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(n * 2, 40)
  const voice = 6,
    motor = new Engine(rate),
    exhaust = new Float32Array(128),
    block = new Float32Array(128)
  let peak = 0,
    power = 0,
    mean = 0
  for (let i = 0; i < n; i += 128) {
    const t = i / rate,
      rpm =
        t < 1.5
          ? 1120
          : t < 4.1
            ? 1120 + 1820 * (t - 1.5)
            : t < 7
              ? 3900 + 830 * (t - 4.1)
              : Math.max(1100, 6300 - 1840 * (t - 7))
    motor.process(
      {
        voice,
        rpm,
        revs: rpm / 8000,
        load: t < 1.5 ? 0.012 : t < 7 ? 0.8 : 0.002,
        shift: +(t > 4.1 && t < 4.26),
        brake: 0,
      },
      exhaust,
      block,
    )
    for (let j = 0; j < 128 && i + j < n; j++) {
      const y = (exhaust[j] * 0.8 + block[j] * 0.9) * Math.min(1, i / 900, (n - i - j) / 1200)
      peak = Math.max(peak, Math.abs(y))
      power += y * y
      mean += y
      buf.writeInt16LE(Math.round(Math.max(-1, Math.min(y, 1)) * 32766), 44 + 2 * (i + j))
    }
  }
  console.log({ peak, rms: Math.sqrt(power / n), mean: mean / n })
  assert(peak < 1 && peak > 0.1)
  writeFileSync(outputDir + 'twin-270.wav', buf)
} finally {
  await server.close()
}
