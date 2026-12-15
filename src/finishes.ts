import * as T from 'three'

// HDR alpha carries surface identity. Road moisture is below one, vehicle
// bodywork uses 2, foliage 3..4, spinning wheels 5/6 and guardrails 7.
export function wheelMask(mesh: T.Object3D) {
  const part = mesh.parent?.name
  return part === 'frontShell' ? 5 : part === 'rearShell' ? 6 : 2
}
const marked = new WeakSet<T.Material>()
export function markVehicle(material: T.Material, mask = 2) {
  if (marked.has(material) || material.transparent) return
  marked.add(material)
  const previous = material.onBeforeCompile
  const key = material.customProgramCacheKey() + '-vehicle'
  material.customProgramCacheKey = () => key
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer)
    shader.uniforms.vehicleMask = { value: mask }
    shader.fragmentShader =
      'uniform float vehicleMask;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.a=vehicleMask;',
      )
  }
}

export function markRail(material: T.Material) {
  if (marked.has(material)) return
  marked.add(material)
  const base = material.onBeforeCompile
  const key = material.customProgramCacheKey() + '-guardrail'
  material.customProgramCacheKey = () => key
  material.onBeforeCompile = function (shader, renderer) {
    base.call(this, shader, renderer)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_maps>',
        `
        #include <normal_fragment_maps>
        // Broaden the narrow steel highlight where folds occupy a pixel.
        vec3 change=fwidth(normal);
        roughnessFactor=max(roughnessFactor,.33+min(.24,dot(change,change)*.24));
      `,
      )
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=7.;')
  }
}

