import * as T from 'three'
import { defaults, random, type Settings } from './config'
import { aerialLight, cloudField } from './air'
import { coastPhase } from './coast'
import { spitiPhase } from './spiti'
import { agumbePhase } from './agumbe'

// The camera can cross thousands of floating origins. Each grid patch stays on
// the same lattice in metres. Only its bounded texture coordinate wraps.
const domain = 16384
const patch = 1024
const cell = 16
const columns = 16,
  rows = 14
const capacity = columns * rows
const relief = `
uniform sampler2D massif,colorado,bigSur;
uniform sampler2D spiti;
uniform sampler2D agumbe;
uniform float ghats, ghatStart;
uniform float ridge, ridgeStart;
uniform float coast, coastStart;
uniform vec2 centre;
uniform float northing, reliefScale, desert;
vec2 survey(vec2 p){
  return centre+(p-vec2(0.,northing))/${domain}.;
}
float metres(vec3 data){ return dot(data.rg,vec2(16320.,63.75)); }
vec3 coastalData(vec2 st){
  vec2 p=(centre-st)*${domain}.;
  return textureLod(bigSur,vec2(((p.x-240.)/16.+.5)/192.,(coastStart+p.y/16.+.5)/512.),0.).rgb;
}
vec3 surveyData(vec2 st){
  // Orient the Colorado River roughly along the direction of travel.
  if(desert>=1.)return textureLod(colorado,st.yx,0.).rgb;
  vec3 alps=textureLod(massif,st,0.).rgb;
  if(desert<=0.)return alps;
  return mix(alps,textureLod(colorado,st.yx,0.).rgb,desert);
}
vec3 spitiData(vec2 st){
  vec2 p=(st-centre)*${domain}.;
  return textureLod(spiti,vec2(256.5+(p.x-155.)/16.,ridgeStart+.5-p.y/16.)/512.,0.).rgb;
}
vec3 ghatData(vec2 st){
  vec2 p=(st-centre)*${domain}.;
  return textureLod(agumbe,vec2(256.5+p.x/16.,ghatStart+.5-p.y/16.)/512.,0.).rgb;
}
vec3 terrainData(vec2 st){
  if(ghats>=1.)return ghatData(st);
  if(ghats>0.)return mix(ridge>0.?spitiData(st):coast>0.?coastalData(st):surveyData(st),ghatData(st),ghats);
  if(ridge>=1.)return spitiData(st);
  if(ridge>0.)return mix(coast>0.?coastalData(st):surveyData(st),spitiData(st),ridge);
  if(coast>=1.)return coastalData(st);
  if(coast<=0.)return surveyData(st);
  return mix(surveyData(st),coastalData(st),coast);
}
float level(vec2 st){return metres(terrainData(st));}
`
const vertexShader =
  cloudField +
  relief +
  `
varying vec2 airField;
varying vec3 world;
varying vec2 st;
varying float mantle;
uniform vec4 offsets[${capacity / 2}];
uniform float riderZ;
void main(){
  world=(modelMatrix*vec4(position,1.)).xyz;
  vec4 pair=offsets[gl_InstanceID/2];
  world.xz+=(gl_InstanceID%2==0)?pair.xy:pair.zw;
  st=survey(world.xz);
  // In Spiti skip the three unrelated mountain samples per vertex.
  mantle=0.;
  // A pure Pacific tile is entirely defined by the coastal survey.
  // During a Journey transition retain the underlying range for blending.
  if(ridge<1. && coast<1. && ghats<1.){
    float h=metres(surveyData(st));
    // A wide trough for the streamed, rideable landscape. Across the far
    // end of the valley, bring the back range up through the aerial haze.
    float along=abs(world.z-cameraPosition.z);
    float across=abs(world.x);
    float sides=smoothstep(1450.,2710.,across);
    float end=smoothstep(2120.,3990.,along);
    mantle=mix(sides,1.,end);
    float height=max(80.,h-1100.)*.365+max(h-3200.,0.)*.14;
    if(desert>.0){
      // The desert flanks are fixed to the survey grid. Keep the road
      // corridor open over the full visible distance.
      mantle=mix(mantle,smoothstep(325.,1580.,across),desert);
      height=mix(height,max(0.,h-536.)*.397,desert);
    }
    float spur=metres(surveyData(st*2.+vec2(.3,.14)));
    float apron=smoothstep(1520.,2140.,across);
    float hills=(spur-2070.)*.23+69.;
    world.y=mix(-122.,height*reliefScale,mantle)+apron*(1.-mantle)*hills;
    // The lake is several kilometres across. Forested headlands between the
    // main ridge and the rider give the shoreline a changing silhouette.
    float east=smoothstep(710.,1120.,world.x)*(1.-smoothstep(1300.,2200.,world.x));
    float shelf=metres(surveyData(st*3.+vec2(.24,.47)));
    float woods=(clamp((shelf-1200.)*.086,-37.,220.)+34.+(spur-2500.)*.064);
    world.y+=east*max(0.,woods)*sqrt(reliefScale)*(1.-mantle)*(1.-desert);
  }
  if(coast>0.){
    // Keep the Pacific open on the right. Inland ridges follow the
    // same survey rows as the near mesh, including in reflected views.
    float slope=smoothstep(185.,416.,-world.x);
    float headland=metres(coastalData(st))*min(.55,reliefScale);
    world.y=mix(world.y,mix(-115.,headland,slope),coast);
    mantle=mix(mantle,slope,coast);
  }
  if(ridge>0.){
    // Keep opposing slopes clear of the road. Beyond the streamed valley
    // continue through a transverse spur from the same survey. Use the
    // rider station for the distance fade in every view, including mirrors.
    float flank=smoothstep(348.,745.,abs(world.x-155.));
    float peak=metres(spitiData(st))*.273*reliefScale;
    float reach=abs(world.z-riderZ);
    float floorWeight=smoothstep(555.,1030.,reach);
    float back=smoothstep(1150.,3230.,reach)*(1.-flank);
    vec2 crossUV=vec2(1.-st.y,st.x);
    float spurHeight=metres(textureLod(spiti,crossUV,0.).rgb);
    float base=mix(-93.,-23.+min(peak*.29,60.),floorWeight);
    float bank=mix(base,peak-23.,flank);
    bank+=back*(89.+spurHeight*.29)*reliefScale;
    world.y=mix(world.y,bank,ridge);
    mantle=mix(mantle,flank,ridge);
  }
  if(ghats>0.){
    float elevation=metres(ghatData(st));
    float side=smoothstep(320.,635.,abs(world.x));
    float end=smoothstep(700.,1420.,abs(world.z-riderZ));
    float w=max(side,end);
    // Roll from the valley floor into the plateau over several ridges.
    // A single short fade makes high transects look like a perimeter wall.
    float reach=max(abs(world.x),abs(world.z-riderZ)*.52);
    float profile=metres(ghatData(vec2(centre.x,st.y)));
    float relief=(elevation-profile*.56-63.)*.58*reliefScale;
    float ridgeHeight=max(-19.,relief)*smoothstep(365.,1630.,reach);
    float crown=fieldAt((world.xz-vec2(0.,northing))*.03125);
    world.y=mix(world.y,mix(-89.,ridgeHeight+crown*12.,w),ghats);
    mantle=mix(mantle,w,ghats);
  }
  // Slightly back the range away from the water's depth plane at its foot.
  if(world.y<0.)world.y*=1.22;
  airField=weatherAt(world);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`
