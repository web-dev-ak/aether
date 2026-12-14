export function stats(items) {
  if (!items.length) return null
  const sorted = [...items].sort((a, b) => a - b)
  const q = (n) => sorted[Math.ceil(n * sorted.length) - 1]
  return {
    n: items.length,
    mean: items.reduce((a, b) => a + b, 0) / items.length,
    p50: q(0.5),
    p95: q(0.95),
    p99: q(0.99),
    max: sorted.at(-1),
    over33: items.filter((x) => x > 33.4).length,
  }
}
export function summarize({ info, frames, events, longTasks, checkpoints }, warmup) {
  const start = frames[0].now
  const drawn = frames.filter((row) => row.interval > 0)
  const steady = drawn.filter((row) => row.now - row.interval - start >= warmup * 1000)
  const fields = [
    'interval',
    'cpu',
    'mainCpu',
    'lakeCpu',
    'mirrorsCpu',
    'canopyCpu',
    'mainGpu',
    'lakeGpu',
    'mirrorsGpu',
    'canopyGpu',
    'draws',
    'buildMs',
    'bufferBytes',
  ]
  const sample = (rows, key) => stats(rows.map((f) => f[key]).filter(Number.isFinite))
  const metrics = Object.fromEntries(fields.map((k) => [k, sample(steady, k)]))
  const captures = steady.filter((row) => row.mirrorsDraws > 0)
  // A zero-cost skipped frame would dilute the cost of actual reflection work.
  if (captures.length) {
    metrics.mirrorCaptureGpu = sample(captures, 'mirrorsGpu')
    metrics.mirrorCaptureCpu = sample(captures, 'mirrorsCpu')
    metrics.mirrorTriangles = sample(captures, 'mirrorTriangles')
    for (const [side, key] of ['leftMirrorMs', 'rightMirrorMs'].entries()) {
      const times = captures.filter((row) => row.mirrorSide === side).map((row) => row.now)
      metrics[key] = stats(times.slice(1).map((t, i) => t - times[i]))
    }
  }
  const windows = []
  for (let t = 0; t < info.end.elapsed; t += 5000) {
    const rows = drawn.filter((r) => r.now - start >= t && r.now - start < t + 5000)
    if (rows.length)
      windows.push({
        start: t,
        interval: sample(rows, 'interval'),
        size: [rows.at(-1).width, rows.at(-1).height],
      })
  }
  const stalls = [...drawn]
    .sort((a, b) => b.interval - a.interval)
    .slice(0, 10)
    .map((row) => {
      const prev = frames[frames.indexOf(row) - 1]
      const tasks = longTasks.filter(([t, d]) => t < row.inputAt && t + d > prev.inputAt)
      return {
        ms: row.now - start,
        interval: row.interval,
        priorCpu: prev.cpu,
        priorMain: prev.mainCpu,
        priorGpu: prev.mainGpu,
        priorBuilds: prev.builds,
        builds: row.builds,
        priorLake: prev.lakeDraws,
        priorMirror: prev.mirrorsDraws,
        priorCanopy: prev.canopyDraws,
        priorBytes: prev.bufferBytes,
        origin: prev.origin,
        size: [prev.width, prev.height],
        tasks,
      }
    })
  return {
    fps: 1000 / metrics.interval.mean,
    metrics,
    windows,
    stalls,
    checkpoints,
    events,
    missing: frames.filter((r) => !r.submitted).length,
    clampedMs: frames.reduce((sum, f) => sum + (f.clamped || 0), 0),
    rebases: new Set(frames.map((f) => f.origin)).size - 1,
    resolutions: [...new Set(frames.map((f) => f.width + 'x' + f.height))],
    ...info.end,
  }
}
