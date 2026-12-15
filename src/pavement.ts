import * as T from 'three'
import type { Assets } from './assets'
import { cells, depressions } from './road-water'
import { galleryOffsets, decks } from './config'

interface Surface {
  width: T.IUniform<number>
  fjord: T.IUniform<number>
  wet: T.IUniform<number>
  snow: T.IUniform<number>
  dirt: T.IUniform<number>
  writeRoadMask: T.IUniform<number>
}

// Both meshes address the same stones on their common edge. All phases
// derived from paint UVs repeat an integer number of times every 8 metres.
const verge = `
uniform float halfWidth, wetness, loose, frost;
vec3 edgeStones(vec3 gravel, float grain) {
  return gravel*mix(vec3(.42,.41,.39),vec3(.57,.47,.36),loose)
     *(.56+1.38*grain)*(1.-.49*wetness);
}
`

const surface = `
  vec2 metres=vMapUv*4.;
  float across=metres.x;
  float x=abs(across);
  float station=vColor.r;
  float path=vColor.g;
  float basin=vColor.b;
  // Both cell sizes divide the full station period. Keep the broad pools
  // independent from the aggregate and the much finer chipped edge.
  vec2 route=vec2(across,station);
  float sinking=texture2D(depressions,route/vec2(153.,192.)).r;
  float erosion=texture2D(depressions,route/vec2(21.,48.)).r;
  float aa=max(fwidth(across),.0002);
  float pixel=max(aa,fwidth(metres.y));
  float nearDetail=1.-smoothstep(.038,.32,pixel);
  float paved=1.-loose;
  float clearRoad=paved*(1.-frost);
  // Match waterAt at the tires. The 12 m portal blend spans the whole road.
  const float shifts[24]=float[24](${galleryOffsets.map(v=>v+'.').join(',')});
  int slot=int(mod(floor((station-816.)/2240.),24.));
  float portal=abs(mod(station-816.,2240.)-1120.-shifts[slot]);
  float water=clamp(wetness*smoothstep(72.,84.,portal)*
    (1.+clearRoad*((sinking-.5)*.46+(basin-.5)*.32)),0.,1.);

  // Use filtered aggregate from two orientations. The broad breakup is
  // anchored to the route, independent of camera motion or local origin.
  vec2 broad=vec2(across*.125,station/24.);
  float bed=texture2D(dustMap,broad).r;
  float mineral=texture2D(dustMap,vec2(station/6.,across*.38)+.18).g;
  vec2 stoneUV=metres*.5;
  vec3 gravel=texture2D(dustMap,stoneUV).rgb;
  float grit=texture2D(dustMap,vec2(-stoneUV.y,stoneUV.x)*3.).r;
  // The scan contains a dark seam at U=.12. Crossfade to an independent
  // sample there instead of tiling that seam into a grid every four metres.
  vec2 crossUV=vec2(vMapUv.y,-vMapUv.x)*1.5+.18;
  vec3 second=texture2D(map,crossUV).rgb;
  float mainSeam=1.-smoothstep(.027,.085,abs(fract(vMapUv.x)-.12));
  float crossSeam=1.-smoothstep(.027,.085,abs(fract(crossUV.x)-.12));
  float alternate=clamp(.22+.36*sinking+.81*mainSeam-.72*crossSeam,0.,1.);
  vec3 asphalt=mix(diffuseColor.rgb,second,alternate);
  float edge=halfWidth-x;
  float chips=(gravel.r-.30)*.24+(grit-.30)*.15;
  float bite=.19*smoothstep(.42,.94,erosion)+.12*smoothstep(.53,.91,sinking);
  float eroded=1.-smoothstep(.018,.072,edge+min(0.,chips)-bite);
  float shoulder=(1.-smoothstep(0.,.63,edge+chips))*(.09+.68*mineral+.19*erosion);
  float vergeMix=max(eroded,shoulder);

  // Two tracks per lane. A bend moves the line inwards. Wear is wider
  // and less distinct on straight stretches than on heavily loaded turns.
  float center=sign(across)*halfWidth*.5+path;
  float rut=abs(abs(across-center)-.75);
  float load=clamp(abs(path)*2.4,0.,1.);
  float polished=1.-smoothstep(.025,.43-.13*load+aa,rut+chips*.52);
  float wear=polished*smoothstep(.13,.60,bed*.42+mineral*.39+load*.1+.32*sinking);
  float run=1.-smoothstep(.1,1.53,abs(across-center));

  // The relief masks are filtered in metres. Warp and attenuate them by
  // station, so successive patches never follow the same line down a lane.
  vec2 repairUV=vec2(.5+(across+1.65*path)/12.,station/48.);
  repairUV+=vec2(.002,.0007)*(gravel.r-.3);
  vec3 distress=texture2D(roadRepairs,repairUV).rgb*clearRoad;
  float scar=distress.r*nearDetail;
  float seal=distress.g*(.32+.68*nearDetail);
  float repairs=texture2D(depressions,route/vec2(240.,1536.)+vec2(.2,.4)).r;
  float infill=distress.b*smoothstep(.13,.5,sinking+mineral*.38)*smoothstep(.18,.57,repairs);
  asphalt*=vec3(.57,.579,.583)*(.76+.28*bed+.29*(mineral-.21)+.32*sinking);
  asphalt*=1.-.075*run-.18*wear;
  asphalt=mix(asphalt,second*vec3(.285,.30,.305),infill);
  asphalt*=1.-.83*scar;
  asphalt=mix(asphalt,vec3(.015,.016,.017)*(.74+grit),seal);

  // A band of damp binder persists between puddles. Standing water
  // favors the shallow crossfall and worn wheel channels, away from gravel.
  float depression=.34*basin+.11*wear+.043*polished+.19*mineral+.46*sinking+.13*erosion-.12*infill;
  float pool=depression+.42*water;
  float shore=min(.068,fwidth(pool)*.6);
  float puddle=smoothstep(.805-shore,.925+shore,pool)*smoothstep(.05,.74,water)*clearRoad*(1.-vergeMix);
  asphalt*=1.-water*(.39+.16*mineral)-.11*puddle;
  vec3 stones=edgeStones(gravel,grit);
  diffuseColor.rgb=mix(asphalt,stones,max(loose,vergeMix));

  // Millimetre-scale chipped road paint. Filter dash ends as well as
  // stripe edges and converge to the duty cycle in the distance.
  float border=abs(edge-.21);
  float w=min(.27,aa*.57+.0018);
  float jitter=chips*.073*nearDetail;
  float edgeLine=1.-smoothstep(.059-w,.059+w,border+jitter);
  float middle=1.-smoothstep(.057-w,.057+w,x+jitter);
  float dashPhase=vMapUv.y*mix(.5,1.,fjord);
  float dashPx=fwidth(dashPhase);
  float dashWidth=clamp(dashPx*.55,.001,.22);
  float duty=mix(.45,.62,fjord);
  float dash=1.-smoothstep(duty*.5-dashWidth,duty*.5+dashWidth,abs(fract(dashPhase+duty*.5)-.5));
  dash=mix(dash,duty,smoothstep(.25,.86,dashPx));
  float coverage=max(edgeLine*mix(1.,dash,fjord),middle*dash*(1.-fjord));
  float missing=smoothstep(.32,.52,grit+mineral*.32+gravel.r*.11);
  float paint=coverage*paved*(1.-.85*eroded)*(1.-.67*scar)*(1.-.77*frost);
  paint*=clamp(1.-.21*mineral-.68*missing*nearDetail-.16*erosion,.1,1.);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.665,.585)*(.58+asphalt.r*3.85)*(1.-water*.23),paint);

  // Flush expansion joints at the actual ends of every 160 m deck.
  const float spans[24]=float[24](${decks.map(v=>v+'.').join(',')});
  float joint=abs(abs(mod(station,2240.)-spans[int(mod(floor(station/2240.),24.))])-80.);
  float feather=clamp(.55*fwidth(station),.002,.085);
  float steel=(1.-smoothstep(.106-feather,.106+feather,joint))*nearDetail;
  float rubber=1.-smoothstep(.024-feather,.024+feather,joint);
  vec3 flashing=mix(vec3(.18,.178,.169)*(.66+mineral),vec3(.012),rubber);
  diffuseColor.rgb=mix(diffuseColor.rgb,flashing,steel);
  float snowLine=1.-smoothstep(.08,.37,rut+.11*(grit-.23));
  float powder=.76+mineral*.46+grit*.22;
  vec3 packedSnow=mix(vec3(.201,.232,.268),vec3(.374,.426,.54),smoothstep(.1,.47,mineral+grit*.26));
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.59,.67,.785)*powder,packedSnow,snowLine),frost*(.9-.085*grit));
`

