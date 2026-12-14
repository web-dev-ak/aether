import * as T from 'three'

// Bind-space cuts follow the skin through inverse kinematics. Coordinates on
// sewn surfaces are circumferential angle and distance along the pattern.
const utility = `
varying vec3 bindPoint;
varying vec2 pattern;
uniform vec3 kitColor;
uniform float expedition;
uniform vec3 exposureKit;
float stripe(float distanceToLine,float halfWidth) {
  float aa = max(.00016, min(.012, fwidth(distanceToLine)*.55));
  return 1.-smoothstep(halfWidth-aa, halfWidth+aa, abs(distanceToLine));
}
float stitch(float d,float along) {
  return stripe(d,.00059)*(.64+.36*cos(along*1200.)*(1.-smoothstep(.001,.003,fwidth(along))));
}
float fleece(vec3 p) {
  vec3 q=fract(p*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z)-.5;
}
`

const cuts: Record<string, string> = {
  Hood: `
    float y=pattern.y;
    float u=abs(pattern.x)*.14;
    dye=mix(vec3(.032,.039,.051),vec3(.012,.015,.023),smoothstep(.09,.094,y));
    float edge=min(abs(y-.083),abs(u-.047-.17*y));
    dye*=1.-.6*stripe(edge,.0019);
    dye=mix(dye,vec3(.135),stitch(edge-.0043,y+u)*.64);
    dye=mix(dye,vec3(.24),stripe(y-.092,.0015)*stripe(u-.087,.03));
    relief-=.0016*stripe(edge,.0037);
  `,
  Hem: `
    float y=pattern.y;
    float u=abs(pattern.x)*.183;
    dye=mix(vec3(.013,.017,.021),vec3(.039,.042,.045),expedition);
    dye*=1.-.5*stripe(y-.037,.0017);
    dye=mix(dye,vec3(.14),stitch(y-.042,u)*.64);
    dye=mix(dye,vec3(.095),stripe(u-.091,.003)*smoothstep(.019,.028,y));
  `,
  SleeveCuff: `
    float u=abs(pattern.x)*.06;
    float seam=abs(u-.067+.012*sin(49.*pattern.y));
    dye*=1.-.51*stripe(seam,.002);
    dye=mix(dye,vec3(.14),stitch(seam-.0045,pattern.y)*.67);
    dye=mix(dye,vec3(.16),stripe(pattern.y-.234,.0025));
  `,
  Helmet: `
    float flank = p.y-1.34+.39*(p.z+.18)-.10*x;
    float crown = x-.067+.19*(p.y-1.42)-.05*(p.z+.18);
    dye=mix(vec3(.009,.012,.017),vec3(.41,.43,.43),expedition*.86);
    dye=mix(dye,vec3(.008,.01,.014),max(1.-smoothstep(-.043,-.042,flank),stripe(flank,.014)));
    dye=mix(dye,mix(kitColor*.38,vec3(.036),expedition),stripe(crown,.013)*smoothstep(1.33,1.38,p.y));
    dye=mix(dye,vec3(.34),stripe(flank+.019,.0012));
    dye=mix(dye,vec3(.018),stripe(crown+.021,.0015));
    vec2 badge=vec2(p.x,p.y-1.362);
    float rear = step(-.108,p.z);
    dye=mix(dye,vec3(.009),rear*stripe(length(badge*vec2(.58,1.)),.016));
    dye=mix(dye,vec3(.6),rear*stripe(badge.y+abs(badge.x)*.82-.006,.0019)*step(abs(p.x),.015));
  `,
  Visor: `
    dye *= mix(vec3(.48,.62,.72),vec3(1.08,1.07,.98),smoothstep(1.324,1.416,p.y));
    dye *= .55+.45*smoothstep(.0,.012,.05-abs(p.y-1.366));
  `,
  Jacket: `
    float angle=abs(pattern.x), h=pattern.y;
    float back = angle*.178, chest = (3.14159-angle)*.161;
    float flank = back-.126-.025*sin(11.*h);
    float yoke = h-.332-.028*abs(sin(angle));
    float cord = abs(flank)-.006;
    float panel = smoothstep(.0,.004,flank)*(1.-smoothstep(.156,.2,back));
    dye=mix(dye,vec3(.008,.011,.015),panel);
    dye*=.72+.28*smoothstep(.033,.065,h);
    float lumbar = stripe(h-.099,.041)*stripe(back,.106);
    float ribs = .5+.5*cos(616.*(h+.15*back));
    dye*=1.-lumbar*(.22+.3*ribs);
    relief+=.0016*ribs*lumbar;
    float slash=flank+.027+.16*max(0.,h-.23);
    float tape = stripe(slash,.008)*smoothstep(.155,.22,h)*(1.-smoothstep(.29,.35,h));
    dye=mix(dye,mix(kitColor*.24,vec3(.14,.15,.15),expedition),tape);
    float front = stripe(chest,.0075);
    dye=mix(dye,vec3(.004),front);
    dye=mix(dye,vec3(.078),stripe(chest,.002)*(.5+.4*cos(h*1270.)));
    float pocket = abs(h-.279+.25*(chest-.09));
    float edge = stripe(chest-.087,.05);
    dye=mix(dye,vec3(.006),edge*stripe(pocket,.0065));
    dye=mix(dye,vec3(.105),edge*stripe(pocket,.0013));
    float seam=max(stripe(flank,.0018),stripe(yoke,.002));
    seam=max(seam, stripe(h-.045,.002));
    dye*=1.-.61*seam;
    relief-=.0018*seam+.0015*edge*stripe(pocket,.004);
    float thread=max(stitch(cord,h),stitch(yoke+.006,back));
    thread=max(thread,stitch(chest-.011,h));
    dye=mix(dye,vec3(.16),thread*.62);
    // Contrast rear emblem, small reflective chevron above the storm flap.
    vec2 crest=vec2(p.x,h-.302);
    float badge=stripe(crest.y+.73*abs(crest.x)-.01,.0033)*step(abs(crest.x),.023)*step(back,.04);
    dye=mix(dye,vec3(.26),badge);
  `,
  Yoke: `
    float a=abs(pattern.x);
    float t=pattern.y*1000.;
    dye=mix(vec3(.014,.018,.024),vec3(.069,.074,.074),expedition);
    dye=mix(dye,vec3(.24),stripe(.046*t-.009,.002)*smoothstep(.23,.31,a));
    dye=mix(dye,vec3(.082),stitch(t*.046-.038,a*.175));
  `,
  Waist: `
    float h=pattern.y;
    dye*=1.-.5*stripe(h-.004,.0018);
    dye=mix(dye,vec3(.12),stitch(abs(h-.019)-.012,pattern.x*.17));
  `,
  Tab: `
    float u=abs(pattern.x)*.17,v=pattern.y;
    dye=mix(dye,vec3(.078),stitch(abs(v-.02)-.011,u));
    float button=length(vec2(u-.123,v-.021));
    dye=mix(dye,vec3(.095),stripe(button,.009));
    dye*=1.-.75*stripe(button-.006,.0012);
  `,
  Bicep: `
    float t=pattern.y;
    float a=pattern.x*.072;
    float path=a-.041+.015*cos(t*16.);
    float elastic=t-.12-.18*a;
    float fold=.5+.5*cos(690.*elastic);
    float ribs=stripe(elastic,.021)*stripe(a,.087);
    float seam=min(abs(path),abs(elastic)-.025);
    dye*=1.-.27*stripe(a+.021,.058)-.28*ribs*fold;
    relief+=.0014*ribs*fold;
    dye *=1.-.52*stripe(seam,.0017);
    dye=mix(dye,vec3(.12),max(stitch(path-.004,t),stitch(abs(elastic)-.03,a))*.5);
    dye=mix(dye,mix(.14*kitColor,vec3(.16),expedition),stripe(path+.011,.0045)*stripe(t-.162,.086));
  `,
  Guard: `
    float d=abs(pattern.x)*.07;
    float h=pattern.y;
    float end=min(abs(h-.07),abs(h-.29));
    dye*=1.-.7*stripe(d-.055,.0018);
    dye=mix(dye,vec3(.093),stitch(d-.05,h)*.65);
    dye=mix(dye,vec3(.096),stripe(end-.014,.0018)*stripe(d,.029));
    dye*=.8+.2*cos(pattern.x*2.);
  `,
  GloveHide: `
    float a=pattern.x, t=pattern.y;
    dye*=1.-.55*stripe(abs(a)*.012-.018,.0012);
    dye=mix(dye,vec3(.115),stitch(abs(a)*.012-.021,t)*.65);
    dye*=1.-.29*stripe(abs(t-.034)-.002,.0008);
  `,
  GlovePad: `
    float a=abs(pattern.x), t=pattern.y;
    float border=abs(t+.036)-.015;
    dye=mix(dye,vec3(.12),stitch(border,a*.043));
    float weave=sin(2250.*p.x+1850.*p.z)*sin(2180.*p.z-1850.*p.x);
    dye*=1.+.23*weave*(1.-smoothstep(.0007,.002,footprint));
  `,
  SeatPanel: `
    float seam=abs(abs(pattern.x)-.58)*.174;
    dye*=1.-.48*stripe(seam,.002);
    dye=mix(dye,vec3(.075),stitch(seam-.004,pattern.y)*.66);
  `,
  Thigh: `
    float t=pattern.y;
    float edge=abs(pattern.x-.2)*.105;
    float line=edge-.093+.024*cos(15.*t);
    float knee=stripe(t-.284,.032)*stripe(edge,.09);
    float ribs=.5+.5*cos(695.*(t+.14*edge));
    relief+=.0013*knee*ribs;
    dye*=1.-.31*ribs*knee-.55*stripe(line,.0018);
    dye=mix(dye,vec3(.095),stitch(line-.005,t)*.7);
  `,
  Pocket: `
    float t=pattern.y, a=abs(pattern.x)*.1;
    float d=min(.066-a,.061-abs(t-.1385));
    dye=mix(dye,vec3(.13),stitch(d,t+a)*.65);
    dye*=1.-.66*stripe(t-.109,.004);
    dye=mix(dye,vec3(.14),stripe(t-.109,.0014)*stripe(a,.05));
    dye=mix(dye,vec3(.12),stripe(t-.117,.008)*stripe(pattern.x*.1-.043,.004));
  `,
  Shin: `
    float strap=min(abs(pattern.y-.186),abs(pattern.y-.086));
    dye*=1.-.49*stripe(strap,.011);
    dye=mix(dye,vec3(.078),stitch(strap-.014,pattern.x*.075));
  `,
  Gaiter: `
    float line=abs(pattern.x+.22)*.067;
    dye*=1.-.49*stripe(line-.059,.0028);
    dye=mix(dye,vec3(.112),stitch(line-.051,pattern.y)*.57);
    dye=mix(dye,vec3(.11),stripe(pattern.y-.195,.002));
    relief-=.0014*stripe(line-.059,.003);
  `,
  Buckle: `
    if (pattern.y>.15) {
      float track=abs(pattern.x+.19)*.071;
      dye*=1.-.83*stripe(track,.014);
      dye=mix(dye,vec3(.3),stripe(track,.0042));
    } else {
      dye*=1.-.8*stripe(pattern.y-.005,.0006);
    }
  `,
  Leg: `
    float u=x-.206+.026*cos(p.y*18.);
    float seam=min(abs(u-.055),abs(p.y-.725-.18*p.z));
    float fold=p.y+.54*p.z+.019*cos(40.*p.z+x*7.);
    float flex=stripe(fold-.848,.095)*smoothstep(.09,.19,x);
    relief+=.0017*flex*sin(305.*fold);
    dye*=1.-.14*flex*(1.+cos(305.*fold))-.52*stripe(seam,.002);
    dye=mix(dye,vec3(.088),stitch(seam-.005,p.z+p.y)*.63);
    float strap=stripe(p.y-.701+.29*p.z,.015);
    dye*=1.-.42*strap;
  `,
  Cuff: `
    float band=abs(p.z+.259+.04*(x-.22));
    float track=x-.221-.022*cos(28.*p.z);
    float seam=min(abs(band-.017),abs(track));
    dye*=1.-.52*stripe(seam,.0016);
    dye=mix(dye,vec3(.127),stitch(seam-.005,p.x+p.z)*.6);
    dye=mix(dye,vec3(.15),stripe(band-.024,.002));
  `,
  Knee: `
    float ring=length(vec2(p.y-.89,(p.z+.054)*1.28));
    dye*=1.-.6*stripe(ring-.045,.003);
    dye=mix(dye,vec3(.12),stitch(ring-.051,p.y+p.z));
    dye*=1.-.42*stripe(p.y-.88+.27*(p.z+.067),.008)*stripe(p.z+.047,.035);
  `,
}

