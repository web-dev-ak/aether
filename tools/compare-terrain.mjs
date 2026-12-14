// Compare module output against the saved M0 generator without a renderer.
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { rolldown } from 'rolldown'

async function load(file) {
  const build = await rolldown({ input: resolve(file), platform: 'node' })
  try {
    const { output } = await build.generate({ format: 'esm' })
    return await import(
      'data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64')
    )
  } finally {
    await build.close()
  }
}
function signature(tile) {
  const hash = createHash('sha256')
  hash.update(JSON.stringify([tile.index, tile.props, tile.grassStarts]))
  for (const key of ['land', 'pavement', 'gravel', 'grass'])
    for (const arr of Object.values(tile[key])) if (arr) hash.update(arr)
  return hash.digest('hex')
}
if (!isMainThread) {
  // Run the shipping worker with real transferable buffers in a Node thread.
  globalThis.self = { postMessage: (data, { transfer }) => parentPort.postMessage(data, transfer) }
  await import(workerData)
  parentPort.on('message', (data) => self.onmessage({ data }))
} else {
  const src = process.argv[2]
  if (!src) throw Error('Pass the archived src folder as the first argument')
  const old = await load(resolve(src, 'terrain.ts'))
  const { defaults, fjordRide } = await load('src/config.ts')
  const files = readdirSync('dist/assets').filter((name) => /^worker-.*\.js$/.test(name))
  if (files.length !== 1) throw Error('Run npm run build before checking the terrain worker')
  const worker = new Worker(new URL(import.meta.url), {
    workerData: pathToFileURL(resolve('dist/assets', files[0])).href,
  })
  async function send(job, transfer = []) {
    const next = once(worker, 'message', { signal: AbortSignal.timeout(15000) })
    worker.postMessage({ ...job, version: 7 }, transfer)
    const [result] = await next
    if (result.version !== 7 || result.i !== job.i) throw Error('Unexpected worker response')
    return result
  }
  const runs = []
  try {
    for (const [name, config, indexes] of [
      ['Alpine', {}, [0, -1, -2, 1, 3, 5]],
      ['Fjord', fjordRide, [0, 7, 8]],
      ['Meadow', { biome: 3 }, [2]],
      ['Desert', { biome: 7, quality: 0 }, [-6]],
      ['Snow', { biome: 8 }, [10000]],
    ]) {
      const c = { ...defaults, ...config }
      for (const i of indexes) {
        const full = old.generate(c, i)
        const { tile, plan, ms: surfaceMs } = await send({ c, i })
        const rootsBytes = plan.roots.byteLength
        const { detail, ms: detailMs } = await send({ plan, i }, [plan.roots.buffer])
        if (plan.roots.byteLength) throw Error('Expected roots to move to the worker')
        const digest = signature(full)
        if (signature({ ...tile, ...detail }) !== digest)
          throw Error('Geometry differs for ' + name + ' at ' + i)
        runs.push({
          name,
          i,
          digest,
          oldMs: full.ms,
          surfaceMs,
          detailMs,
          rootsBytes,
          grassBytes: Object.values(full.grass).reduce(
            (sum, arr) => sum + (arr?.byteLength ?? 0),
            0,
          ),
        })
      }
    }
    console.log(JSON.stringify({ node: process.version, worker: files[0], runs }, null, 2))
  } finally {
    await worker.terminate()
  }
}