const fragmentShader =
  aerialLight +
  relief +
  `
varying vec2 airField;
uniform sampler2D rock,crag,rockNormal;
uniform vec3 sun,fog;
uniform float daylight,highSun,storm,ice,frost,veil,waterY,economy;
varying vec3 world;
varying vec2 st;
varying float mantle;
void main(){
  if(world.y<waterY-0.1) discard;
  vec3 sampleDEM=terrainData(st);
  float height=metres(sampleDEM);
  float sky=sampleDEM.b;
  vec2 e=vec2(1./mix(mix(1536.,512.,desert),1024.,coast+ridge+ghats),0.);
  vec2 grade=vec2(level(st-e)-level(st+e),level(st-e.yx)-level(st+e.yx));
  vec3 geo=normalize(cross(dFdx(world),dFdy(world)));
  if(geo.y<0.) geo=-geo;
  vec3 N=normalize(vec3(grade.x,mix(mix(mix(52.,156.,desert),32.,coast),79.,ridge)/max(.18,reliefScale),grade.y));
  N=normalize(mix(geo,N,(1.-desert*.32)*(.27+.64*mantle)));
  N=normalize(mix(N,geo,ridge*(1.-mantle)));
  // Two scales of geological texture with a vertical projection on steep
  // faces. Both periods divide the floating-origin wrap exactly.
  vec3 loc=world-vec3(0.,0.,northing);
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
  if(ridge>.0){
    float layer=smoothstep(.08,.46,stratum.g*.61+cut.b*.42+grain*.37);
    vec3 shale=mix(vec3(.138,.127,.132),vec3(.372,.288,.206),layer);
    bed=mix(bed,shale*(.43+.57*strata),ridge);
    float frostLine=world.y/max(.35,reliefScale)+drift*.51-exposure*65.;
    float powder=smoothstep(294.,462.,frostLine)*smoothstep(.46,.81,N.y+grain*.44);
    snow=mix(snow,max(frost*smoothstep(.38,.84,N.y),powder),ridge);
  }
  if(ghats>0.){
    float cover=smoothstep(.24,.68,N.y+grain*.56);
    vec3 crown=mix(vec3(.009,.022,.013),vec3(.063,.097,.035),smoothstep(.1,.45,leaf+grain*.31));
    bed=mix(bed,mix(stone*.34,crown,cover),ghats);
  }
  vec3 matter=mix(bed,vec3(.85,.91,.985)*(.84+.12*strata),snow);
  vec3 key=mix(vec3(2.06,1.13,.56),vec3(1.64,1.49,1.31),highSun);
  vec3 diffuse=mix(vec3(.166,.248,.406),vec3(.41,.492,.592),highSun);
  vec3 ambient=diffuse*(.29+.71*sky)*(.54+.46*N.y);
  vec3 c=matter*(ambient+key*exposure*(1.-storm*.89))*(.026+daylight);
  c=atmosphereAt(c,world,airField,1.);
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
  coastStart = { value: 0 }
  ridgeStart = { value: 0 }
  ghatStart = { value: 0 }
  riderZ = { value: 0 }
  fine: T.PlaneGeometry
  coarse: T.PlaneGeometry
  tiles: { position: T.Vector3; visible: boolean; geometry: T.PlaneGeometry }[] = []
  readonly batch: T.InstancedMesh<T.PlaneGeometry, T.ShaderMaterial>
  private offsets = new Float32Array(capacity * 2)
  private distances = new Float64Array(capacity)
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
        coastStart: this.coastStart,
        ridgeStart: this.ridgeStart,
        ghatStart: this.ghatStart,
        riderZ: this.riderZ,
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
    // Spiti's 2,323 m range blends the flank and cross spur with
    // complementary weights. Keep the larger bounds throughout a blend.
    const spiti = this.batch.material.uniforms.ridge?.value === 1
    const top = spiti
      ? 40 + 770 * this.scaleY.value
      : Math.max(1700 * this.scaleY.value, 740 + 410 * Math.sqrt(this.scaleY.value))
    for (const tile of this.tiles) {
      if (!tile.visible) continue
      const { x, z } = tile.position
      const centreZ = z + this.position.z
      this.bounds.min.set(x - half, spiti ? -120 : -750, centreZ - half)
      this.bounds.max.set(x + half, top, centreZ + half)
      if (!this.frustum.intersectsBox(this.bounds)) continue
      // Fill depth with the nearer slopes first. Keep one instanced draw
      // and reuse its packed offsets for every camera, including reverse.
      const distance = (x - camera.position.x) ** 2 + (centreZ - camera.position.z) ** 2
      let at = n++
      while (at > 0 && this.distances[at - 1] > distance) {
        this.distances[at] = this.distances[at - 1]
        this.offsets[2 * at] = this.offsets[2 * at - 2]
        this.offsets[2 * at + 1] = this.offsets[2 * at - 1]
        at--
      }
      this.distances[at] = distance
      this.offsets[2 * at] = x
      this.offsets[2 * at + 1] = z
    }
    this.batch.count = n
    this.batch.material.uniformsNeedUpdate = true
  }
  reseed(seed: number) {
    this.coastStart.value = coastPhase(seed)
    this.ridgeStart.value = spitiPhase(seed)
    this.ghatStart.value = agumbePhase(seed)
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
    const coast = this.batch.material.uniforms.coast?.value ?? 0
    const ridge = this.batch.material.uniforms.ridge?.value ?? 0
    const ghats = this.batch.material.uniforms.ghats?.value ?? 0
    for (const tile of this.tiles) {
      const x = tile.position.x - cam.position.x,
        z = tile.position.z + this.position.z - cam.position.z
      tile.visible =
        x * x + z * z < 6850 * 6850 &&
        // Pure coastal relief has no above-water vertices east of x=0.
        // Keep both sides during Journey blends while the other range fades.
        (coast === 1
          ? tile.position.x < 0
          : coast > 0 ||
            ghats > 0 ||
            ridge > 0 ||
            tile.position.x > 0 ||
            tile.position.x < -1024 ||
            Math.abs(z) > 1490)
      tile.geometry = this.batch.geometry
    }
  }
}