// Use the decoded assembly coordinates in metres. The GLB exporter quantizes
// each position accessor independently, so raw local positions are unsuitable
// for features that must match across material seams.
export function finishBike(mesh: T.Mesh, wet: T.Uniform<number>, residue?: T.Uniform<T.Vector2>) {
  const source = mesh.material as T.MeshStandardMaterial
  const type = source.name
  const lens = type === 'shield'
  const coated = type === 'paint' || lens
  const metal = ['metal', 'titanium', 'frame', 'bronze', 'aluminium'].includes(type)
  const wheel = wheelMask(mesh) !== 2
  const tyre = type === 'rubber' && wheel
  const rubber = type === 'rubber' || type === 'saddle' || type === 'carbon'
  if (!coated && !metal && !rubber) return
  const m = (mesh.material = source.clone())
  const bind = mesh.matrixWorld.clone()
  const trail = !!residue && !lens && (!wheel || tyre)
  // Chrome, brushed alloy, coated bodywork and rubber share programs within each family.
  m.customProgramCacheKey = () =>
    (trail ? 'trail-' : '') +
    (lens ? 'lens' : coated ? 'lacquer' : metal ? 'brushed' : tyre ? 'tyre' : 'textured')
  m.onBeforeCompile = (s) => {
    s.uniforms.bindPose = { value: bind }
    s.uniforms.waterLoad = wet
    if (residue) s.uniforms.residue = residue
    s.vertexShader =
      'uniform mat4 bindPose; varying vec3 assembly;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    assembly=(bindPose*vec4(position,1.)).xyz;`,
      )
    s.fragmentShader =
      `varying vec3 assembly;
   uniform float waterLoad;
   uniform vec2 residue;
   vec3 surfaceHash(vec3 p){
     p=fract(p*vec3(.1031,.1030,.0973));
     p+=dot(p,p.yxz+33.33);
     return fract((p.xxy+p.yxx)*p.zyx);
   }
   ` +
      s.fragmentShader
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
     float footprint=length(fwidth(assembly));
     float detailWeight=1.-smoothstep(.001,.004,footprint);
     vec3 stipple=surfaceHash(floor(assembly*690.))-.5;
     ${
       metal
         ? `
       float brushed=sin(assembly.y*3260.+stipple.x*.4)*detailWeight;
       roughnessFactor=clamp(roughnessFactor+.055*brushed+.12*stipple.y*detailWeight,.14,.58);
       diffuseColor.rgb*=1.+.08*brushed+.135*stipple.x*detailWeight;
     `
         : rubber
           ? `
       diffuseColor.rgb*=1.+.42*stipple.z*detailWeight;
       roughnessFactor+=.185*stipple.y*detailWeight;
       ${
         tyre
           ? `
         float band=abs(assembly.x);
         float wear=1.-smoothstep(.016,.061,band);
         diffuseColor.rgb*=.76+.73*wear;
         roughnessFactor=clamp(.76-.21*wear-.225*waterLoad+.09*stipple.y*detailWeight,.30,.86);
       `
           : ''
       }
     `
           : `
       // A cell stores one pinned bead. Vary size and coverage with surface water.
       // Fade smaller than a pixel and limit to the screen and upper tank.
       vec2 q=${lens ? 'vec2(assembly.x,assembly.y-assembly.z*.37)' : 'vec2(assembly.x,assembly.z-assembly.y*.2)'}*75.;
       vec3 seed=surfaceHash(vec3(floor(q),.36));
       vec2 uv=(fract(q)-.5-(seed.xy-.5)*.55);
       uv.y*=.78;
       float radius=.04+.145*seed.z;
       float edge=length(fwidth(q))*.45+.002;
       float mask=(1.-smoothstep(radius-edge,radius+edge,length(uv)))*
         smoothstep(0.,.21,waterLoad-seed.x*.76)*detailWeight
         ${lens ? '' : '*smoothstep(.85,.99,assembly.y)*smoothstep(-.43,-.32,assembly.z)'};
       diffuseColor.rgb*=1.-.37*mask;
       ${lens ? 'diffuseColor.a+=.39*mask;' : ''}
       roughnessFactor=mix(roughnessFactor,.085,mask);
     `
     }
     ${
       trail
         ? `
       // Fixed in assembly coordinates. Road spray collects low and behind the
       // rear axle. Keep rotating tread free of chassis-height gradients.
       ${
         tyre
           ? `
       float axleZ=assembly.z<0.?-.785:.760;
       float radius=length(assembly.yz-vec2(.314,axleZ));
       float zone=.28+.72*smoothstep(.254,.294,radius);
       // The block tops scrub clean while snow stays between them.
       zone*=1.-.83*smoothstep(.301,.312,radius);
       `
           : `
       float zone=max(1.-smoothstep(.24,.72,assembly.y),smoothstep(.48,.89,assembly.z)*.49);
       zone*=.64;
       `
       }
       vec3 fleck=assembly*vec3(225.,286.,184.);
       vec3 seedDirt=surfaceHash(floor(fleck));
       float specks=1.-smoothstep(.08,.37,length(fract(fleck)-.25-.5*seedDirt));
       float breakup=mix(.13,specks,1.-smoothstep(.002,.011,footprint));
       vec3 waves=sin(assembly.yzx*vec3(89.,114.,189.)+sin(assembly.zxy*142.));
       float clumps=smoothstep(-.3,1.4,dot(waves,vec3(.7,.5,.6))+.44*breakup);
       float coverage=zone*(.105+.37*clumps+.34*breakup);
       float dust=coverage*residue.x;
       float frost=coverage*residue.y;
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.165,.079),dust);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.81,.9),frost);
       roughnessFactor=mix(roughnessFactor,.86,max(dust,frost));
       metalnessFactor*=1.-max(dust,frost);
     `
         : ''
     }
   `,
        )
        .replace(
          '#include <clearcoat_normal_fragment_maps>',
          `#include <clearcoat_normal_fragment_maps>
     ${
       coated
         ? `
      vec3 beadNormal=normalize(normal+vec3(uv.x,uv.y,0.)*(mask*4.2));
      normal=beadNormal;
      #ifdef USE_CLEARCOAT
        clearcoatNormal=beadNormal;
      #endif
     `
         : `normal=normalize(normal+stipple*(detailWeight*${metal ? '.024' : '.086'}));`
     }
   `,
        )
  }
}
