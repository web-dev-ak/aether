import * as T from 'three'
import type { Assets } from './assets'
import { pavement } from './pavement'
import { crownMotion } from './foliage'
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
        ? 'attribute vec2 crop;uniform float firReach,leafPass;varying float farWeight;\n' + crownMotion
        : '') +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n' +
          (tree
            ? `vMapUv.x=mix(crop.x,crop.y,uv.x);
        vec3 root=(modelMatrix*instanceMatrix[3]).xyz;
        farWeight=leafPass<0.?1.:1.-closeTree(root,firReach);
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
        'uniform float frost; varying float farWeight;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float crown=smoothstep(.04,.82,vMapUv.y);
      diffuseColor.a*=smoothstep(.02,.75,farWeight);
      diffuseColor.rgb*=mix(vec3(.78,.84,.97),vec3(2.37,2.16,1.87),crown);
      float warm=smoothstep(1.15,2.,vColor.r/max(.01,vColor.g));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.25,.62,.13)))*normalize(vColor.rgb)*2.1,warm*.52);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*vec3(.37,.48,.62),frost*smoothstep(.02,.24,vMapUv.y)*.68);
      `,
        )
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
      if(cameraPosition.y<waterY && wp.y<waterY) discard;
      vec2 wall=vec2(vMapUv.y*1.25,wp.y*.135+vMapUv.y*.125);
      wall=mix(wall,vec2((vMapUv.y+.625*vMapUv.x)*.5,wp.y*.085),canyon);
      float faceMask=0.;
      vec3 cliff=texture2D(cliffMap,vMapUv*0.52).rgb;
      float slope=abs((vec4(normalize(vNormal),0.)*viewMatrix).y);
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
         float band=wp.y*.83+wp.x*.017+sin(wp.x*.12)*.145;
         float sediment=.94+.088*sin(band*1.65)+.064*sin(band*3.7)+.054*sin(band*8.);
         cliff*=mix(vec3(1.),vec3(2.47,.94,.51)*sediment,canyon);
         vec3 sand=texture2D(cliffMap,vec2(vMapUv.x*.38+patches.r*.055,vMapUv.y)).rgb;
         diffuseColor.rgb=mix(diffuseColor.rgb,sand*vec3(1.38,.83,.68),.74*canyon);
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,cliff,faceMask);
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
      float silt=(1.-smoothstep(waterY+.28,waterY+2.65,wp.y+n*2.4));
      diffuseColor.rgb=mix(diffuseColor.rgb,cliff*.56,silt);
      float powder=smoothstep(.46,.938,slope+.083*n);
      vec3 snowPack=vec3(.595,.683,.85)*(.579+.89*n+patches.r*.31);
      diffuseColor.rgb=mix(diffuseColor.rgb,snowPack,frost*powder);
    `,
      {
        canyon: this.canyon,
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
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      if(faceMask>.05){
        vec3 cut=texture2D(cutNormal,wall).xyz*2.-1.;
        vec3 tangent=normalize((viewMatrix*vec4(0.,0.,1.,0.)).xyz);
        vec3 bitangent=normalize(cross(normal,tangent));
        normal=normalize(normal+faceMask*.86*(tangent*cut.x+bitangent*cut.y));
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
    frag(
      this.rock,
      `
      vec3 wp=cameraPosition-vViewPosition*mat3(viewMatrix);
      float top=(vec4(normalize(vNormal),0.)*viewMatrix).y;
      vec3 lichen=texture2D(mossMap,wp.xz*.5+wp.y*.24).rgb;
      float m=smoothstep(.31,.91,top+lichen.g*1.83-.21)*smoothstep(.04,.2,lichen.r);
      float dry=smoothstep(1.24,1.61,vColor.r/max(.01,vColor.g));
      diffuseColor.rgb=mix(diffuseColor.rgb,lichen*vec3(.71,.89,.36),m*(1.-dry)*.77);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.72,.85),frost*smoothstep(.29,.84,top));
      `,
      { mossMap: { value: t.grass }, frost: this.snow },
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
