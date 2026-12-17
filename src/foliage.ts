// Short bushes resolve into full branches much closer than tall firs.
// Keep the CPU inclusion radius and both shader passes in sync.
export const lowGrowth = 1.6
export const lowReach = 28
export function detailRadius(height: number, reach: number) {
  return height < lowGrowth ? Math.min(reach, lowReach) : reach
}

// Position in a 256 m terrain tile has the same phase after every rebase.
// Use the same travelling gust, crown bend and transition width on both
// meshes. The camera never changes a tree's height or its root position.
export const crownMotion = `
float closeTree(vec3 root,float reach){
  float d=length(root.xz-cameraPosition.xz);
  float radius=instanceMatrix[1].y<${lowGrowth}?min(reach,${lowReach}.):reach;
  return radius<=0.?0.:1.-smoothstep(.53,.99,d/radius);
}
vec2 sway(vec3 root,float height,float time,float wind){
  float band=root.x*.086+root.z*.0490873852;
  float pulse=.62*sin(time*1.35+band)+.24*sin(time*2.1+band*2.+root.x*.48);
  return vec2(1.,.36)*height*height*wind*.009*pulse;
}
`

// The film pass has a single HDR sample at normal riding resolutions.
// Reserve 3..4 for foliage coverage. Pavement uses values below 1, moving
// motorcycle parts use 2. Leave hardware sample coverage intact for MSAA.
export const leafTest = `
  float alphaWidth=clamp(fwidth(diffuseColor.a),.065,.64);
  float edgeCoverage=smoothstep(alphaTest-alphaWidth*.55,alphaTest+alphaWidth*.55,diffuseColor.a);
  if(leafPass>0.){
    if(edgeCoverage<.32)discard;
  }else{
    if(edgeCoverage<=.01)discard;
    diffuseColor.a=edgeCoverage;
  }
`


// Shared complementary coverage leaves each texture's own cutout untouched.
export const lodCoverage = `
float treeThreshold(){
  vec2 p=mod(floor(gl_FragCoord.xy),4.);
  vec2 hi=floor(p*.5),lo=mod(p,2.);
  float a=mod(lo.x+lo.y,2.)*2.+lo.y;
  float b=mod(hi.x+hi.y,2.)*2.+hi.y;
  return (4.*a+b+.5)/16.;
}
`
