import * as T from 'three'
import { defaults, random, type Settings } from './config'

// The camera can cross thousands of floating origins. Each grid patch stays on
// the same lattice in metres. Only its bounded texture coordinate wraps.
const domain = 16384
const patch = 1024
const cell = 16
const columns = 16,
  rows = 14
const capacity = columns * rows
const relief = `
uniform sampler2D massif;
uniform vec2 centre;
uniform float northing, reliefScale, desert;
vec2 survey(vec2 p){
  return centre+(p-vec2(0.,northing))/${domain}.;
}
float metres(vec3 data){ return dot(data.rg,vec2(16320.,63.75)); }
float level(vec2 st){return metres(textureLod(massif,st,0.).rgb);}
`
const vertexShader =
  relief +
  `
varying vec3 world;
varying vec2 st;
varying float mantle;
uniform vec4 offsets[${capacity / 2}];
void main(){
  world=(modelMatrix*vec4(position,1.)).xyz;
  vec4 pair=offsets[gl_InstanceID/2];
  world.xz+=(gl_InstanceID%2==0)?pair.xy:pair.zw;
  st=survey(world.xz);
  float h=level(st);
  // A wide trough for the streamed, rideable landscape. Across the far
  // end of the valley, bring the back range up through the aerial haze.
  float along=abs(world.z-cameraPosition.z);
  float across=abs(world.x);
  float sides=smoothstep(1450.,2710.,across);
  float end=smoothstep(2120.,3990.,along);
  mantle=mix(sides,1.,end);
  float height=max(80.,h-1100.)*.365+max(h-3200.,0.)*.14;
  if(desert>.0)height=mix(height,170.+smoothstep(2200.,2830.,h)*315.+.05*h,desert);
  float spur=level(st*2.+vec2(.3,.14));
  float apron=smoothstep(1520.,2140.,across);
  float hills=(spur-2070.)*.23+69.;
  world.y=mix(-122.,height*reliefScale,mantle)+apron*(1.-mantle)*hills;
  // The lake is several kilometres across. Forested headlands between the
  // main ridge and the rider give the shoreline a changing silhouette.
  float east=smoothstep(710.,1120.,world.x)*(1.-smoothstep(1300.,2200.,world.x));
  float shelf=level(st*3.+vec2(.24,.47));
  float woods=(clamp((shelf-1200.)*.086,-37.,220.)+34.+(spur-2500.)*.064);
  world.y+=east*max(0.,woods)*sqrt(reliefScale)*(1.-mantle)*(1.-desert);
  // Slightly back the range away from the water's depth plane at its foot.
  if(world.y<0.)world.y*=1.22;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`
