// Runs in an isolated benchmark page. No imports or browser globals are installed
// in release builds. Rows describe rAF starts, CPU submission and asynchronous GPU time.
export function installTrace({ seconds, detail, omit, tape, start = 0 }) {
  const { probe, ride, world, view, renderer, sound, bike, atm, mirrors, film, metrics } =
    window.aether
  const canvas = renderer.domElement
  const marker = bike.root.position.clone()
  function project(point, camera) {
    point.applyMatrix4(camera.matrixWorldInverse)
    if (point.z >= -camera.near) return null
    point.applyMatrix4(camera.projectionMatrix)
    return [(1 + point.x) * canvas.width * 0.5, (1 - point.y) * canvas.height * 0.5]
  }
  function landmarks(camera) {
    // Axle pivots come from the live GLB. The merged tank's crown is the
    // central section of the loft in design.mjs, expressed in chassis metres.
    const h = ride.c.bike === 2 ? 0.034 : ride.c.bike === 5 ? -0.08 : 0
    const front = project(marker.setFromMatrixPosition(bike.front.matrixWorld), camera)
    const rear = project(marker.setFromMatrixPosition(bike.rear.matrixWorld), camera)
    const tank = project(
      marker.set(0, 1.01 + h, -0.182).applyMatrix4(bike.chassis.matrixWorld),
      camera,
    )
    marker.set(0, 0, -1).applyQuaternion(camera.quaternion)
    marker.y = 0
    const horizon = project(marker.normalize().multiplyScalar(1000).add(camera.position), camera)
    return { front, rear, tank, horizon }
  }
  const gl = renderer.getContext()
  const gpu = detail && gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const adapter = gl.getExtension('WEBGL_debug_renderer_info')
  const info = {
    renderer: adapter ? gl.getParameter(adapter.UNMASKED_RENDERER_WEBGL) : null,
    gpuTimer: Boolean(gpu),
    concurrency: navigator.hardwareConcurrency,
    dpr: devicePixelRatio,
    viewport: [innerWidth, innerHeight],
    settings: structuredClone(ride.c),
    programsBeforeRide: renderer.info.programs?.length,
    readyAtMs: performance.now(),
  }
  // Keep the replay clock independent of the callback cadence.
  const frames = [],
    controls = [],
    checkpoints = [],
    events = [],
    longTasks = [],
    pending = []
  const startAt = performance.now()
  let tick = 0,
    index = 0,
    action,
    first,
    last,
    current,
    started,
    finished = false,
    buildMs = 0,
    builds = 0
  let sent = 0,
    port,
    previousGear = 1
  const observer =
    detail &&
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        if (longTasks.length < 1024) longTasks.push([e.startTime, e.duration])
    })
  if (observer) observer.observe({ type: 'longtask' })
  function drain() {
    if (!gpu || !pending.length) return
    const invalid = gl.getParameter(gpu.GPU_DISJOINT_EXT)
    while (pending.length) {
      const { q, row, field } = pending[0]
      if (!invalid && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break
      if (!invalid) row[field] = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6
      gl.deleteQuery(q)
      pending.shift()
    }
  }
  // Measure the four non-overlapping passes, including any internal resolves.
  function instrument(obj, method, name) {
    const original = obj[method].bind(obj)
    obj[method] = (...args) => {
      if (!current) return original(...args)
      if (name === omit) return
      const row = current
      const query = gpu && pending.length < 96 && gl.createQuery()
      if (query) gl.beginQuery(gpu.TIME_ELAPSED_EXT, query)
      const t = performance.now()
      const draws = row.draws
      const triangles = row.triangles
      try {
        return original(...args)
      } finally {
        row[name + 'Cpu'] = performance.now() - t
        row[name + 'Draws'] = row.draws - draws
        if (name === 'mirrors' && row.mirrorsDraws) {
          row.mirrorTriangles = row.triangles - triangles
          row.mirrorSide = mirrors.buffer.viewport.x > 0 ? 1 : 0
        }
        if (query) {
          gl.endQuery(gpu.TIME_ELAPSED_EXT)
          pending.push({ q: query, row, field: name + 'Gpu' })
        }
      }
    }
  }
  if (detail) {
    for (const method of ['linkProgram', 'texImage2D', 'texSubImage2D']) {
      const submit = gl[method].bind(gl)
      gl[method] = (...args) => {
        if (current) current[method] = (current[method] ?? 0) + 1
        return submit(...args)
      }
    }
    instrument(world.canopy, 'draw', 'canopy')
    instrument(atm.lake, 'capture', 'lake')
    instrument(mirrors, 'draw', 'mirrors')
    instrument(film, 'draw', 'main')
    const render = renderer.render.bind(renderer)
    renderer.render = (...args) => {
      const before = renderer.info.autoReset ? 0 : renderer.info.render.calls
      const triangles = renderer.info.autoReset ? 0 : renderer.info.render.triangles
      const result = render(...args)
      if (current) {
        current.draws += renderer.info.render.calls - before
        current.triangles += renderer.info.render.triangles - triangles
        const added = current.linkProgram - (current.links?.length ?? 0)
        if (added > 0) {
          current.links ??= []
          const programs = renderer.info.programs.slice(-added)
          const names = programs.map((p) => ({
            pass: args[1].layers.mask,
            shader: p.name,
            key: p.cacheKey.slice(0, 120),
          }))
          args[0].traverseVisible((obj) => {
            if (!obj.material) return
            const index = programs.indexOf(renderer.properties.get(obj.material).currentProgram)
            if (index !== -1) names[index].material = obj.name || obj.material.name || obj.type
          })
          current.links.push(...names)
        }
      }
      return result
    }
    // Track buffer ownership without retaining discarded tiles. Three can
    // upload attributes even when a mesh has an empty draw range.
    const owners = new WeakMap()
    function trackChunk(group, index) {
      group?.traverse((o) => {
        if (!o.isMesh) return
        const g = o.geometry
        const label = o.name === 'blades' ? 'grass' : o.isInstancedMesh ? 'props' : 'surface'
        const tag = { index, label, g }
        if (o.instanceMatrix) owners.set(o.instanceMatrix.array, tag)
        if (o.instanceColor) owners.set(o.instanceColor.array, tag)
        if (!o.userData.temporary && label === 'props') return
        if (g.index) owners.set(g.index.array, tag)
        for (const attr of Object.values(g.attributes)) owners.set(attr.array, tag)
      })
    }
    for (const [index, group] of world.chunks) trackChunk(group, index)
    for (const method of ['build', 'buildGrass']) {
      const build = world[method].bind(world)
      world[method] = (...args) => {
        const t = performance.now()
        build(...args)
        buildMs += performance.now() - t
        builds++
        const index = method === 'build' ? args[0].index : args[0]
        trackChunk(world.chunks.get(index), index)
      }
    }
    // Count bytes submitted for buffers, including instanced and dynamic meshes.
    for (const method of ['bufferData', 'bufferSubData']) {
      const submit = gl[method].bind(gl)
      gl[method] = (...args) => {
        if (current) {
          const i = method === 'bufferData' ? 1 : 2
          const data = args[i]
          const length = args[4]
          const bytes =
            typeof data === 'number'
              ? data
              : length && data?.BYTES_PER_ELEMENT
                ? length * data.BYTES_PER_ELEMENT
                : data?.byteLength || 0
          current.bufferBytes += bytes
          const owner = owners.get(data)
          if (owner) {
            const key = owner.label + ':' + owner.index
            const uploads = (current.uploads ??= {})
            uploads[key] = (uploads[key] || 0) + bytes
            if (owner.g.drawRange.count === 0)
              current.emptyRangeBytes = (current.emptyRangeBytes || 0) + bytes
          }
        }
        return submit(...args)
      }
    }
  }
  if (omit === 'film') ride.c.film = false
  // Keep the same geometry, shaders and rider IK. Only freeze the four
  // fabric weights, so comparison runs measure the cost of animating them.
  if (omit === 'cloth') {
    const cloth = bike.pilot.cloth
    cloth.update = () => {}
    cloth.apply = (weights) => weights.fill(0)
  }
  if (omit === 'visibility') {
    // Invalidate a pending menu sample and leave the usual reflection
    // cadence in place for the control run.
    atm.lake.origin = NaN
    atm.lake.onBeforeRender = () => {}
  }
  if (omit === 'shadows') atm.key.castShadow = false
  if (omit === 'foliage') {
    world.firs.visible = false
    const lod = world.lod.bind(world)
    world.lod = (i, g) => {
      lod(i, g)
      for (const o of g.children)
        if (['trees', 'grove', 'blades'].includes(o.name)) o.visible = false
    }
    for (const [i, g] of world.chunks) world.lod(i, g)
  }
  // Short runs only, while the starting ring extends beyond the entire test.
  if (omit === 'prefetch') {
    // Keep accepting near grass jobs as the ride advances through the ring.
    Object.defineProperty(world, 'ahead', { get: () => Math.max(3, 5 - world.last) })
  }
  probe.begin = (now, dt) => {
    if (finished) return
    started = performance.now()
    first ??= now
    current = { now, dt, draws: 0, triangles: 0, bufferBytes: 0 }
    if (start && !frames.length) {
      ride.state.s = start
      view.instant = true
    }
    if (!tick) info.initial = { ...ride.state }
    if (!detail) return
    drain()
    if (sound.worklet && !port) {
      port = sound.worklet.port
      const post = port.postMessage.bind(port)
      port.postMessage = (...args) => {
        sent++
        return post(...args)
      }
    }
    current.inputAt = performance.now()
  }
  probe.tick = (input) => {
    if (finished) return
    if (tape) {
      if (tape[index]?.tick === tick) action = tape[index++]
      if (action.tick === tick) {
        if (ride.state.auto !== action.auto) ride.predict = 0
        ride.state.auto = action.auto
        ride.c.weather = action.weather
      }
      input.gas = action.gas
      input.brake = action.brake
      input.rear = action.rear
      input.turn = action.turn
    }
    const m = ride.state
    const prev = controls.at(-1)
    if (
      !prev ||
      prev.auto !== m.auto ||
      prev.weather !== ride.c.weather ||
      prev.gas !== input.gas ||
      prev.brake !== input.brake ||
      prev.rear !== input.rear ||
      prev.turn !== input.turn
    )
      controls.push({ tick, ...input, auto: m.auto, weather: ride.c.weather })
    if (tick % 120 === 0)
      checkpoints.push({ tick, s: m.s, d: m.d, v: m.v, heading: m.heading, gear: m.gear })
    if (previousGear !== m.gear) {
      events.push({ tick, gear: m.gear, audioTime: sound.ctx?.currentTime })
      previousGear = m.gear
    }
    tick++
  }
  probe.finish = (submitted, fraction) => {
    if (!current) return
    const row = current,
      m = ride.state,
      camera = view.camera
    const { origin, scale, reduced, adaptation } = metrics()
    Object.assign(row, {
      submitted,
      tick,
      width: canvas.width,
      height: canvas.height,
      origin,
      s: m.s,
      d: m.d,
      v: m.v,
    })
    if (submitted) {
      if (last != null) row.interval = row.now - last
      last = row.now
    }
    if (detail && submitted && (!frames.length || (adaptation && adaptation.previous !== scale))) {
      // Check CSS output geometry only at startup and resolution changes.
      const bounds = (element) => {
        const r = element.getBoundingClientRect()
        return [r.x, r.y, r.width, r.height]
      }
      row.viewport = bounds(canvas)
      row.meter = bounds(document.getElementById('fps-meter'))
      row.hud = bounds(document.querySelector('.rideHUD'))
    }
    if (detail)
      Object.assign(row, {
        fraction,
        scale,
        reduced,
        adaptation,
        programs: renderer.info.programs?.length,
        raining: atm.drops.visible,
        clamped: Math.max(0, row.now - (frames.at(-1)?.now ?? row.now) - 115),
        fork: m.fork,
        shock: m.shock,
        heading: m.heading,
        lean: m.lean,
        gear: m.gear,
        rpm: m.rpm,
        bike: [...bike.root.position.toArray()],
        eye: camera.position.toArray(),
        rotation: camera.quaternion.toArray(),
        landmarks: submitted ? landmarks(camera) : null,
        queue: world.pending.size,
        chunks: world.chunks.size,
        workerMs: world.ms,
        rebuilding: world.rebuilding,
        waterOccluded: atm.lake.hiddenByTerrain,
        builds,
        buildMs,
        audioSequence: sent,
        shiftSequence: sound.input.shiftSequence,
        shiftTime: sound.input.shiftTime,
        audioTime: sound.ctx?.currentTime,
        shift: sound.input.shift,
      })
    builds = buildMs = 0
    row.cpu = performance.now() - started
    frames.push(row)
    current = null
    if (row.now - first >= seconds * 1000 || frames.length >= 36000) {
      finished = true
      if (observer) observer.disconnect()
      info.end = {
        ticks: tick,
        mode: sound.mode,
        audioState: sound.ctx?.state,
        collisions: ride.collisions,
        km: m.km,
        elapsed: row.now - first,
        traceToFirstSampleMs: detail ? frames[0].inputAt - startAt : null,
        auto: m.auto,
      }
      window.traceReady = true
    }
  }
  window.collectTrace = () => {
    drain()
    return { info, frames, events, longTasks, controls, checkpoints }
  }
}
