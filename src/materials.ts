import * as T from 'three'
import type { Assets } from './assets'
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
function wind(m: T.MeshBasicMaterial, time: T.IUniform, strength: T.IUniform, tree: boolean) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { clock: time, wind: strength })
    s.vertexShader =
      'uniform float clock,wind;\n' +
      (tree ? 'attribute vec2 crop;\n' : '') +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n' +
          (tree
            ? 'vMapUv.x=mix(crop.x,crop.y,uv.x);transformed.x+=sin(clock+instanceMatrix[3].x)*.008*uv.y*wind;'
            : 'transformed.x+=uv.y*wind*(sin(clock*1.9+position.z*.52+position.x*.4)*.089+.04);transformed.y-=uv.y*.74*smoothstep(59.,98.,abs((modelMatrix*vec4(position,1.)).z-cameraPosition.z));'),
      )
  }
  if (tree) {
    const setup = m.onBeforeCompile
    m.onBeforeCompile = (s, r) => {
      setup.call(m, s, r)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float crown=smoothstep(.04,.82,vMapUv.y);
      diffuseColor.rgb*=mix(vec3(.66,.79,.97),vec3(2.14,1.92,1.68),crown);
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
        'if(vMapUv.x>-.5){diffuseColor*=texture2D(map,clamp(vMapUv,vec2(.002),vec2(.998)));}',
      )
    }
  }
  m.customProgramCacheKey = () => (tree ? 'pine' : 'grass')
}
export class Materials {
  time = { value: 0 }
  wind = { value: 1 }
  canyon = { value: 0 }
  fjord = { value: 0 }
  wet = { value: 0 }
  writeRoadMask = { value: 0 }
  width = { value: 4 }
  snow = { value: 0 }
  dirt = { value: 0 }
  road: T.MeshStandardMaterial
  land: T.MeshStandardMaterial
  side: T.MeshStandardMaterial
  blades = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  pine = new T.MeshBasicMaterial({ alphaTest: 0.41, side: T.DoubleSide, alphaToCoverage: true })
  stone = new T.DodecahedronGeometry(1, 1)
  rock: T.MeshStandardMaterial
  stud = new T.BoxGeometry(0.09, 0.021, 0.13)
  reflector = new T.MeshStandardMaterial({ color: 0xfff7e3, emissive: 0xc29c64 })
  constructor(public assets: Assets) {
    const t = assets.textures
    this.road = new T.MeshStandardMaterial({
      map: t.asphalt,
      normalMap: t.normal,
      roughnessMap: t.rough,
      normalScale: new T.Vector2(0.52, 0.52),
      roughness: 0.94,
    })
    frag(
      this.road,
      `
      float x=abs(vMapUv.x*4.0);
      float aa=min(fwidth(x),.19);
      float border=1.-smoothstep(.055-aa,.066+aa,abs(x-halfWidth+.21));
      float dash=1.-smoothstep(.052-aa,.064+aa,x);
      float line=max(border*mix(1.,step(.38,fract(vMapUv.y)),fjord),dash*step(.55,fract(vMapUv.y*.5))*(1.-fjord));
      vec2 surfaceUV=vMapUv;
      vec2 macroUV=vec2(surfaceUV.x*.34,surfaceUV.y*.5);
      float mineral=texture2D(dustMap,macroUV).r;
      float grain=texture2D(dustMap,vec2(-surfaceUV.y,surfaceUV.x)*2.).r;
      float wear=1.-.23*exp(-pow(abs(x-halfWidth*.5)/1.23,2.));
      float groove=abs(abs(x-halfWidth*.5)-.72);
      float tracks=1.-smoothstep(.09,.44,groove+.17*grain);
      float shoulder=smoothstep(halfWidth-.35,halfWidth+.08,x+.25*mineral);
      float puddle=wetness*smoothstep(.102,.269,(mineral*.57+grain*.22)+.072*tracks+.08*(1.-wear));
      vec3 second=texture2D(map,vec2(surfaceUV.y,-surfaceUV.x)*.5+.18).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,second,.27+.27*smoothstep(.08,.31,mineral));
      vec3 gravel=texture2D(dustMap,vMapUv).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb*.68,gravel,max(loose,shoulder*.67));
      vec3 roadPoint=cameraPosition-vViewPosition*mat3(viewMatrix);
      float bend=.16*sin(roadPoint.x*.094+vMapUv.y*.19635)+.19*sin(roadPoint.x*.046);
      float rut=abs(abs(vMapUv.x*4.-halfWidth*.5+bend)-.677+.057*grain);
      float rubber=(1.-smoothstep(.016,.112,rut))*smoothstep(.15,.47,mineral+grain*.54)*smoothstep(.12,.74,sin(roadPoint.x*.082)*.5+.5);
      diffuseColor.rgb*=mix(vec3(.88,.895,.89),vec3(.72,.51,.34),loose)*(1.-rubber*.33);
      diffuseColor.rgb*=wear*(1.-.48*wetness)*(1.-.12*tracks)*(.88+grain*.52);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.77,.74,.63)*(.58+diffuseColor.r*3.),line*clamp(.96-.55*grain-.24*tracks,.45,.94)*(1.-loose));
      diffuseColor.rgb+=frost*.21*(1.-smoothstep(.4,1.,wear)*.6);
    `,
      {
        fjord: this.fjord,
        halfWidth: this.width,
        wetMask: this.writeRoadMask,
        wetness: this.wet,
        loose: this.dirt,
        dustMap: { value: t.gravel },
        frost: this.snow,
      },
    )
    const asphalt = this.road.onBeforeCompile
    this.road.onBeforeCompile = (shader, r) => {
      asphalt.call(this.road, shader, r)
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor=mix(clamp(roughnessFactor+.225*wetness-.07*tracks,.23,.97),.105,puddle);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        vec3 level=normal;
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,level,puddle*.86));
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        #include <opaque_fragment>
        gl_FragColor.a=1.-wetMask*(1.-loose)*wetness*(.16+.63*puddle);
      `,
        )
    }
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
      vec2 wall=vec2(vMapUv.y*1.25,wp.y*.135+vMapUv.y*.125);
      if(canyon>.5)wall=vec2((vMapUv.y+.61*vMapUv.x)*.42,wp.y*.06);
      float faceMask=0.;
      vec3 cliff=texture2D(cliffMap,vMapUv*0.52).rgb;
      if(fjord>.5||canyon>.5){
        vec3 coarse=texture2D(cliffMap,wall*.38).rgb;
        vec3 crag=texture2D(cutMap,wall+coarse.bg*.064).rgb;
        float strata=smoothstep(.33,.58,fract(wall.y*2.6+coarse.g*2.8+.11*wall.x));
        cliff=crag*vec3(.69,.92,1.24)*(.44+coarse.g*3.2)*(.82+.28*strata);
      }
      float slope=abs((vec4(normalize(vNormal),0.)*viewMatrix).y);
      float n=texture2D(map,vMapUv*.125).r;
      faceMask=max(fjord,canyon)*(1.-smoothstep(.67,.978,slope-.27*n));
      vec3 patches=texture2D(map,vec2(-vMapUv.y,vMapUv.x)*.5).rgb;
      diffuseColor.rgb*=mix(vec3(.58,.75,.57),vec3(1.19,1.06,.95),smoothstep(.025,.19,n));
      diffuseColor.rgb*=.76+patches*2.7;
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.25,1.46,1.1),cliff*1.15,1.-smoothstep(.47,.93,slope-n));
      if(canyon>.5){
         float band=wp.y*.83+wp.x*.017+sin(wp.x*.12)*.145;
         float sediment=.94+.088*sin(band*1.65)+.064*sin(band*3.7)+.054*sin(band*8.);
         cliff=cliff*vec3(2.47,.94,.51)*sediment;
         vec3 sand=texture2D(cliffMap,vec2(vMapUv.x*.38+patches.r*.055,vMapUv.y)).rgb;
         diffuseColor.rgb=mix(diffuseColor.rgb,sand*vec3(1.38,.83,.68),.74);
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,cliff,faceMask);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.74,.82),frost*smoothstep(.42,.94,slope)*.9);
    `,
      {
        canyon: this.canyon,
        cutMap: { value: t['quarry-Diffuse'] },
        cutNormal: { value: t['quarry-nor_gl'] },
        fjord: this.fjord,
        cliffMap: { value: t.rock },
        frost: this.snow,
      },
    )
    const rockFace = this.land.onBeforeCompile
    this.land.onBeforeCompile = (s, r) => {
      rockFace.call(this.land, s, r)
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
    this.side = new T.MeshStandardMaterial({ map: t.gravel, color: 0xb0a58b })
    this.rock = new T.MeshStandardMaterial({ map: t.rock })
    this.pine.map = t.spruce
    this.blades.map = t.grass_medium_01
    this.blades.alphaTest = 0.44
    this.blades.alphaToCoverage = false
    wind(this.blades, this.time, this.wind, false)
    wind(this.pine, this.time, this.wind, true)
  }
}