const fragmentShader =
  relief +
  `
uniform sampler2D rock,crag,rockNormal;
uniform vec3 sun,fog;
uniform float daylight,highSun,storm,ice,frost,veil,waterY,economy;
varying vec3 world;
varying vec2 st;
varying float mantle;
void main(){
  if(world.y<waterY-0.1) discard;
  vec3 ray=world-cameraPosition;
  float range=length(ray);
  vec3 dir=ray/range;
  vec3 sampleDEM=textureLod(massif,st,0.).rgb;
  float height=metres(sampleDEM);
  float sky=sampleDEM.b;
  vec2 e=vec2(1./1536.,0.);
  vec2 grade=vec2(level(st-e)-level(st+e),level(st-e.yx)-level(st+e.yx));
  vec3 geo=normalize(cross(dFdx(world),dFdy(world)));
  if(geo.y<0.) geo=-geo;
  vec3 N=normalize(vec3(grade.x,52./max(.18,reliefScale),grade.y));
  N=normalize(mix(geo,N,(1.-desert*.9)*(.27+.64*mantle)));
  // Two scales of geological texture with a vertical projection on steep
  // faces. Both periods divide the floating-origin wrap exactly.
  vec3 loc=world-vec3(0.,northing,0.);
  vec2 wall=vec2(loc.x+.8125*loc.z,loc.y+.21*loc.x-.0625*loc.z);
  vec3 stratum=texture2D(rock,wall/512.).rgb;
  vec2 detail=wall/256.+stratum.rg*.095;
  vec3 cut=texture2D(crag,detail).rgb;
  vec2 chips=texture2D(rockNormal,detail).xy*2.-1.;
  chips+=.77*(texture2D(rockNormal,detail*2.75+cut.gb*.62).xy*2.-1.);
  float grain=texture2D(rock,loc.xz/64.+vec2(loc.y/64.)).g;
  float strata=clamp(.22+stratum.r*1.72+cut.g*2.86+grain*.98,.22,1.79);
  N=normalize(N+vec3(chips.x, chips.y, -.5*chips.x)*.695);
  // Test the slope toward the moving sun at progressively longer distances.
  float shadow=0.;
  float stride=26.;
  for(int i=0;i<7;i++){
    if(economy>.5 && i>=3)break;
    float obstruction=level(st+sun.xz*stride/${domain}.)-height;
    shadow=max(shadow,smoothstep(-.055,.16,obstruction*.39*reliefScale/stride-sun.y-.024));
    stride*=economy>.5?3.35:1.93;
  }
  float exposure=clamp(dot(N,sun)+.06,0.,1.)*(1.-shadow*.92*mantle);
  float shelf=smoothstep(.52,.94,N.y);
  float drift=(stratum.g-.146)*595.+(grain-.16)*321.+chips.y*102.;
  float line=world.y+drift*.85+shelf*170.-exposure*114.;
  float snow=ice*smoothstep(570.,760.,line/max(.48,reliefScale)) * smoothstep(.41,.765,N.y+drift*.00067);
  snow=max(snow,frost*smoothstep(.38,.84,N.y+drift*.0013));
  vec3 stone=mix(vec3(.246,.231,.225),vec3(.46,.177,.071),desert)*strata;
  vec3 alpine=mix(vec3(.012,.049,.031),vec3(.119,.159,.065),smoothstep(.83,1.12,N.y+drift*.0018));
  float trees=(1.-desert)*(1.-smoothstep(242.,506.,line*.73+world.y*.27))*smoothstep(.17,.61,N.y+drift*.00066);
  float foothill=1.-smoothstep(.03,.26,mantle);
  trees=max(trees,foothill*(1.-desert)*smoothstep(.29,.68,N.y));
  vec3 bed=mix(stone,alpine*(.43+grain*2.6),trees);
  float leaf=texture2D(rock,loc.xz/32.+loc.y/16.).r;
  vec3 wood=mix(vec3(.01,.027,.022),vec3(.047,.09,.04),smoothstep(.09,.31,leaf));
  bed=mix(bed,wood,trees*foothill*.89);
  vec3 matter=mix(bed,vec3(.85,.91,.985)*(.84+.12*strata),snow);
  vec3 key=mix(vec3(2.06,1.13,.56),vec3(1.64,1.49,1.31),highSun);
  vec3 diffuse=mix(vec3(.166,.248,.406),vec3(.41,.492,.592),highSun);
  vec3 ambient=diffuse*(.29+.71*sky)*(.54+.46*N.y);
  vec3 c=matter*(ambient+key*exposure*(1.-storm*.89))*(.026+daylight);
  float haze=1.-exp(-range*(.000113+.00014*storm+veil*.008)*exp(-max(0.,world.y)*.00112));
  float low=exp(-abs(world.y+34.)*.0065);
  vec3 air=mix(vec3(.146,.245,.393)*(.03+daylight),fog,clamp(.28+storm*.63+veil,0.,1.));
  c=mix(c,air,clamp(haze+.125*low*(1.-foothill),0.,1.));
  float facing=max(dot(dir,sun),0.);
  c+=daylight*(1.-storm)*vec3(1.,.518,.21)*(.45*pow(facing,12.)+.38*pow(facing,88.))*(.36+.56*low);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
export class Range extends T.Group {
  centre = { value: new T.Vector2() }
  northing = { value: 0 }
  scaleY = { value: 1 }
  desert = { value: 0 }
  fine: T.PlaneGeometry
  coarse: T.PlaneGeometry
  tiles: { position: T.Vector3; visible: boolean; geometry: T.PlaneGeometry }[] = []
  readonly batch: T.InstancedMesh<T.PlaneGeometry, T.ShaderMaterial>
  private offsets = new Float32Array(capacity * 2)
  private frustum = new T.Frustum()
  private projection = new T.Matrix4()
  private bounds = new T.Box3()
  constructor(uniforms: Record<string, T.IUniform>, c: Settings) {
    super()
    const make = (spacing: number) => {
      const n = patch / spacing
      const g = new T.PlaneGeometry(patch, patch, n, n).rotateX(-Math.PI / 2)
      // Vertex displacement isn't included in Three's automatic bounds.
      g.boundingSphere = new T.Sphere(new T.Vector3(0, 1340, 0), 1760)
      return g
    }
    this.fine = make(cell)
    this.coarse = make(cell * 2)
    const material = new T.ShaderMaterial({
      uniforms: {
        ...uniforms,
        centre: this.centre,
        northing: this.northing,
        reliefScale: this.scaleY,
        desert: this.desert,
        offsets: { value: this.offsets },
      },
      vertexShader,
      fragmentShader,
    })
    for (let j = -rows / 2; j < rows / 2; j++)
      for (let i = -columns / 2; i < columns / 2; i++) {
        this.tiles.push({
          position: new T.Vector3((i + 0.5) * patch, 0, (j + 0.5) * patch),
          visible: false,
          geometry: this.fine,
        })
      }
    const batch = (this.batch = new T.InstancedMesh(this.fine, material, capacity))
    batch.renderOrder = 10
    batch.layers.enable(2)
    batch.layers.enable(4)
    batch.frustumCulled = false
    batch.onBeforeRender = (_renderer, _scene, camera) => this.prepare(camera)
    this.add(batch)
    this.reseed(c.seed)
  }
  // The lake, mirrors and main view have different frusta in the same frame.
  // Three uploads attributes before onBeforeRender. A packed uniform lets each
  // pass use its own offsets without modifying an already uploaded buffer.
  prepare(camera: T.Camera) {
    this.frustum.setFromProjectionMatrix(
      this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    let n = 0
    const half = patch / 2
    // The survey peaks at 4,870 m. Bound both the scaled main relief and
    // the unscaled foothills plus the wooded shelf, including submerged cells.
    const top = Math.max(1700 * this.scaleY.value, 740 + 410 * Math.sqrt(this.scaleY.value))
    for (const tile of this.tiles) {
      if (!tile.visible) continue
      const { x, z } = tile.position
      const centreZ = z + this.position.z
      this.bounds.min.set(x - half, -750, centreZ - half)
      this.bounds.max.set(x + half, top, centreZ + half)
      if (!this.frustum.intersectsBox(this.bounds)) continue
      this.offsets[n++] = x
      this.offsets[n++] = z
    }
    this.batch.count = n / 2
    this.batch.material.uniformsNeedUpdate = true
  }
  reseed(seed: number) {
    const rng = random(seed)
    if (seed === defaults.seed) this.centre.value.set(0.525, 0.392)
    else this.centre.value.set(0.38 + 0.26 * rng(), 0.35 + 0.31 * rng())
  }
  update(origin: number, cam: T.Camera, low: boolean, scale: number, canyon: number) {
    this.northing.value = origin % (domain * 2)
    this.position.z = origin % patch
    this.scaleY.value = scale
    this.desert.value = canyon
    this.batch.geometry = low ? this.coarse : this.fine
    for (const tile of this.tiles) {
      const x = tile.position.x - cam.position.x,
        z = tile.position.z + this.position.z - cam.position.z
      tile.visible =
        x * x + z * z < 6850 * 6850 &&
        (tile.position.x > 0 || tile.position.x < -1024 || Math.abs(z) > 1490)
      tile.geometry = this.batch.geometry
    }
  }
}