export function gear(
  name: string,
  paint: T.Color,
  touring: T.Uniform<number>,
  weather: T.Uniform<T.Vector3>,
) {
  const shell = name === 'Helmet',
    visor = name === 'Visor',
    hardware = name === 'Fastener' || name === 'Sleevemetal' || name === 'Buckle'
  const textile = ['Jacket', 'Bicep', 'Sleevesaddle', 'SleeveCuff', 'Hood', 'Hem'].includes(name)
  const polymer = name === 'GlovePad' || name === 'Guard' || name === 'Armourcarbon'
  const soft = !(shell || visor || hardware || name === 'Gasket' || name === 'Trim')
  const panel = cuts[name]
    ? name
    : name.startsWith('Sleeve')
      ? 'Cuff'
      : name === 'Boot' || name === 'Leathers'
        ? 'Leg'
        : name === 'Armourcarbon'
          ? 'Knee'
          : ''
  const cut = cuts[panel] ?? ''
  const color = hardware
    ? 0x89929a
    : visor
      ? 0x42515a
      : shell
        ? 0x222832
        : textile
          ? 0x31353b
          : name === 'Thigh' || name === 'SeatPanel'
            ? 0x292b2f
            : name === 'Leathers'
              ? 0x23272d
              : polymer
                ? 0x24272b
                : name === 'GloveHide'
                  ? 0x222325
                  : name === 'Sole'
                    ? 0x111112
                    : 0x17191c
  const material = new T.MeshPhysicalMaterial({
    name,
    side: name === 'Hood' || name === 'Hem' ? T.DoubleSide : T.FrontSide,
    color,
    roughness: visor
      ? 0.097
      : shell
        ? 0.265
        : hardware
          ? 0.32
          : polymer
            ? 0.39
            : textile
              ? 0.65
              : 0.56,
    metalness: visor ? 0.76 : shell ? 0.26 : hardware ? 0.83 : 0.015,
    clearcoat: shell || visor ? 1 : polymer ? 0.18 : 0,
    clearcoatRoughness: visor ? 0.084 : shell ? 0.16 : 0.43,
    sheen: soft ? 0.16 : 0,
    sheenColor: 0x38414a,
    sheenRoughness: 0.78,
  })
  material.customProgramCacheKey = () => 'rider-' + panel + '-' + Number(soft) + Number(textile)
  material.onBeforeCompile = (s) => {
    s.uniforms.kitColor = { value: paint }
    s.uniforms.expedition = touring
    s.uniforms.exposureKit = weather
    s.vertexShader =
      'varying vec3 bindPoint; varying vec2 pattern;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    bindPoint=position;
    pattern=uv;
    `,
      )
    s.fragmentShader =
      utility +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 p=bindPoint;
      vec3 dye=diffuseColor.rgb;
      float x=abs(p.x);
      float relief=0.;
      float footprint=length(fwidth(p));
      ${textile ? 'dye=mix(dye,vec3(.066,.067,.061),expedition);' : ''}
      ${cut}
      ${
        soft
          ? `
      // Blend out the two grain scales before their wavelengths go subpixel.
      float fine=fleece(floor(p*714.))*(1.-smoothstep(.001,.0029,footprint));
      float fleck=fleece(floor(p*268.))*(1.-smoothstep(.0025,.007,footprint));
      float grain=.23*fine+.15*fleck;
      relief+=.00019*grain;
      dye*=1.+grain;
      float soaked=exposureKit.x*(1.-.6*exposureKit.y);
      dye*=1.-soaked*.36;
      float dirt=0.;
      float frost=0.;
      if(exposureKit.y+exposureKit.z>.001){
        // Pinned flecks sit on high folds and road-facing lower panels.
        float low=1.-smoothstep(.54,1.01,p.y);
        float upper=smoothstep(1.04,1.285,p.y);
        float spot=fleece(floor(p*224.))+.5;
        float grainMask=mix(.084,smoothstep(.86,1.,spot),1.-smoothstep(.002,.007,footprint));
        float clump=.5+.25*sin(117.*p.z+sin(140.*p.x))+.25*cos(202.*p.y-88.*p.x);
        float flecks=(.055+.44*grainMask)*(.24+.76*clump);
        dirt=exposureKit.z*flecks*(.28+1.65*low);
        frost=exposureKit.y*flecks*(.09+.54*low+.68*upper);
        dye=mix(dye,vec3(.34,.175,.084),dirt);
        dye=mix(dye,vec3(.66,.75,.86),frost);
      }
      `
          : ''
      }
      diffuseColor.rgb=dye;
    `,
      )
    if (soft) {
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor+grain*.14-.21*soaked+.39*max(dirt,frost),.23,.9);
        `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
          #include <normal_fragment_maps>
          vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
          vec3 r1=cross(dy,normal), r2=cross(normal,dx);
          float det=dot(dx,r1);
          vec3 grad=sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2);
          normal=normalize(normal-grad/max(abs(det),1.e-9));
        `,
        )
    } else if (visor || shell) {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <clearcoat_normal_fragment_maps>',
        `
        #include <clearcoat_normal_fragment_maps>
        if(exposureKit.x>.01){
          vec2 cell=vec2(p.x+.27*p.z,p.y-.66*p.z)*113.;
          vec2 key=floor(cell);
          float size=fleece(vec3(key,.29))+.5;
          vec2 bead=fract(cell)-.5-.51*vec2(fleece(vec3(key,1.)),fleece(vec3(key,.34)));
          bead.y*=.76;
          float radius=.04+size*.135;
          float aa=length(fwidth(cell))*.39+.003;
          float mask=(1.-smoothstep(radius-aa,radius+aa,length(bead)))*smoothstep(.02,.83,exposureKit.x)*
            (1.-smoothstep(.001,.0035,footprint));
          normal=normalize(normal+vec3(bead,0.)*mask*5.);
          clearcoatNormal=normal;
        }
      `,
      )
    }
  }
  return material
}