export function pavement(t: Assets['textures'], state: Surface) {
  const dips = new T.DataTexture(depressions, cells, cells, T.RedFormat)
  dips.wrapS = dips.wrapT = T.RepeatWrapping
  dips.magFilter = T.LinearFilter
  dips.minFilter = T.LinearMipmapLinearFilter
  dips.generateMipmaps = dips.needsUpdate = true
  const common = { halfWidth: state.width, wetness: state.wet, loose: state.dirt, frost: state.snow }
  const road = new T.MeshStandardMaterial({
    map: t.asphalt,
    normalMap: t.normal,
    roughnessMap: t.rough,
    normalScale: new T.Vector2(0.49, 0.49),
    roughness: 0.94,
    vertexColors: true,
  })
  road.customProgramCacheKey = () => 'pavement'
  road.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, common, {
      fjord: state.fjord,
      wetMask: state.writeRoadMask,
      dustMap: { value: t.gravel },
      roadRepairs: { value: t.pavement },
      depressions: { value: dips },
    })
    // The terrain worker supplies the road profile in the otherwise unused
    // color attribute. Consume it before the standard PBR lighting chunks.
    shader.fragmentShader =
      verge +
      `
      uniform float fjord,wetMask;
      uniform sampler2D dustMap,roadRepairs,depressions;
    ` +
      shader.fragmentShader
        .replace('#include <color_fragment>', surface)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=.025+.17*water;')
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        float binder=roughnessFactor*(.94-.61*water)/.94+.22*water-.135*wear-.19*seal+.045*infill;
        binder=mix(binder,.62-.24*water,paint);
        binder=mix(binder,.94-.19*mix(water,wetness,vergeMix),max(loose,vergeMix));
        roughnessFactor=mix(clamp(binder,.22,.97),.11,puddle);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        vec3 level=normal;
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,level,clamp(.18*(1.-nearDetail)+.85*puddle+.3*paint+.21*wear,.0,.94)));
        // Microrelief changes the glint on raised paint and recessed cracks.
        float relief=paint*.0016+seal*.0022-scar*.003;
        vec3 dx=-dFdx(vViewPosition), dy=-dFdy(vViewPosition);
        vec3 tx=cross(dy,level),ty=cross(level,dx);
        float area=dot(dx,tx);
        vec3 grad=dFdx(relief)*tx+dFdy(relief)*ty;
        normal=normalize(normal-sign(area)*grad*nearDetail/max(.000025,abs(area)));
        // A pixel covering several wet aggregate facets should have a
        // broader highlight. Preserve the smooth centre of standing water.
        float variance=dot(dFdx(normal),dFdx(normal))+dot(dFdy(normal),dFdy(normal));
        float broaden=min(.055,variance*.36+smoothstep(.02,.18,pixel)*.019);
        roughnessFactor=sqrt(roughnessFactor*roughnessFactor+broaden*water*(1.-.82*puddle));
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        #include <opaque_fragment>
        gl_FragColor.a=1.-wetMask*clearRoad*(.11*water+.71*puddle)*(1.-vergeMix);
      `,
        )
  }
  const side = new T.MeshStandardMaterial({ map: t.gravel, roughness: 0.95 })
  side.customProgramCacheKey = () => 'gravel-apron'
  side.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, common)
    shader.fragmentShader =
      verge +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      #include <map_fragment>
      float grit=texture2D(map,vec2(-vMapUv.y,vMapUv.x)*3.).r;
      float shoulder=smoothstep(0.,.76,abs(vMapUv.x*2.)-halfWidth);
      vec3 shingle=edgeStones(diffuseColor.rgb,grit);
      diffuseColor.rgb=shingle*(1.-shoulder*(.4-.38*grit));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.647,.8)*(.71+shingle.r*2.8),frost);
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=.94-.19*wetness;
    `,
        )
  }
  return { road, side }
}
