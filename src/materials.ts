import * as T from 'three'
import type { Assets } from './assets'
import { pavement } from './pavement'
import { crownMotion, lodCoverage } from './foliage'
const frag = (m: T.MeshStandardMaterial, code: string, values: Record<string, T.IUniform>) => {
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, values)
    shader.fragmentShader =
      Object.entries(values)
        .map(
          ([key, v]) =>
            'uniform ' + (v.value instanceof T.Texture ? 'sampler2D ' : 'float ') + key + ';',
        )
        .join('\n') +
      '\n' +
      shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + code)
  }
  m.customProgramCacheKey = () => code
}
function wind(
  m: T.MeshBasicMaterial,
  time: T.IUniform,
  strength: T.IUniform,
  tree: boolean,
  reach?: T.IUniform,
  snow?: T.IUniform,
  pass?: T.IUniform,
) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      clock: time,
      wind: strength,
      firReach: reach ?? { value: 0 },
      frost: snow ?? { value: 0 },
      leafPass: pass ?? { value: 0 },
    })
    s.vertexShader =
      'uniform float clock,wind;\n' +
      (tree
        ? 'attribute vec2 crop;attribute float detailActive,cardRank;uniform float firReach,leafPass;varying float farWeight,treeRange,cardWeight;\n' +
          crownMotion
        : '') +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n' +
          (tree
            ? `vMapUv.x=mix(crop.x,crop.y,uv.x);
        vec3 root=(modelMatrix*instanceMatrix[3]).xyz;
        float treeDistance=length(root.xz-cameraPosition.xz);
        farWeight=leafPass<0.?1.:1.-detailActive*closeTree(root,firReach);
        treeRange=1.-smoothstep(584.,720.,treeDistance);
        cardWeight=cardRank<1.5?1.:1.-smoothstep(92.,182.,treeDistance);
        transformed.xz*=.88+.12*farWeight;
        transformed.xz+=sway(root,position.y,clock,wind);
        if(farWeight<.005)transformed=vec3(0.);`
            : `vColor.rgb*=4.;
              float gust=sin(clock*1.57+position.z*.19634954+position.x*.34);
              float flex=uv.x< -4.5?.84:uv.x< -2.5?.18:1.;
              transformed.x+=uv.y*wind*(gust*.072+.026)*flex;
              transformed.y-=uv.y*1.19*smoothstep(55.,95.,abs((modelMatrix*vec4(position,1.)).z-cameraPosition.z));`),
      )
  }
  if (tree) {
    const setup = m.onBeforeCompile
    m.onBeforeCompile = (s, r) => {
      setup.call(m, s, r)
      s.fragmentShader =
        'uniform float frost; varying float farWeight,treeRange,cardWeight;\n' + lodCoverage +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float crown=smoothstep(.04,.82,vMapUv.y);
      diffuseColor.rgb*=mix(vec3(.78,.84,.97),vec3(2.37,2.16,1.87),crown);
      float warm=smoothstep(1.15,2.,vColor.r/max(.01,vColor.g));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.25,.62,.13)))*normalize(vColor.rgb)*2.1,warm*.52);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*vec3(.37,.48,.62),frost*smoothstep(.02,.24,vMapUv.y)*.68);
      `,
        )
      s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', `
        #include <alphatest_fragment>
        if(min(farWeight,min(treeRange,cardWeight))<.999){
          float lodSample=treeThreshold();
          if(lodSample<1.-farWeight||lodSample>=min(treeRange,cardWeight))discard;
        }
      `)
    }
  }
  if (!tree) {
    const patch = m.onBeforeCompile
    m.onBeforeCompile = (s, r) => {
      patch.call(m, s, r)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        'if(vMapUv.x>-.5){diffuseColor*=texture2D(map,clamp(vMapUv,vec2(.002),vec2(.998)));diffuseColor.rgb*=vec3(1.91,1.76,1.34);}',
      )
    }
  }
  m.customProgramCacheKey = () => (tree ? 'pine' : 'grass')
}
export class Materials {
  time = { value: 0 }
  firReach = { value: 0 }
  wind = { value: 1 }
  waterY = { value: -32 }
  canyon = { value: 0 }
  coast = { value: 0 }
  ridge = { value: 0 }
  ghats = { value: 0 }
  fjord = { value: 0 }
  wet = { value: 0 }
  writeRoadMask = { value: 0 }
  leafPass = { value: 0 }
  width = { value: 4 }
  snow = { value: 0 }
  dirt = { value: 0 }
  road: T.MeshStandardMaterial
  land: T.MeshStandardMaterial
  side: T.MeshStandardMaterial
  blades = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  pine = new T.MeshBasicMaterial({ alphaTest: 0.41, side: T.DoubleSide, alphaToCoverage: true })
  stone = new T.DodecahedronGeometry(1, 2)
  chip = new T.DodecahedronGeometry(1, 0).scale(1, 0.69, 0.73)
  rock: T.MeshStandardMaterial
  sediment: T.MeshStandardMaterial
  granite: T.MeshStandardMaterial
  concrete: T.MeshStandardMaterial
  bark: T.MeshStandardMaterial
  stud = new T.BoxGeometry(0.09, 0.021, 0.13)
  reflector = new T.MeshStandardMaterial({ color: 0xfff7e3, emissive: 0xc29c64 })
  constructor(public assets: Assets) {
    const t = assets.textures
    const surface = pavement(t, this)
    this.road = surface.road
    this.side = surface.side
    this.land = new T.MeshStandardMaterial({
      vertexColors: true,
      map: t.grass,
      roughness: 1,
      side: T.DoubleSide,
    })
    frag(
      this.land,
      `
      vec3 wp=cameraPosition-vViewPosition*mat3(viewMatrix);
      vec3 rockAxis=abs(normalize(cross(dFdx(wp),dFdy(wp))));
      if(cameraPosition.y<waterY && wp.y<waterY) discard;
      vec2 wall=vec2(vMapUv.y*1.25,wp.y*.135+vMapUv.y*.125);
      wall=mix(wall,vec2((vMapUv.y+.625*vMapUv.x)*.5,wp.y*.085),canyon);
      wall=mix(wall,vec2(.25*vMapUv.y+.125*vMapUv.x+wp.y*.025,wp.y*.072-.125*vMapUv.y),coast);
      float faceMask=0.;
      vec3 cliff=texture2D(cliffMap,vMapUv*0.52).rgb;
      float slope=abs((vec4(normalize(vNormal),0.)*viewMatrix).y);
      // Use face normals on the actual mesh, including the wide triangles
      // at the ends of a bridge.
      // Choose the less distorted vertical plane.
      vec2 jointPlane=rockAxis.x>rockAxis.z ? wp.zy:wp.xy;
      vec2 bedding=mat2(.125,.03125,-.03125,.125)*jointPlane;
      // Warp the bedding in broad bands and dissolve into the coarse
      // projection before individual texture repeats become legible.
      float localDetail=1.-smoothstep(32.,159.,length(vViewPosition));
      if(coast>.001 || ridge>.001) {
        vec2 warp=vec2(.03125*wp.z+.047*wp.x,.021*wp.y-.015625*wp.z);
        bedding+=.18*sin(warp*6.2831853)+.11*cos(warp.yx*12.5663706);
      }
      if(fjord>.5||canyon>.001||slope<.9){
        vec3 coarse=texture2D(cliffMap,wall*.38).rgb;
        vec3 crag=texture2D(cutMap,wall+coarse.bg*.064).rgb;
        float strata=smoothstep(.33,.58,fract(wall.y*2.6+coarse.g*2.8+.11*wall.x));
        cliff=crag*vec3(.69,.92,1.24)*(.44+coarse.g*3.2)*(.82+.28*strata);
      }
      float n=texture2D(map,vMapUv*.125).r;
      faceMask=(1.-smoothstep(.53,.885,slope-.17*n));
      faceMask=max(faceMask,max(fjord,canyon)*(1.-smoothstep(.67,.978,slope-.27*n)));
      vec3 patches=texture2D(map,vec2(-vMapUv.y,vMapUv.x)*.5).rgb;
      diffuseColor.rgb*=mix(vec3(.58,.75,.57),vec3(1.19,1.06,.95),smoothstep(.025,.19,n));
      diffuseColor.rgb*=.61+patches*2.92;
      float turf=texture2D(map,vMapUv*.25+patches.gb*.35).g;
      float thicket=smoothstep(.07,.164,turf+patches.g*.18);
      diffuseColor.rgb*=mix(vec3(.66,.762,.69),vec3(1.17,1.013,.79),thicket);
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.25,1.46,1.1),cliff*1.15,1.-smoothstep(.47,.93,slope-n));
      if(canyon>.001){
         // Anchor resistant beds to elevation, with finer breaks driven
         // by the scanned rock. The along-road UV repeats at tile joins.
         vec2 jointUV=vec2(vMapUv.y*.25+vMapUv.x*.19,wp.y*.039);
         vec3 joint=texture2D(cutMap,jointUV).rgb;
         float band=wp.y+wp.x*.016+sin(wp.x*.045)*.61+joint.g*1.36;
         float stripe=.5+.24*sin(band*.27)+.17*sin(band*.68)+.09*sin(band*1.69);
         float ledge=smoothstep(.51,.66,stripe);
         vec3 iron=mix(vec3(1.68,.53,.31),vec3(2.05,1.12,.66),ledge);
         float fracture=smoothstep(.049,.245,joint.g);
         float layer=1.-.31*smoothstep(.72,.91,stripe);
         float seam=1.-.21*smoothstep(.57,1.,sin(band*2.27+joint.r*4.));
         vec3 bed=cliff*iron*layer*seam*(.62+.94*fracture);
         cliff=mix(cliff,bed,canyon);
         vec3 sand=texture2D(cliffMap,vec2(vMapUv.x*.38+patches.r*.055,vMapUv.y)).rgb;
         vec3 dust=sand*vec3(1.08,.68,.54)*(.87+.76*turf);
         dust=mix(dust,bed*1.09,smoothstep(1.5,11.,wp.y+7.*patches.r)*.87);
         diffuseColor.rgb=mix(diffuseColor.rgb,dust,.86*canyon);
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,cliff,faceMask);
      if(coast>.001){
        vec3 joint=texture2D(cutMap,wall*.48+patches.bg*.06).rgb;
        float exposed=max(1.-smoothstep(.59,.906,slope-.24*turf),1.-smoothstep(waterY+2.,waterY+9.,wp.y));
        vec2 faults=rockAxis.y>.86?wp.xz*.125:bedding;
        vec3 closeRock=texture2D(wallMap,faults+joint.rb*.09).rgb;
        vec2 broad=vec2(wp.y*.061+.1875*vMapUv.y,.045*wp.y-.21875*vMapUv.y-.25*vMapUv.x);
        vec3 farRock=texture2D(wallMap,broad.yx+joint.rb*.27).rgb;
        vec3 weathered=mix(farRock,closeRock,.68*localDetail);
        vec3 outcrop=mix(weathered,vec3(dot(weathered,vec3(.22,.68,.10))),.78);
        outcrop*=vec3(.85,.83,.8)*(.58+1.81*joint.g+1.44*n);
        exposed=max(exposed,1.-smoothstep(.58,.81,rockAxis.y));
        float cover=smoothstep(.11,.23,turf+.24*patches.r+.31*n);
        vec3 scrub=diffuseColor.rgb*mix(vec3(.40,.55,.48),vec3(.78,.8,.7),thicket);
        outcrop=mix(outcrop,vec3(.043,.066,.026)*(.27+1.88*turf),cover*smoothstep(.58,.86,min(slope,rockAxis.y))*.68);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(scrub,outcrop,exposed),coast);
        faceMask=max(faceMask,exposed*coast);
      }
      if(ridge>.001){
        vec2 seam=vec2(vMapUv.y*.25+wp.y*.025,wp.y*.077+vMapUv.y*.0625+.011*wp.x);
        vec2 facets=vec2(vMapUv.y*.0625+.011*wp.x,wp.y*.019+.018*wp.x);
        vec3 shale=texture2D(wallMap,facets.yx+.09*patches.bg).rgb;
        vec3 splitFace=texture2D(wallMap,bedding+.046*patches.bg).rgb;
        shale=mix(shale,splitFace,localDetail*.72*(1.-smoothstep(.56,.85,rockAxis.y)));
        vec3 split=texture2D(cutMap,seam+shale.rg*.23).rgb;
        vec3 rubble=texture2D(shoulderMap,vMapUv*1.5+patches.bg*.082).rgb;
        float bed=smoothstep(.12,.32,patches.g*.6+n+split.r*.24+.31*shale.b);
        float rockExposure=1.-smoothstep(.51,.948,slope-.22*n-.12*shale.g);
        float mineral=dot(shale,vec3(.29,.55,.16));
        vec3 slate=mix(vec3(.42,.43,.48),vec3(.91,.79,.67),bed)*mineral*(.51+2.44*split.g);
        vec3 till=rubble*mix(vec3(.197,.191,.212),vec3(.52,.436,.37),bed)*(.68+1.24*turf+.83*n);
        vec3 bank=mix(till,slate,rockExposure);
        bank*=.78+min(.62,shale.g*1.23);
        wall=mix(wall,seam,ridge);
        bank*=mix(.59,1.,smoothstep(waterY+1.,waterY+4.,wp.y));
        diffuseColor.rgb=mix(diffuseColor.rgb,bank,ridge);
        faceMask=max(faceMask,ridge*rockExposure);
      }
      float seepage=0.;
      if(ghats>.001){
        float exposure=1.-smoothstep(.61,.92,min(slope,rockAxis.y)-.12*n);
        vec3 mineral=texture2D(wallMap,bedding+patches.rg*.085).rgb;
        float trace=texture2D(shoulderMap,vec2(wp.z*.1875+wp.x*.083,wp.y*.022)).g;
        float streak=smoothstep(.19,.46,trace+.58*patches.g);
        float runoff=smoothstep(.62,.98,vVerge.y);
        float drain=1.-smoothstep(.45,2.,abs(vVerge.x-5.+patches.g));
        seepage=ghats*max(drain,exposure)*clamp(.15*streak+.52*runoff*streak+wetness*.84,0.,1.);
        vec3 face=mineral*vec3(.59,.56,.51)*(.75+.54*mineral.r-.23*streak);
        float moss=smoothstep(.47,.91,slope+patches.r*.94-.22*streak);
        face=mix(face,patches*vec3(.29,.46,.13),moss*.77);
        vec3 soil=diffuseColor.rgb*vec3(.56,.63,.51);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(soil,face,exposure),ghats);
        faceMask=max(faceMask,ghats*exposure);
      }
      // Loose gravel and leaf litter extend beyond the edge of the
      // apron. The fine breakup and the broader drifts follow the ground.
      if(vVerge.x<4. || vVerge.y>.01){
        vec3 grit=texture2D(shoulderMap,vMapUv*4.).rgb;
        float pocket=smoothstep(.036,.19,turf+patches.r*.29);
        float mulch=vVerge.y*(1.-faceMask)*smoothstep(.04,.13,patches.r+.05*grit.r);
        vec3 duff=mix(vec3(.44,.285,.143),vec3(.21,.319,.086),pocket);
        diffuseColor.rgb=mix(diffuseColor.rgb,duff*grit*(.34+patches*3.1),mulch*.78);
        float edge=1.-smoothstep(.72,1.48+.79*pocket,vVerge.x+.9*(grit.g-.26));
        diffuseColor.rgb=mix(diffuseColor.rgb,grit*vec3(.298,.282,.25)*(1.-.49*wetness),edge);
      }
      diffuseColor.rgb*=1.-.37*seepage;
      float silt=(1.-smoothstep(waterY+.28,waterY+2.65,wp.y+n*2.4));
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(cliff*.56,cliff*vec3(.39,.42,.47),ridge),silt);
      float powder=smoothstep(.46,.938,slope+.083*n);
      vec3 snowPack=vec3(.595,.683,.85)*(.579+.89*n+patches.r*.31);
      diffuseColor.rgb=mix(diffuseColor.rgb,snowPack,frost*powder);
    `,
      {
        canyon: this.canyon,
        coast: this.coast,
        ridge: this.ridge,
        ghats: this.ghats,
        wallMap: { value: t.gneiss },
        waterY: this.waterY,
        cutMap: { value: t['quarry-Diffuse'] },
        cutNormal: { value: t['quarry-nor_gl'] },
        shoulderMap: { value: t.gravel },
        wetness: this.wet,
        fjord: this.fjord,
        cliffMap: { value: t.rock },
        frost: this.snow,
      },
    )
    const rockFace = this.land.onBeforeCompile
    this.land.onBeforeCompile = (s, r) => {
      rockFace.call(this.land, s, r)
      s.vertexShader =
        'attribute vec2 verge;varying vec2 vVerge;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvVerge=verge;')
      s.fragmentShader = 'varying vec2 vVerge;\n' + s.fragmentShader
      s.fragmentShader = s.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor *= 1.-.69*seepage;',
      )
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      if(faceMask>.05){
        vec3 cut=texture2D(cutNormal,wall).xyz*2.-1.;
        vec3 tangent=normalize((viewMatrix*vec4(0.,0.,1.,0.)).xyz);
        vec3 bitangent=normalize(cross(normal,tangent));
        normal=normalize(normal+faceMask*(.86+.48*canyon)*(tangent*cut.x+bitangent*cut.y));
      }`,
      )
    }
    // Fractured faces, a sloped cap and an off-centre foot break up
    // the rounded silhouette when the same outcrop is instanced.
    const p = this.stone.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      const cut = 0.96 + 0.086 * Math.sin(x * 7 + z * 5 + y * 3) + 0.047 * Math.cos(y * 13 - z * 7)
      p.setXYZ(i, x * cut + 0.14 * y, Math.min(0.72 + 0.18 * x - 0.13 * z, y * cut), z * cut)
    }
    this.stone.computeVertexNormals()
    this.rock = new T.MeshStandardMaterial({ map: t.rock, color: 0xaba7a5 })
    this.concrete = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })
    frag(
      this.concrete,
      `
      // Texture coordinates in unbent metres, stable at floating origins.
      vec3 wp=cameraPosition-vViewPosition*mat3(viewMatrix);
      if (cameraPosition.y<waterY && wp.y<waterY) discard;
      float u=archUV.x, h=archUV.y;
      float drip=texture2D(forms,vec2(u*.39,h*.045)).g;
      float casting=texture2D(forms,archUV*.24).r;
      float grain=texture2D(aggregate,archUV*1.68+vec2(.07*casting,0.)).g;
      float mould=abs(fract(u*.25+.5)-.5);
      float course=abs(fract(h*.54+.5)-.5);
      float seams=1.-smoothstep(.005,.024,min(mould,course));
      float close=1.-smoothstep(35.,115.,length(vViewPosition));
      float stain=smoothstep(.05,.33,drip)*smoothstep(.27,1.65,-h);
      float outlet=abs(mod(u,16.)-8.);
      float streak=(1.-smoothstep(.12,.76,outlet+.32*drip))*smoothstep(.48,1.16,-h);
      float dry=smoothstep(waterY+.12,waterY+3.8,wp.y+drip);
      diffuseColor.rgb*=mix(vec3(.37,.39,.34),vec3(1.),dry);
      diffuseColor.rgb*=(.68+min(.47,casting*1.67))*(.81+.51*grain)*(1.-.33*stain-.32*seams*close-.25*streak);
      diffuseColor.rgb*=mix(vec3(.88,.83,.71),vec3(.87,.85,.82),smoothstep(-.08,.47,h+.11*casting));
    `,
      { forms: { value: t.rock }, aggregate: { value: t.gravel }, waterY: this.waterY },
    )
    const form = this.concrete.onBeforeCompile
    this.concrete.onBeforeCompile = (shader, r) => {
      form.call(this.concrete, shader, r)
      shader.vertexShader =
        'varying vec2 archUV;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n archUV=uv;',
        )
      shader.fragmentShader = 'varying vec2 archUV;\n' + shader.fragmentShader
    }
    this.granite = new T.MeshStandardMaterial({
      map: t.gneiss,
      normalMap: t['gneiss-nor'],
      normalScale: new T.Vector2(0.85, 0.85),
      vertexColors: true,
      roughness: 0.91,
    })
    frag(
      this.granite,
      `
      vec3 wp=cameraPosition-vViewPosition*mat3(viewMatrix);
      vec3 grit=texture2D(gritMap,vec2(wp.x*.17+wp.z*.25,wp.y*.24-wp.z*.0625)).rgb;
      float damp=smoothstep(waterY,waterY+3.7,wp.y+grit.g*3.);
      float grey=dot(diffuseColor.rgb,vec3(.22,.68,.10));
      vec3 tone=mix(diffuseColor.rgb,vec3(grey),.86);
      float fracture=smoothstep(.06,.37,grit.g+.23*diffuseColor.r);
      diffuseColor.rgb=(tone*.73+.27*grit)*mix(.68,1.38,fracture)*mix(.53,1.12,damp);
      if(ghats>.001){
        float up=(vec4(normalize(vNormal),0.)*viewMatrix).y;
        float cover=smoothstep(.21,.88,up+grit.g*1.34);
        diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.5,.49,.44),vec3(.34,.53,.15),cover),ghats);
      }
      `,
      { waterY: this.waterY, gritMap: { value: t.rock }, ghats: this.ghats },
    )
    // Use metre-scale projections for each flat face. Both texture and
    // normal map follow the same bedding across neighboring instances.
    // Every Z coefficient wraps exactly at the 256 m chunk boundary.
    const granite = this.granite.onBeforeCompile
    this.granite.onBeforeCompile = (s, renderer) => {
      granite.call(this.granite, s, renderer)
      s.vertexShader = s.vertexShader.replace(
        '#include <uv_vertex>',
        `
      #include <uv_vertex>
      mat3 basis=mat3(instanceMatrix);
      vec3 axis=abs(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
      vec3 localRock=(instanceMatrix*vec4(position,1.)).xyz;
      vec2 plane=axis.y>max(axis.x,axis.z)?localRock.xz:axis.x>axis.z?localRock.zy:localRock.xy;
      vMapUv=mat2(.125,.03125,-.03125,.125)*plane;
      vNormalMapUv=vMapUv;
      `,
      )
    }
    this.sediment = new T.MeshStandardMaterial({
      map: t['quarry-Diffuse'],
      normalMap: t['quarry-nor_gl'],
      vertexColors: true,
      roughness: 0.94,
    })
    frag(
      this.sediment,
      `
      vec3 wp=cameraPosition-vViewPosition*mat3(viewMatrix);
      vec3 block=texture2D(cutMap,vMapUv*.31).rgb;
      float band=wp.y+wp.x*.016+sin(wp.x*.045)*.61+block.g*1.36;
      float stripe=.5+.24*sin(band*.27)+.17*sin(band*.68)+.09*sin(band*1.69);
      diffuseColor.rgb*=mix(vec3(.92,.79,.76),vec3(1.16,1.17,1.1),smoothstep(.51,.66,stripe))*(.8+block.r);
    `,
      { cutMap: { value: t.rock } },
    )
    frag(
      this.rock,
      `
      vec3 wp=cameraPosition-vViewPosition*mat3(viewMatrix);
      float top=(vec4(normalize(vNormal),0.)*viewMatrix).y;
      vec3 lichen=texture2D(mossMap,wp.xz*.5+wp.y*.24).rgb;
      float m=smoothstep(.31,.91,top+lichen.g*1.83-.21)*smoothstep(.04,.2,lichen.r);
      float dry=max(ridge,smoothstep(1.24,1.61,vColor.r/max(.01,vColor.g)));
      diffuseColor.rgb=mix(diffuseColor.rgb,lichen*vec3(.71,.89,.36),m*(1.-dry)*.77);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.72,.85),frost*smoothstep(.29,.84,top));
      `,
      { mossMap: { value: t.grass }, frost: this.snow, ridge: this.ridge },
    )
    this.bark = new T.MeshStandardMaterial({
      map: t.bark,
      normalMap: t['bark-nor'],
      normalScale: new T.Vector2(0.79, 0.79),
      side: T.DoubleSide,
      vertexColors: true,
      roughness: 0.95,
    })
    frag(
      this.bark,
      `
      vec3 wp=cameraPosition-vViewPosition*mat3(viewMatrix);
      vec2 patchUv=vec2(wp.x*.63+wp.z*.5,wp.y*.63+wp.z*.25);
      vec3 grain=texture2D(mossMap,patchUv).rgb;
      float moss=smoothstep(.093,.21,grain.g)*smoothstep(.83,1.17,vColor.g/max(vColor.r,.01));
      diffuseColor.rgb*=mix(vec3(.58)+grain*2.3,vec3(.68,.98,.38),moss);
      `,
      { mossMap: { value: t.grass } },
    )
    this.pine.map = t.spruce
    this.blades.map = t.grass_medium_01
    this.blades.alphaTest = 0.34
    this.blades.alphaToCoverage = true
    wind(this.blades, this.time, this.wind, false)
    wind(this.pine, this.time, this.wind, true, this.firReach, this.snow, this.leafPass)
  }
}
