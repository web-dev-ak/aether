import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// One instanced batch for a whole hillside. Explicitly mark the moving
// geometry so even the wide tower footing stays fixed in the ground.
export function turbine(time: T.IUniform) {
  const hub = 56
  const parts: T.BufferGeometry[] = []
  const add = (g: T.BufferGeometry) => {
    const geo = g.index ? g.toNonIndexed() : g
    geo.setAttribute(
      'rotor',
      new T.BufferAttribute(new Uint8Array(geo.attributes.position.count).fill(+(parts.length >= 2)), 1),
    )
    parts.push(geo)
  }
  add(new T.CylinderGeometry(1.04, 2.31, hub + 4, 16).translate(0, hub / 2 - 2, 0))
  add(new T.CylinderGeometry(1.26, 1.51, 5.6, 12).rotateX(-Math.PI / 2).translate(0, hub, -1.1))
  add(new T.SphereGeometry(1.52, 12, 8).scale(1, 1, 1.34).translate(0, hub, 2))
  const outline = new T.Shape()
  outline.moveTo(-0.44, 0.2)
  outline.lineTo(-0.74, 7)
  outline.quadraticCurveTo(-0.74, 19, 0.93, 26.8)
  outline.lineTo(1.15, 26.8)
  outline.quadraticCurveTo(0.95, 16, 1.44, 7)
  outline.quadraticCurveTo(0.49, 4, 0.44, 0.2)
  for (let i = 0; i < 3; i++) {
    const g = new T.ExtrudeGeometry(outline, {
      depth: 0.14,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelThickness: 0.072,
      bevelSize: 0.06,
      curveSegments: 6,
    })
    const p = g.getAttribute('position')
    for (let j = 0; j < p.count; j++) {
      const y = p.getY(j)
      p.setZ(j, p.getZ(j) + p.getX(j) * (0.38 - 0.012 * y) + y * y * 0.0011)
    }
    g.computeVertexNormals()
    add(g.rotateZ((i * 2 * Math.PI) / 3).translate(0, hub, 3.32))
  }
  const geometry = mergeGeometries(parts)
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 39, 0), 46)
  const material = new T.MeshStandardMaterial({ color: 0xe1e2dd, roughness: 0.56, metalness: 0.08 })
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { rotorClock: time })
    s.vertexShader =
      'attribute float rotor;uniform float rotorClock;\n' +
      s.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
    #include <beginnormal_vertex>
    float angle=instanceMatrix[3].x*.12-rotorClock*.87;
    float a=sin(angle),b=cos(angle);
    mat2 bladeTurn=mat2(b,a,-a,b);
    if(rotor>.5)objectNormal.xy=bladeTurn*objectNormal.xy;
   `,
        )
        .replace(
          '#include <begin_vertex>',
          `
    #include <begin_vertex>
    if(rotor>.5){
      transformed.xy=bladeTurn*(position.xy-vec2(0.,56.))+vec2(0.,56.);
    }`,
        )
  }
  material.customProgramCacheKey = () => 'wind-farm'
  return { geometry, material }
}
