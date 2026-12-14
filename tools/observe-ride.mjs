// Drive a continuous route with the real worker, rig, camera and film pass.
// The second camera lives at absolute coordinates and never changes origin.
export function observe({ straight, count, motion = false }) {
  const { ride, view, bike, world, atm, probe, renderer, sound, metrics } = window.aether
  const rows = []
  const events = []
  const reference = new view.constructor()
  const root = bike.root.clone(false)
  const fixed = { root, chassis: bike.chassis }
  const canvas = renderer.domElement
  const v = root.position.clone()
  const originEye = v.clone()
  const previous = {}
  const viewUpdate = view.update.bind(view)
  let frame,
    tick = 0,
    skipped = 0,
    last = 0,
    now,
    dt,
    start,
    lastTime
  let current,
    canopy,
    lake,
    stop = false
  const state = () => ride.state
  const road = ride.road
  if (straight) {
    // Hold speed and distance to an exact test trajectory. Keep the real
    // suspension and wheel solve, rendering and streaming on the normal clock.
    const advance = ride.tick.bind(ride)
    ride.tick = (...args) => {
      advance(...args)
      const m = state()
      m.s = tick * 0.375
      m.v = 45
      m.d = ride.c.width * 0.25
      m.heading = m.side = m.yawRate = 0
    }
  }
  probe.begin = (t, elapsed) => {
    now = t
    dt = elapsed
    if (start == null) {
      start = t
      view.instant = true
      reference.camera.aspect = view.camera.aspect
      if (motion && ride.c.camera === 4) {
        // Start early enough for the existing cinematic orbit to reach the
        // upper part of its sweep during the first origin crossing.
        view.time = reference.time = Math.PI / 0.24 - 11
      }
      if (straight) Object.assign(state(), { v: 45, wheelF: 45, wheelR: 45, gear: 5 })
    }
    canopy = lake = false
  }
  probe.tick = () => {
    state().auto = true
    Object.assign(previous, state())
    tick++
  }
  for (const [obj, key] of [
    [world.canopy, 'draw'],
    [atm.lake, 'capture'],
  ]) {
    const original = obj[key].bind(obj)
    obj[key] = (...args) => {
      const drawn = original(...args)
      if (key === 'draw') canopy = !!drawn
      else lake = !!drawn
      return drawn
    }
  }
  view.update = (visual, machine, ...args) => {
    viewUpdate(visual, machine, ...args)
    if (start == null || stop || args[1] !== 'ride') return
    current = visual.state
    const p = road.at(current.s)
    const pose = visual.pose(p)
    root.position.set(pose.x, pose.y + 0.001, pose.z)
    root.rotation.set(Math.atan(pose.grade), -p.yaw - current.heading, Math.atan(pose.bank), 'YXZ')
    root.updateMatrixWorld()
    reference.update(visual, fixed, ...args)
    reference.camera.updateMatrixWorld()
  }
  const vectorError = (live, expected, origin) =>
    originEye
      .copy(live)
      .sub(expected)
      .sub(v.set(0, 0, origin))
      .length()
  function project(camera, point) {
    point.applyMatrix4(camera.matrixWorldInverse)
    if (point.z >= -camera.near) {
      if (motion) return null
      throw Error('Marker behind camera')
    }
    point.applyMatrix4(camera.projectionMatrix)
    return [(1 + point.x) * canvas.width * 0.5, (1 - point.y) * canvas.height * 0.5]
  }
  function measure(node, localY = 0, localZ = 0, contact = false) {
    // Recompose GLB pivots from their parent-local transforms for the control.
    // The live side reads the actual submitted world transforms.
    v.set(0, localY, localZ)
    for (let o = node; o !== bike.root; o = o.parent) v.applyMatrix4(o.matrix)
    // For contact, offset the axle along road up, not the rotating wheel's Y.
    if (contact) v.y -= 0.314
    const expected = project(reference.camera, v.applyMatrix4(root.matrixWorld))
    v.set(0, localY, localZ).applyMatrix4(node.matrixWorld)
    if (contact) v.addScaledVector(originEye.setFromMatrixColumn(bike.root.matrixWorld, 1), -0.314)
    const live = project(view.camera, v)
    if (!expected && !live) return null
    if (!expected || !live) throw Error('Clipping disagrees across the origin change')
    return [...expected, ...live]
  }
  function horizon(camera) {
    v.set(0, 0, -1).applyQuaternion(camera.quaternion)
    v.y = 0
    return project(camera, v.normalize().multiplyScalar(1000).add(camera.position))
  }
  function grid(camera, size, origin) {
    const result = []
    for (let i = 0; i < 2; i++) {
      v.setFromMatrixColumn(camera.matrixWorld, i)
      const texel = ((v.dot(camera.position) - v.z * origin) * size) / (camera.right - camera.left)
      result.push(texel - Math.round(texel))
    }
    return result
  }
  probe.finish = (submitted, fraction) => {
    if (stop) return
    if (!submitted) {
      skipped++
      return
    }
    const { origin } = metrics()
    const mix = (k) => previous[k] + (state()[k] - previous[k]) * fraction
    const contact = current.s
    const front = measure(bike.front),
      rear = measure(bike.rear)
    const tank = measure(bike.chassis, 1.01, -0.182)
    const sky = [...horizon(reference.camera), ...horizon(view.camera)]
    const canopyMap = world.canopy
    frame = {
      t: now - start,
      dt,
      interval: lastTime == null ? 0 : now - lastTime,
      s: contact,
      origin,
      speed: current.v,
      fork: current.fork,
      shock: current.shock,
      lean: current.lean,
      brake: current.brake,
      gear: current.gear,
      interpolation: Math.max(
        ...['s', 'd', 'clock', 'fork', 'shock'].map((k) => Math.abs(mix(k) - current[k])),
      ),
      root: vectorError(bike.root.position, root.position, origin),
      eye: vectorError(view.camera.position, reference.camera.position, origin),
      aim: vectorError(view.target, reference.target, origin),
      front,
      rear,
      tank,
      horizon: sky,
      ...(motion
        ? {
            screen: measure(bike.screen),
            contact: measure(ride.c.camera === 2 ? bike.front : bike.rear, 0, 0, true),
            altitude: view.camera.position.y - bike.root.position.y,
            shutter: window.aether.film.uniforms.shutter.value,
          }
        : {}),
      canopy,
      lake,
      canopyPhase: grid(canopyMap.camera, canopyMap.buffer.width, origin),
      sunPhase: grid(atm.key.shadow.camera, atm.key.shadow.mapSize.x, origin),
      engine: Math.abs(sound.input.rpm - Math.max(ride.bike.idle, state().rpm, sound.rev)),
      audio: sound.ctx?.currentTime,
      shift: sound.input.shiftSequence,
      queue: world.pending.size,
      tiles: world.chunks.size,
      width: canvas.width,
      height: canvas.height,
    }
    lastTime = now
    if (origin !== last) {
      events.push(rows.length)
      last = origin
    }
    rows.push(frame)
    if (contact > count * 256 + 12) {
      stop = true
      window.completed = true
      window.capture = {
        rows,
        events,
        tick,
        skipped,
        collisions: ride.collisions,
        audio: sound.mode,
        settings: { ...ride.c },
      }
    }
  }
  window.progress = () => [rows.length, events.length, frame?.s]
}
