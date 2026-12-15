import type { IUniform, Material } from 'three'
import { leafTest } from './foliage'

// The weather lattice repeats every 32,768 m, exactly the floating-origin
// wrap. Project from each surface towards the sun rather than scrolling UVs
// with the camera. Sample once per vertex, including on the reflected pass.
export const cloudField = `
uniform sampler2D skyNoise;
uniform vec3 lightDir;
uniform float airOrigin, airClock;
float fieldAt(vec2 p){
  vec2 f=fract(p);
  return textureLod(skyNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.).g;
}
vec2 cloudUV(vec3 point,vec3 ray){
  vec2 ground=point.xz-vec2(0.,airOrigin);
  vec2 wind=vec2(.93,.23)*airClock;
  vec2 projected=ground+ray.xz*(max(0.,530.-point.y)/(max(0.,ray.y)+.055));
  return (projected+wind)/128.;
}
float cloudMass(vec2 q){
  return fieldAt(q)*.71+fieldAt(q*2.+.34)*.29;
}
vec2 weatherAt(vec3 point){
  float shade=cloudMass(cloudUV(point,lightDir));
  vec2 ground=point.xz-vec2(0.,airOrigin);
  float pool=fieldAt((ground+vec2(.21,.05)*airClock)/128.);
  return vec2(smoothstep(.38,.72,shade)*(1.-smoothstep(410.,610.,point.y)),pool);
}`

// Approximate the density integral along a ray through a valley inversion.
// The broad layer survives above the treeline. The thinner layer collects
// below the ridgelines. All scattering is in scene-linear space.
export const aerialLight = `
uniform vec3 lightDir, airColor;
uniform float airDay, airNoon, airCloud, airHaze;
vec3 atmosphereAt(vec3 radiance,vec3 pos,vec2 cover,float terrain){
  vec3 delta=pos-cameraPosition;
  float dist=max(.01,length(delta));
  float cosine=max(0.,dot(delta/dist,lightDir));
  float dusk=1.-airNoon;
  float clear=airDay*(1.-airCloud);
  float back=cosine*cosine;
  back*=back;
  float glow=back*back;
  float valley=exp(-max(0.,pos.y+18.)*.0042);
  float pool=cover.y*valley;
  float depth=max(0.,dist-6.);
  float extinction=.00012+.000068*dusk+.000085*airCloud+.0032*airHaze*airHaze;
  float density=extinction*(.44+.60*valley+.54*pool);
  float mist=(1.-exp(-depth*.0038))*(.036+.10*pool+.047*dusk)*valley;
  float opacity=1.-exp(-depth*density-mist);
  vec3 light=mix(vec3(1.18,.64,.295),vec3(1.,.924,.793),airNoon);
  vec3 blue=mix(vec3(.225,.311,.456),vec3(.30,.444,.605),airNoon);
  vec3 ambient=mix(blue*(.03+airDay),airColor,clamp(.18+.86*airCloud+airHaze,0.,1.));
  vec3 scatter=ambient+light*clear*(.065*dusk+back*(.11+.38*dusk)+glow*glow*(.28+.59*dusk))*(.58+.42*valley);
  float shadow=cover.x*clear*smoothstep(18.,72.,dist)*terrain;
  radiance*=1.-vec3(.40,.345,.265)*shadow;
  return mix(radiance,scatter,opacity);
}`

export function installAir(material: Material, uniforms: Record<string, IUniform>, foliage = false) {
  const base = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + '-air-' + Number(foliage)
  material.onBeforeCompile = (shader, renderer) => {
    base.call(material, shader, renderer)
    Object.assign(shader.uniforms, uniforms)
    if (foliage) {
      shader.fragmentShader =
        'uniform float leafPass;\n' +
        shader.fragmentShader.replace('#include <alphatest_fragment>', leafTest).replace(
          '#include <opaque_fragment>',
          `
          #include <opaque_fragment>
          if(leafPass>0.)gl_FragColor.a=3.+edgeCoverage;
        `,
        )
    }
    const vary = 'varying vec3 airPoint; varying vec2 airField;\n'
    shader.vertexShader =
      vary +
      cloudField +
      '\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      airPoint=cameraPosition+mvPosition.xyz*mat3(viewMatrix);
      airField=weatherAt(airPoint);
    `,
      )
    shader.fragmentShader =
      vary +
      aerialLight +
      '\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        ${
          foliage
            ? `float through=pow(max(0.,dot(normalize(airPoint-cameraPosition),lightDir)),5.);
        outgoingLight*=1.+vec3(1.32,1.08,.52)*through*airDay*(1.-airCloud);
        `
            : ''
        }
        outgoingLight=atmosphereAt(outgoingLight,airPoint,airField,1.);
        #include <opaque_fragment>
      `,
      )
  }
}
