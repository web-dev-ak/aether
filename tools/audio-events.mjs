// Run after npm run build. Serve just the shipped processor to a real browser;
// offline rendering isolates its two channels from the environment and GPU.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { join } from 'node:path'
import { launchChromium } from './browser-launch.mjs'
import { hash, newRun, saveJSON } from './run-output.mjs'

const assets = join(process.argv[2] || 'dist', 'assets')
const files = readdirSync(assets).filter((name) => /^motor\.worklet-.*\.js$/.test(name))
assert.equal(files.length, 1, 'Build AETHER first; expected one production worklet')
const code = readFileSync(join(assets, files[0]))
const output = newRun('audio-events')
const browser = await launchChromium()
const server = createServer((req, res) => {
  const script = req.url === '/motor.js'
  res.writeHead(200, { 'Content-Type': script ? 'application/javascript' : 'text/html' })
  res.end(script ? code : '<title>AETHER motor check</title>')
})
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:' + server.address().port + '/')
  const result = await page.evaluate(async () => {
    const rate = 48000
    const first = 3072
    const gap = 9600
    const length = rate
    async function render(shifts) {
      const ctx = new OfflineAudioContext(2, length, rate)
      await ctx.audioWorklet.addModule('/motor.js')
      const node = new AudioWorkletNode(ctx, 'aether-combustion', {
        numberOfInputs: 0,
        numberOfOutputs: 2,
        outputChannelCount: [1, 1],
      })
      const merger = ctx.createChannelMerger(2)
      node.connect(merger, 0, 0)
      node.connect(merger, 1, 1)
      merger.connect(ctx.destination)
      // All events arrive before a single render quantum, then the continuous
      // sample clears the timer. Only the simulation clock separates them.
      for (let n = 0; n <= shifts; n++) {
        const sample = {
          voice: 3,
          rpm: 4300,
          load: 0.8,
          revs: 0.53,
          brake: 0,
          shift: n ? 0.16 : 0,
          shiftSequence: n,
          shiftTime: (n * gap) / rate,
          shiftAt: first / rate,
          discardThrough: 0,
        }
        node.port.postMessage(sample)
        if (n === shifts) node.port.postMessage({ ...sample, shift: 0 })
      }
      // Hold the virtual clock at zero until all worker messages are available.
      const held = ctx.suspend(0)
      const rendered = ctx.startRendering()
      await held
      await ctx.audioWorklet.addModule('data:application/javascript,void%200')
      await ctx.resume()
      return rendered
    }
    let last = await render(0)
    const onsets = []
    const expected = []
    let peak = 0
    for (let n = 1; n <= 3; n++) {
      const current = await render(n)
      let onset = length
      for (let track = 0; track < 2; track++) {
        const x = current.getChannelData(track)
        const prev = last.getChannelData(track)
        for (let i = 0; i < length; i++) {
          if (x[i] !== prev[i]) onset = Math.min(onset, i)
          peak = Math.max(peak, Math.abs(x[i]))
        }
      }
      onsets.push(onset === length ? null : onset)
      expected.push(first + gap * (n - 1))
      last = current
    }
    return { rate, expected, onsets, peak }
  })
  const report = { browser: browser.version(), worklet: files[0], sha256: hash(code), ...result }
  saveJSON(output + 'audio-events.json', report)
  console.log(report)
  assert.deepEqual(result.onsets, result.expected, 'Shift cut lost, duplicated or mistimed')
  assert(result.peak > 0.1 && result.peak < 1, 'Unexpected silent or clipped synthetic buses')
} finally {
  server.close()
  await browser.close()
}
