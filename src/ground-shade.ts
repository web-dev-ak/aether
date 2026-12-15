import * as T from 'three'
import type { TerrainTile } from './terrain'
import type { Machine } from './machine'
import { CHUNK } from './road'

const size = 512,
  density = 8
// The cache is 64 m wide. Rebuild after 10 m of travel. The outer
// falloff is relative to the bike, so scrolling never moves a shadow.
export class GroundShade {
  private pixels = new Uint8Array(size * size)
  private texture = new T.DataTexture(this.pixels, size, size, T.RedFormat)
  private centre = new T.Vector2(Infinity, Infinity)
  private revision = -1
  private stamps = new WeakMap<T.Group, Float32Array>()
  private origin = new T.Vector2()
  private wheels = new T.Vector4()
  private point = new T.Vector3()
  private lean = { value: 0 }
  constructor() {
    this.texture.minFilter = this.texture.magFilter = T.LinearFilter
  }

  attach(group: T.Group, tile: TerrainTile) {
    // Store only footprint coordinates. Drop the source arrays along
    // with the rest of the worker reply after the instances are uploaded.
    const data: number[] = []
    // Keep z relative to the tile so Float32 precision is unchanged on long rides.
    for (const [x, , z, , h] of tile.props.trees) {
      data.push(x, z, h * 0.185, 0.38, x, z, h * 0.052, 0.67)
    }
    for (const [x, , z, , h] of tile.props.shrubs ?? []) data.push(x, z, h * 0.88, 0.61)
    for (const [x, , z, bx, , bz, r] of tile.falls ?? []) {
      const count = Math.ceil(Math.hypot(bx - x, bz - z) / r)
      for (let i = 0; i <= count; i++) {
        const t = i / count
        data.push(x + (bx - x) * t, z + (bz - z) * t, r * (2.7 - 0.75 * t), 0.8)
      }
    }
    for (const group of [tile.props.stones, tile.props.riprap ?? []])
      for (const [x, , z, , a, b] of group) data.push(x, z, a * (0.94 + 0.47 * b), 0.68)
    for (const [x, , z, yaw] of tile.props.guardrail) {
      // The post sits 69 mm outside the Sculta beam's origin.
      const px = x + 0.069 * Math.cos(yaw),
        pz = z - 0.069 * Math.sin(yaw)
      data.push(px, pz, 0.61, 0.32, px, pz, 0.244, 0.74)
    }
    for (const kind of ['lamp', 'chevron'] as const)
      for (const [x, , z] of tile.props[kind]) data.push(x, z, 0.34, 0.65)
    this.stamps.set(group, new Float32Array(data))
  }

  // Rasterise the strongest blocker so overlapping crowns cannot crush
  // the forest floor to black. Texel centres are fixed in absolute space.
  refresh(position: T.Vector3, origin: number, revision: number, chunks: Map<number, T.Group>) {
    const x = position.x,
      z = position.z - origin
    if (
      this.revision !== revision ||
      Math.abs(x - this.centre.x) >= 10 ||
      Math.abs(z - this.centre.y) >= 10
    ) {
      this.revision = revision
      this.centre.set(Math.round(x), Math.round(z))
      this.pixels.fill(0)
      for (const [i, group] of chunks) {
        if (Math.abs((i + 0.5) * CHUNK + this.centre.y) > CHUNK / 2 + 70) continue
        const pts = this.stamps.get(group)
        if (!pts) continue
        for (let p = 0; p < pts.length; p += 4) {
          const u = (pts[p] - this.centre.x) * density + size / 2 - 0.5
          const v = (pts[p + 1] - i * CHUNK - this.centre.y) * density + size / 2 - 0.5
          const radius = pts[p + 2] * density
          if (u < -radius || v < -radius || u > size + radius || v > size + radius) continue
          const inv = 1 / (radius * radius),
            opacity = pts[p + 3] * 255
          const x0 = Math.max(0, Math.ceil(u - radius)),
            x1 = Math.min(size - 1, u + radius)
          const y0 = Math.max(0, Math.ceil(v - radius)),
            y1 = Math.min(size - 1, v + radius)
          for (let j = y0; j <= y1; j++) {
            const row = 1 - (j - v) * (j - v) * inv
            for (let k = x0; k <= x1; k++) {
              const a = row - (k - u) * (k - u) * inv
              if (a > 0) this.pixels[j * size + k] = Math.max(this.pixels[j * size + k], opacity * a * a)
            }
          }
        }
      }
      this.texture.needsUpdate = true
    }
    this.origin.set(this.centre.x, this.centre.y + origin)
  }

  follow(bike: Pick<Machine, 'root' | 'chassis' | 'front' | 'rear'>) {
    // Follow the actual fork and swingarm pivots. Project from the hub
    // along the wheel plane to the centre of the rounded tread.
    const roll = bike.chassis.rotation.z
    this.lean.value = -Math.sin(roll)
    const p = this.point
    for (const wheel of [bike.front, bike.rear]) {
      wheel.getWorldPosition(p)
      bike.root.worldToLocal(p)
      p.x += Math.max(0, p.y - 0.085) * Math.tan(roll)
      p.y = 0
      bike.root.localToWorld(p)
      if (wheel === bike.front) {
        this.wheels.x = p.x
        this.wheels.y = p.z
      } else {
        this.wheels.z = p.x
        this.wheels.w = p.z
      }
    }
  }

  receive(mat: T.MeshStandardMaterial) {
    const base = mat.onBeforeCompile,
      key = mat.customProgramCacheKey()
    mat.customProgramCacheKey = () => key + '-ground-shade'
    mat.onBeforeCompile = (s, r) => {
      base.call(mat, s, r)
      Object.assign(s.uniforms, {
        groundShade: { value: this.texture },
        shadeOrigin: { value: this.origin },
        wheelPoints: { value: this.wheels },
        bikeLean: this.lean,
      })
      s.fragmentShader =
        `
        uniform sampler2D groundShade;
        uniform vec2 shadeOrigin;
        uniform vec4 wheelPoints;
        uniform float bikeLean;
        float footprintFalloff(vec2 p){
          float a=max(0.,1.-dot(p,p));
          return a*a;
        }
        float groundVisibility(vec2 pos){
          vec2 rel=pos-(wheelPoints.xy+wheelPoints.zw)*.5;
          float r2=dot(rel,rel);
          if(r2>400.)return 1.;
          float ao=texture2D(groundShade,(pos-shadeOrigin)/64.+.5).r;
          float vis=1.-ao*(1.-smoothstep(196.,400.,r2));
          if(r2<3.24){
            vec2 span=wheelPoints.xy-wheelPoints.zw;
            float lengthBike=max(length(span),.01);
            vec2 axis=span/lengthBike;
            vec2 local=vec2(dot(rel,vec2(-axis.y,axis.x)),dot(rel,axis));
            vec2 patchPoint=vec2(local.x,abs(local.y)-lengthBike*.5);
            float tire=footprintFalloff(patchPoint/vec2(.135,.207));
            float wheel=footprintFalloff(patchPoint/vec2(.295,.425));
            local.x-=.26*bikeLean;
            float body=footprintFalloff(local/vec2(.71,1.32));
            vis*= (1.-.52*body)*(1.-.38*wheel)*(1.-.81*tire);
          }
          return vis;
        }
      ` +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        outgoingLight*=groundVisibility((cameraPosition-vViewPosition*mat3(viewMatrix)).xz);
        #include <opaque_fragment>
      `,
        )
    }
  }
}
