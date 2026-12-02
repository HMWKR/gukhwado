// Macro shoreline studies. The forms and changing moisture are illustrative.
function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function grainTexture(THREE) {
  const size = 128;
  const random = randomSequence(14591);
  const noise = new Float32Array(size * size);
  for (let i = 0; i < noise.length; i++) noise[i] = random();
  function field(x, y, period) {
    const xx = x / period, yy = y / period;
    const ix = Math.floor(xx), iy = Math.floor(yy);
    const step = size / period;
    const value = (i, j) => noise[(j % step) * period * size + (i % step) * period];
    let u = xx - ix, v = yy - iy;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    return (value(ix, iy) * (1 - u) + value(ix + 1, iy) * u) * (1 - v)
      + (value(ix, iy + 1) * (1 - u) + value(ix + 1, iy + 1) * u) * v;
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const offset = (y * size + x) * 4;
      data[offset] = Math.round(noise[y * size + x] * 255);
      data[offset + 1] = Math.round(field(x, y, 16) * 255);
      data[offset + 2] = Math.round(field(x, y, 4) * 255);
      data[offset + 3] = Math.round(random() * 255);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function indexedGeometry(THREE, positions, indices, uvs) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (uvs) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Closed, seam-free rings keep specular highlights continuous around each cobble.
function stoneGeometry(THREE, variant, fine) {
  const slices = fine ? 24 : 16, rings = fine ? 11 : 8;
  const positions = [0, 1, 0], indices = [];
  const signedPower = (v, power) => Math.sign(v) * Math.pow(Math.abs(v), power);
  const index = (row, column) => 1 + (row - 1) * slices + (column % slices);
  for (let j = 1; j < rings; j++) {
    const latitude = j / rings * Math.PI;
    const radial = Math.pow(Math.sin(latitude), .85);
    const h = signedPower(Math.cos(latitude), .72);
    for (let i = 0; i < slices; i++) {
      const a = i / slices * Math.PI * 2;
      const rim = 1 + radial * (.074 * Math.cos(3 * a + variant) + .037 * Math.sin(5 * a - h));
      const x = signedPower(Math.cos(a), .89) * radial * rim;
      const z = signedPower(Math.sin(a), .88) * radial * rim;
      positions.push(x + .08 * z * h, h + .08 * x * radial, z + .08 * radial * h);
    }
  }
  const bottom = positions.length / 3;
  positions.push(0, -1, 0);
  for (let i = 0; i < slices; i++) {
    indices.push(0, index(1, i + 1), index(1, i));
    for (let j = 1; j < rings - 1; j++) {
      const a = index(j, i), b = index(j, i + 1);
      const c = index(j + 1, i), d = index(j + 1, i + 1);
      indices.push(a, b, c, b, d, c);
    }
    indices.push(index(rings - 1, i), index(rings - 1, i + 1), bottom);
  }
  return indexedGeometry(THREE, positions, indices);
}

// Fracture surfaces retain part of a curved valve even when its hinge and original outline are gone.
function chipGeometry(THREE, variant, compact) {
  const corners = variant === 2
    ? [[-.50,-.09],[-.32,-.37],[-.07,-.48],[.28,-.38],[.54,-.16],[.33,.04],[.41,.15],[.17,.34],[-.16,.39],[-.36,.26]]
    : [[-.53,-.17],[-.24,-.31],[.04,-.20],[.33,-.33],[.50,-.09],[.37,.13],[.06,.21],[-.12,.36],[-.43,.21]];
  const positions = [], uvs = [], indices = [], border = [];
  const divisions = compact ? 2 : 3;
  corners.forEach(([ax,az],i) => {
    const [bx,bz] = corners[(i + 1) % corners.length];
    for (let s = 0; s < divisions; s++) {
      const t = s / divisions;
      const nick = s ? .024 * Math.sin(i * 8.1 + s * 3.8) : 0;
      border.push([ax + (bx-ax)*t + nick*(bz-az), az + (bz-az)*t - nick*(bx-ax)]);
    }
  });
  function vertexAt(x,z,lip = false) {
    const phase = Math.atan2(x + .21, z + 1.36) * (variant === 2 ? 26 : 18);
    const distance = Math.hypot(x + .21,z + 1.36);
    const height = .31 * x*x - .27*z*z + .14*x*z + .044 * Math.cos(phase)
      + .012 * Math.sin(distance * 34.) - (lip ? .034 : 0);
    positions.push(x,height,z);
    uvs.push(phase, distance - .44);
  }
  vertexAt(0,0);
  const n = border.length, rows = compact ? 2 : 3;
  for (let j = 1; j <= rows; j++) {
    for (let i = 0; i < n; i++) {
      const [x,z] = border[i];
      vertexAt(x * j / rows, z * j / rows);
      const a = 1 + (j-1)*n + i, b = 1 + (j-1)*n + (i+1)%n;
      if (j === 1) indices.push(0, b, a);
      else indices.push(a-n,b-n,a, b-n,b,a);
    }
  }
  const offset = positions.length / 3;
  for (const [x,z] of border) { vertexAt(x,z); vertexAt(x*.998,z*.998,true); }
  for (let i = 0; i < n; i++) {
    const a = offset + i*2, b = offset + (i+1)%n*2;
    indices.push(a,b,a+1,b,b+1,a+1);
  }
  return indexedGeometry(THREE,positions,indices,uvs);
}

// Unequal oyster valves and the flakes they shed grow outward from an off-centre hinge.
// Changing each ring's outline and height creates actual overhanging, broken growth lips.
// Morphology: National Marine Biodiversity Institute of Korea, MBRIS taxon 270000010173.
function oysterGeometry(THREE, variant, compact) {
  const cup = variant === 4, flake = variant === 6;
  const sectors = flake ? (compact ? 10 : 19) : (compact ? (cup ? 16 : 13) : 30);
  const layers = flake ? (compact ? 1 : 3) : (compact ? 2 : 4);
  const halfWidth = cup ? .43 : flake ? .51 : .54;
  const halfLength = cup ? .76 : flake ? .69 : .62;
  const hingeX = cup ? -.11 : .085, hingeZ = cup ? -.46 : -.31;
  const positions = [], uvs = [], indices = [];
  const profile = flake ? [
    [-.30,-.87], [.43,-.63], [.48,-.17], [.92,.08], [.63,.40], [.79,.75],
    [.14,.87], [-.16,.60], [-.84,.49], [-.98,-.04], [-.62,-.33], [-.73,-.59],
  ] : null;
  function outline(i, angle) {
    if (profile) {
      const t = i*profile.length/sectors, index = Math.floor(t), f = t-index;
      const p = profile[index], q = profile[(index+1)%profile.length];
      const chip = Math.sin(angle*7+.83)*Math.sin(Math.PI*f)*.075;
      return [(p[0]+(q[0]-p[0])*f+chip*(q[1]-p[1]))*halfWidth,
        (p[1]+(q[1]-p[1])*f-chip*(q[0]-p[0]))*halfLength];
    }
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const nick = cup ? 0 : .35 * Math.max(0, Math.cos(angle - .39)) ** 10;
    const irregular = 1 + .13*Math.sin(3*angle + variant) + .075*Math.cos(5*angle - .4*variant)
      + .048*Math.cos(8*angle + .9)+.031*Math.sin(12*angle + variant) - nick;
    return [halfWidth*cos*(1 + .19*sin)*irregular + .088*Math.sin(2*angle+.7) + .05*sin,
      halfLength*sin*irregular + .041*Math.cos(2*angle+variant)];
  }
  const rim = Array.from({length: sectors}, (_, i) => outline(i, i * 2*Math.PI / sectors));
  const depth = cup ? .27 : flake ? .076 : .16;
  function addRing(radius, face, lip = 0) {
    const first = positions.length / 3;
    for (let i = 0; i < sectors; i++) {
      const a = i * 2*Math.PI / sectors;
      const waviness=.064*Math.sin(2*a+10.1*radius+variant)+.042*Math.cos(5*a-7.1*radius)
        +.027*Math.sin(7*a+6.3*radius);
      const r = radius + Math.sin(Math.PI*radius)*waviness;
      const x = hingeX + (rim[i][0]-hingeX)*r + .026*Math.sin(Math.PI*radius)*Math.cos(a+radius*7);
      const z = hingeZ + (rim[i][1]-hingeZ)*r;
      const flute = .64*Math.sin(3*a+1.75*r+variant) + .35*Math.cos(5*a-2*r)
        + .20*Math.sin(8*a + 1.1*r);
      const curl = r*(.091*flute + .052*r*Math.cos(a-.82*variant)) +
        .018*Math.sin(Math.PI*r)*Math.sin(4*a+6*r+variant);
      const shell = depth*(1-r*r) + curl + .037*x;
      const wall = .020 + .061*(1-r) + .018*(.5 + .5*Math.sin(a*4+variant))*r;
      const y = shell + lip*(.44+.34*Math.cos(3*a+radius*6)+.22*Math.sin(6*a-3*radius)) - (face >= 6 ? wall : 0);
      positions.push(x,y,z);
      uvs.push(r,face);
    }
    return first;
  }
  const stitch = (first, second, reverse = false) => {
    for (let i = 0; i < sectors; i++) {
      const j = (i+1) % sectors;
      if (reverse) indices.push(first+i,second+i,first+j, first+j,second+i,second+j);
      else indices.push(first+i,first+j,second+i, first+j,second+j,second+i);
    }
  };
  const cap = (ring, face, underside) => {
    const center = positions.length / 3;
    positions.push(hingeX,depth - (underside ? .081 : 0),hingeZ);
    uvs.push(0,face);
    for (let i = 0; i < sectors; i++) {
      const j = (i+1) % sectors;
      if (underside) indices.push(center,ring+i,ring+j);
      else indices.push(center,ring+j,ring+i);
    }
  };
  let last = addRing(.10,3);
  cap(last,3,false);
  for (let j = 1; j <= layers; j++) {
    const r = .10 + .90*j/layers;
    const lip = addRing(r,3,flake ? .020 : .033);
    stitch(last,lip);
    last=lip;
    if (j < layers) {
      const inset = addRing(r-.020,4,-.009);
      stitch(last,inset);
      last=inset;
    }
  }
  // Split the face normals at the torn cross-section. Its rim is chalky on both sides.
  const outerEdge = addRing(1,7,.028);
  for (let i = 0; i < sectors; i++) {
    positions[(outerEdge+i)*3+1] = positions[(last+i)*3+1];
  }
  const innerEdge = addRing(1,8);
  stitch(outerEdge,innerEdge);
  let inner = addRing(1,6);
  for (const r of compact ? [.28] : [.50,.10]) {
    const next = addRing(r,6);
    stitch(next,inner,true);
    inner=next;
  }
  cap(inner,6,true);
  return indexedGeometry(THREE,positions,indices,uvs);
}

// A scalloped valve and two broken lip sections share the same radial coordinate system.
// UV.x stores rib phase. UV.y stores distance from the original hinge, including on chips.
function shellGeometry(THREE, variant, compact = false) {
  if (variant >= 4) return oysterGeometry(THREE,variant,compact);
  if (variant >= 2) return chipGeometry(THREE,variant,compact);
  const whole = variant === 0;
  const columns = whole ? 34 : (compact ? 16 : 20);
  const rows = whole ? 6 : compact ? 3 : 4;
  const positions = [], uvs = [], indices = [];
  const index = (j, i) => j * (columns + 1) + i;
  const start = whole ? -1.22 : -.72;
  const end = whole ? 1.14 : .43;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const u = i / columns, v = j / rows;
      const a = start + u * (end - start);
      const inner = whole ? .075 : .31 + .056 * Math.sin(14 * a + variant) + .031 * Math.cos(27 * a);
      const outer = 1 - .15 * Math.pow(Math.abs(a) / 1.17, 3)
        - (whole ? .018 : .061) * Math.pow(.5 + .5 * Math.cos(21 * a), 4);
      const r = inner + v * (outer - inner);
      const phase = a * (whole ? 23 : 26) + .52 * r + .31 * Math.sin(a * 4.2);
      const rib = .5 + .5 * Math.cos(phase);
      const radius = r * (1 + .026 * rib * r);
      const arch = Math.sin((.10 + .87 * r) * Math.PI) * (.43 + .57 * Math.cos(a * 1.2));
      const sideCurve = whole ? .22 * Math.sin(r * Math.PI) : .02;
      positions.push(Math.sin(a) * radius * (1.04 + sideCurve) + .035 * r * r,
        .43 * arch + (.023 + .019 * r) * rib - .055 * r,
        (Math.cos(a) * radius - .43) * 1.16);
      uvs.push(phase, r);
      if (j && i) {
        const a0 = index(j - 1, i - 1), b = index(j - 1, i);
        const c = index(j, i - 1), d = index(j, i);
        indices.push(a0, c, b, b, c, d);
      }
    }
  }
  // A slightly chipped, independently shaded edge gives fragments thickness at grazing angles.
  const perimeter = [];
  for (let i = 0; i <= columns; i++) perimeter.push(index(0, i));
  for (let j = 1; j <= rows; j++) perimeter.push(index(j, columns));
  for (let i = columns - 1; i >= 0; i--) perimeter.push(index(rows, i));
  for (let j = rows - 1; j > 0; j--) perimeter.push(index(j, 0));
  const first = positions.length / 3;
  for (const vertex of perimeter) {
    const k = vertex * 3, t = vertex * 2;
    const x = positions[k], y = positions[k + 1], z = positions[k + 2];
    const thickness = .023 + .022 * (.5 + .5 * Math.sin(vertex * 1.37));
    positions.push(x, y, z, x * .994, y - thickness, z * .994);
    uvs.push(uvs[t], uvs[t + 1], uvs[t], uvs[t + 1]);
  }
  for (let i = 0; i < perimeter.length; i++) {
    const a = first + 2 * i, b = first + 2 * ((i + 1) % perimeter.length);
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return indexedGeometry(THREE, positions, indices, uvs);
}

const vertex = `
  varying vec3 groundPoint, localPoint, surfaceNormal, pigment;
  varying vec2 growth;
  varying float seed;
  void main() {
    vec4 p = vec4(position, 1.0);
    vec3 n = normal;
    localPoint = position;
    growth = uv;
    seed = 0.0;
    pigment = vec3(1.0);
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      mat3 basis = mat3(instanceMatrix);
      #ifdef VALVE
      if (uv.y > 2.) {
        n = cross(basis[1],basis[2])*n.x + cross(basis[2],basis[0])*n.y + cross(basis[0],basis[1])*n.z;
      } else
      #endif
      {
        n = basis * (n / vec3(dot(basis[0], basis[0]), dot(basis[1], basis[1]), dot(basis[2], basis[2])));
      }
      vec2 cell = fract(instanceMatrix[3].xz * vec2(.6743,.2671));
      seed = fract(dot(cell, cell.yx + 11.37) * 17.39);
    #endif
    #ifdef USE_INSTANCING_COLOR
      pigment = instanceColor;
    #endif
    groundPoint = (modelMatrix * p).xyz;
    surfaceNormal = normalize(mat3(modelMatrix) * n);
    gl_Position = projectionMatrix * viewMatrix * vec4(groundPoint, 1.0);
  }`;

const fragment = `
  uniform sampler2D grain, shellBed;
  uniform float exposure, beach, stillTime;
  uniform vec3 lightDirection;
  varying vec3 groundPoint, localPoint, surfaceNormal, pigment;
  varying vec2 growth;
  varying float seed;

  void main() {
    vec2 shore = groundPoint.xz;
    float dampLine = shore.y + .48 * sin(shore.x * 1.18) + .13 * sin(shore.x * 2.8 + 1.7);
    float waterline = dampLine + mix(-1.27, 1.27, exposure);
    float wet = 1.0 - smoothstep(-.55, .95, waterline);
    float pool = 0., waterGlint = 0.;
    if (stillTime > 0.) {
      float quiet = smoothstep(0.,1.5,stillTime)*(1.-.88*beach);
      float runup = quiet*(.10*sin(.71*stillTime-.84*shore.x)
        + .037*sin(.38*stillTime+1.30*shore.x+shore.y));
      wet = 1.-smoothstep(-.55,.95,waterline+runup);
      pool = quiet*(1.-smoothstep(.18,1.10,abs(waterline+.15)))
        *(1.-smoothstep(.027,.16,groundPoint.y));
    }
    vec3 normal = normalize(surfaceNormal) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 albedo;
    float sheen, gloss;
    #ifdef BED
      vec4 silt = texture2D(grain, shore * .13);
      vec4 sand = texture2D(grain, shore * .90);
      float grains = sand.r * .65 + sand.a * .35;
      vec3 base = mix(vec3(.103,.089,.074), vec3(.23,.207,.177), beach);
      float fines = smoothstep(.65, .89, grains) * (.7 + .3 * silt.g);
      vec2 grid = shore * 23.;
      vec4 scatter = texture2D(grain, (floor(grid) + .5) / 128.);
      vec2 chip = fract(grid) - .5 - (scatter.ra - .5) * .38;
      chip.y += chip.x * (scatter.b - .5) * 1.6;
      float edge = abs(chip.x) + abs(chip.y) * (1.4 + 1.3 * scatter.g);
      float radius = .08 + .18 * scatter.b;
      float sliver = (1. - smoothstep(radius, radius + max(.018,fwidth(edge)),edge)) * scatter.a;
      albedo = base * (.79 + .24 * silt.g + .26 * grains) + fines * (.045 + .045 * beach)
        + sliver * mix(vec3(.034,.026,.019),vec3(.21,.19,.15),beach);
      albedo *= mix(1.13,.62,wet);
      if (beach > .5) {
        vec2 cell = shore*vec2(9.2,10.8);
        vec4 piece = texture2D(grain,(floor(cell)+.5)/128.);
        vec2 local = fract(cell)-.5 - (piece.rb-.5)*.29;
        vec2 axis = normalize(piece.rg-.49+vec2(.003,.007));
        vec2 xy = vec2(dot(local,axis),dot(local,vec2(-axis.y,axis.x)));
        float taper = 1.+clamp(xy.x*1.7,-.38,.45);
        float extent = max(abs(xy.x)*.90,abs(xy.y+.20*xy.x)*(1.7+piece.a)*taper)+.30*abs(xy.x+xy.y);
        float margin = extent-(.063+.16*piece.b+.043*piece.a);
        float fragmentMask = (1.-smoothstep(-.007,.015+fwidth(extent),margin))*smoothstep(.20,.64,piece.a);
        vec3 shellSand = mix(vec3(.26,.24,.19),vec3(.62,.58,.48),piece.g)*(.79+.27*grains);
        albedo = mix(albedo,shellSand,fragmentMask*(.38+.44*smoothstep(.23,.68,silt.g)));
      }
      normal = normalize(normal + vec3(sand.b - .5, 0., sand.r - .5) * .13);
      sheen = .03 + .05 * wet;
      gloss = 31.;
    #else
      vec2 grainUV = vec2(localPoint.x + .34 * localPoint.y, localPoint.z + .62 * localPoint.y)
        + vec2(seed * 5.74, seed * 3.12);
      vec4 mineral = texture2D(grain, grainUV * .25);
      vec4 grit = texture2D(grain, grainUV * 1.26);
      normal = normalize(normal + vec3(grit.r - .5, 0., grit.a - .5) * .065);
      #ifdef VALVE
        if (growth.y > 2.0) {
          float inner = step(5.5,growth.y)*(1.-step(6.5,growth.y));
          float cut = step(6.5,growth.y);
          float underLip = smoothstep(3.03,3.94,growth.y)*(1.-step(5.5,growth.y));
          float r = growth.x;
          float worn = smoothstep(.25,.78,.55*mineral.g+.37*mineral.b+.24*grit.b);
          float arc = r*(13.8+3.0*seed) + .42*mineral.g + .16*sin(localPoint.x*17.+seed*9.);
          float line = abs(fract(arc+.5)-.5);
          float ridge = (1.-smoothstep(.033,.12+min(.12,fwidth(arc)),line))*(.28+.72*mineral.b);
          float pit = smoothstep(.63,.86,grit.r*.61+mineral.b*.39);
          float flutes = .5+.5*sin(18.*localPoint.x + 5.*localPoint.z + mineral.g*6.);
          vec3 earth = pigment * vec3(.43,.40,.37);
          vec3 chalk = mix(pigment,vec3(.77,.75,.67),.31);
          vec3 crust = mix(earth,chalk,.22+.71*worn) * (.92+.13*flutes-.075*pit)
            + vec3(.055,.048,.036)*ridge;
          float split = abs(sin(9.3*localPoint.x+7.9*localPoint.z+6.0*seed+2.8*mineral.g));
          float fissure = (1.-smoothstep(.014,.072+fwidth(split),split))*smoothstep(.35,.79,r)
            *smoothstep(.43,.72,grit.b*.32+mineral.b*.68);
          crust *= 1.-.33*underLip-.32*fissure;
          float edge = smoothstep(.56,1.,r);
          vec3 cup = mix(pigment,vec3(.76,.74,.67),.34)*(.71+.25*mineral.g+.11*grit.b);
          cup = mix(cup,crust,.08+.50*edge) + .032*ridge*edge;
          vec2 scar = (localPoint.xz - vec2(.07,-.04)) * vec2(4.5,3.1);
          float stain = (1.-smoothstep(.09,.51,dot(scar,scar)+.33*mineral.g))*(.18+.44*seed);
          cup = mix(cup,vec3(.24,.20,.24),stain);
          vec3 torn = mix(pigment,vec3(.86,.82,.70),.49)*(.71+.23*grit.b+.09*ridge);
          albedo = mix(mix(crust,cup,inner),torn,cut);
          // Short mineral striae catch raking light on the rough outside and fade inside the cup.
          float fineArc = r*(18.+4.*seed)+r*r*3.7+1.36*mineral.g
            +.39*sin(localPoint.z*16.+3.*seed)+.19*sin(localPoint.x*21.);
          float resolved = 1.-smoothstep(.17,.69,fwidth(fineArc));
          float etched = smoothstep(.39,.72,mineral.b+.12*grit.b)*smoothstep(.18,.64,r);
          float lamina = max(0.,cos(fineArc*6.28318));
          float materialRelief = .00074*lamina*lamina*etched+.00058*(grit.b-.5)+.00050*max(0.,1.-8.*line);
          vec3 dx = dFdx(groundPoint), dy = dFdy(groundPoint);
          vec3 across = cross(dy,normal), along = cross(normal,dx);
          float area = dot(dx,across);
          vec3 bump = (dFdx(materialRelief)*across+dFdy(materialRelief)*along)
            *sign(area)*resolved*(1.-.77*inner)/max(abs(area),.0000001);
          normal=normalize(normal-bump*min(1.,.20/max(.001,length(bump))));
          albedo *= 1.-.036*lamina*resolved*etched*(1.-.72*inner);
          float buried = (1.-smoothstep(-.006,.043,groundPoint.y))*(.30+.70*grit.a);
          albedo = mix(albedo,vec3(.24,.20,.15)*(.78+.36*grit.r),.57*buried);
          albedo *= mix(vec3(1.),vec3(.85,.88,.91),wet);
          sheen = .029+.051*wet+.073*inner;
          gloss = 26.+32.*inner+23.*wet;
        } else {
          float rib = .5 + .5 * cos(growth.x);
          float rings = .5 + .5 * cos(growth.y * 118.0 + .48 * sin(growth.x * .27) + 1.9 * mineral.g);
          float striae = 1.0 - smoothstep(.12,.43,rings);
          float wear = smoothstep(.44,.82,mineral.b + .10 * grit.r);
          albedo = pigment * (.74 + .15 * rib + .11 * mineral.g + .14 * wear - .09 * striae);
          albedo *= mix(vec3(1.), vec3(.91,.93,.97), wet);
          sheen = .054 + .10 * wet + .045 * rib;
          gloss = 32.0 + 37.0 * wet;
        }
      #else
        float fleck = smoothstep(.66, .89, grit.r * .77 + grit.b * .23);
        float seam = abs(localPoint.x + localPoint.z * .39 + (mineral.g-.5) * .26 + (seed-.5) * 1.83);
        float vein = (1.0 - smoothstep(.001,.019,seam)) * smoothstep(.68,.84,seed) * (.52 + .48 * grit.b);
        albedo = pigment * (.70 + .43 * mineral.g + .19 * grit.b) + .075 * fleck + vein * .066;
        float waterFilm = clamp(wet * .75 + .43 * mineral.b, 0., 1.);
        albedo *= mix(1.03,.62,waterFilm);
        sheen = mix(.03,.26,waterFilm);
        gloss = mix(26.,108.,waterFilm);
      #endif
    #endif
    if (pool > .0001) {
      float ripple = 7.7*shore.y+1.8*shore.x + .84*sin(1.37*shore.x+shore.y)-.76*stillTime;
      float overlap = 4.3*shore.y-2.4*shore.x+.37*stillTime;
      normal=normalize(normal+pool*vec3(.012*cos(overlap),0.,.043*cos(ripple)+.013*cos(overlap)));
      sheen+=pool*.080;
      gloss+=pool*12.;
      float crest=.5+.5*sin(ripple);
      waterGlint=pool*crest*crest*crest*(.011+.006*sin(overlap));
    }
    vec3 eye = normalize(cameraPosition - groundPoint);
    float nDotL = max(dot(normal, lightDirection), 0.);
    vec3 halfway = normalize(lightDirection + eye);
    float nDotV = max(dot(normal,eye),0.);
    float spec = pow(max(dot(normal,halfway),0.),gloss) * sheen;
    float sky = smoothstep(.14,.83,reflect(-eye,normal).y);
    float horizon = (.035 + .47 * pow(1.0 - nDotV, 3.0)) * sky * sheen;
    float occlusion = .61 + .39 * smoothstep(-.33,.84,normal.y);
    vec3 light = vec3(.47,.52,.57) + nDotL * vec3(.92,.82,.66);
    vec3 color = albedo * light * occlusion + spec * vec3(1.,.92,.79) + horizon * vec3(.79,.94,1.);
    if (pool > .0001) color+=waterGlint*vec3(.64,.83,.90);
    if (beach > .5) {
      vec2 bedUV = (shore + vec2(7.28,6.24))/vec2(14.56,12.48);
      float overhead = texture2D(shellBed,bedUV).r*.72;
      float nearby = texture2D(shellBed,bedUV + lightDirection.xz*vec2(.016,.019)).r*.72;
      float cover = max(overhead,nearby-.035)-groundPoint.y;
      color *= 1.-.31*smoothstep(.024,.19,cover);
    }
    gl_FragColor = vec4(color, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const shadowVertex = `
  varying vec2 disk;
  void main() {
    disk = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
  }`;

const shadowFragment = `
  varying vec2 disk;
  void main() {
    float r = dot(disk,disk);
    float opacity = (1.0 - smoothstep(.14,1.,r)) * .49;
    gl_FragColor = vec4(.035,.031,.028,opacity);
    #include <colorspace_fragment>
  }`;

const rockColors = ['#79786b','#817269','#5b6260','#8e8171','#a08a6d','#66665f','#998d79','#756d64','#495156'];
const shellColors = ['#dad2bc','#c1b49b','#e3dfd1','#c4bdaf','#ceb7a4','#d6c8aa','#b0a194','#e3d6bf'];
const oysterColors = ['#dad8ca','#b0afa5','#c4bba9','#b9b5a3','#998f80','#d7cdb8','#a9a3a9','#c6c7c3','#9c998e'];

export function makeMaterialStudy(THREE) {
  const grain = grainTexture(THREE);
  const uniforms = {
    grain: {value: grain},
    shellBed: {value: grain},
    exposure: {value: 0},
    beach: {value: 0},
    stillTime: {value: 0},
    lightDirection: {value: new THREE.Vector3()},
  };
  const shader = (defines = {}) => new THREE.ShaderMaterial({
    uniforms, defines, vertexShader: vertex, fragmentShader: fragment,
    side: defines.VALVE ? THREE.DoubleSide : THREE.FrontSide,
  });
  const stoneMaterial = shader();
  const valveMaterial = shader({VALVE: 1});
  const bedMaterial = shader({BED: 1});
  const shadowMaterial = new THREE.ShaderMaterial({
    vertexShader: shadowVertex, fragmentShader: shadowFragment, transparent: true, depthWrite: false,
  });
  const stones = [stoneGeometry(THREE, .4, false), stoneGeometry(THREE, 2.5, true)];
  const valves = [0, 1, 2, 3, 4, 5, 6].map(v => shellGeometry(THREE, v));
  const reduced = new Map();
  const floor = new THREE.PlaneGeometry(32, 28).rotateX(-Math.PI / 2);
  const oval = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 40);
  const studies = new Map();

  function makeScene(kind) {
    const beach = kind === 'shells';
    const random = randomSequence(beach ? 321047 : 98581);
    const between = (a, b) => a + (b - a) * random();
    const pick = list => list[Math.floor(random() * list.length)];
    const buckets = new Map(), shadows = [];
    const object = new THREE.Object3D();
    const pitch = .13, stride = 112;
    const pile = beach ? new Float32Array(stride * 96) : null;
    const contacts = new Map();
    const surfaceCell = (x,z) => Math.floor((z + 6.24) / pitch) * stride + Math.floor((x + 7.28) / pitch);
    function contactBuffer(geometry) {
      if (!contacts.has(geometry)) {
        const original=geometry.attributes.position.array, unique=new Set(), positions=[];
        for (let i=0; i<original.length; i+=3) {
          const key=original[i]+','+original[i+1]+','+original[i+2];
          if (unique.has(key)) continue;
          unique.add(key);
          positions.push(original[i],original[i+1],original[i+2]);
        }
        const count=positions.length/3;
        contacts.set(geometry,{positions:new Float32Array(positions),cells:new Uint16Array(count),heights:new Float64Array(count)});
      }
      return contacts.get(geometry);
    }
    // Rest each object on its actual lowest transformed vertex. This matters for overturned shards.
    function place(geometry, palette, x, z, sx, sy, sz, yaw, tilt, roll, bedding, shadowX, shadowZ, skew=0) {
      object.position.set(x, 0, z);
      object.rotation.set(tilt, yaw, roll, 'YXZ');
      object.scale.set(sx, sy, sz);
      object.updateMatrix();
      const m = object.matrix.elements;
      if (skew) for (let row=0; row<3; row++) m[8+row]+=skew*m[row];
      const samples = pile && contactBuffer(geometry);
      const p = samples ? samples.positions : geometry.attributes.position.array;
      let seat = -Infinity, flatSeat = -Infinity;
      // The shell bed accumulates as pieces are laid down. Read support heights before writing this piece.
      for (let i = 0, k=0; i < p.length; i += 3, k++) {
        const px = p[i], py = p[i+1], pz = p[i+2];
        const height = m[1]*px + m[5]*py + m[9]*pz;
        let support=0;
        if (samples) {
          const cell=surfaceCell(x+m[0]*px+m[4]*py+m[8]*pz,z+m[2]*px+m[6]*py+m[10]*pz);
          samples.cells[k]=cell;
          samples.heights[k]=height;
          support=pile[cell];
        }
        flatSeat = Math.max(flatSeat,-height);
        seat = Math.max(seat, support - height);
      }
      if (pile && seat - flatSeat > .15 + .23 * sy) return false;
      m[13] = seat + bedding;
      if (samples) {
        for (let k=0; k<samples.cells.length; k++) {
          const cell=samples.cells[k];
          pile[cell] = Math.max(pile[cell], m[13]+samples.heights[k]);
        }
      }
      if (!buckets.has(geometry)) buckets.set(geometry, []);
      buckets.get(geometry).push({matrix: object.matrix.clone(), color: new THREE.Color(pick(palette))});
      object.position.set(x + .15 * shadowX, .002, z + .21 * shadowZ);
      object.rotation.set(0, yaw, 0);
      object.scale.set(shadowX, 1, shadowZ);
      object.updateMatrix();
      shadows.push({matrix: object.matrix.clone()});
      return true;
    }
    function shell(x, z, size, variant, offset, inverted) {
      const sx = size * between(.87,1.15), sz = size * between(.90,1.12);
      const tilt = between(-.43,.43) + (inverted ? Math.PI : 0);
      const spread = variant === 0 ? 1.12 : .78;
      return place(valves[variant], shellColors, x,z,sx, size*between(.85,1.15),sz,
        between(-Math.PI,Math.PI),tilt,between(-.36,.36),offset,sx*spread,sz*.67);
    }
    if (beach) {
      // Coarse valves settle first. Small broken plates follow winding banks and fill the hollows.
      // GH8 is Maebakseom Shell Beach in the Hwaseong National Geopark trail guide.
      // This illustrative mixture has no measured species proportions.
      const passes = [
        {count:124, min:.40, max:.70, models:[4,4,4,5,5,6]},
        {count:438, min:.20, max:.50, models:[4,5,5,6,6,6,2]},
        {count:810, min:.080,max:.28, models:[5,6,6,6,2,2]},
      ];
      const anchors=[];
      for (const pass of passes) {
        let accepted = 0;
        for (let attempt=0; attempt<pass.count*10 && accepted<pass.count; attempt++) {
          let x=between(-5.55,5.55), z=between(-4.25,4.25);
          if (pass !== passes[0] && anchors.length && random() < (pass === passes[1] ? .33 : .49)) {
            const mound = pick(anchors), angle = between(-Math.PI,Math.PI);
            const radius = mound.radius*between(.20,1.32);
            x=mound.x+Math.cos(angle)*radius;
            z=mound.z+Math.sin(angle)*radius*.72;
          }
          const bank=.51+.31*Math.sin(.88*x-2.2*z+.77*Math.sin(1.12*x))
            +.15*Math.sin(2.14*x+.76*z+.83);
          if (random() > .28+.70*bank) continue;
          const size = pass.min+(pass.max-pass.min)*random()**1.47;
          const model = pick(pass.models);
          const sx = size*between(.72,1.16), sz = size*between(.83,1.26);
          const upsideDown = random() < (model === 4 ? .15 : .24);
          const tilt = between(-.43,.43)+(upsideDown ? Math.PI : 0);
          const yaw = between(-Math.PI,Math.PI);
          const burial = -size*between(.012,.145);
          const palette = model === 2 ? shellColors : oysterColors;
          const skew = model >= 4 ? between(-.33,.33) : 0;
          if (place(valves[model],palette,x,z,sx,size*between(.76,1.13),sz,yaw,tilt,
            between(-.46,.46),burial,sx*.79,sz*.88,skew)) {
            accepted++;
            if (pass === passes[0]) anchors.push({x,z,radius:size});
          }
        }
      }
    } else {
      // Reserve a few pockets for pale valves before filling remaining gaps from coarse to fine.
      const seats = [{x:.12,z:-.14,r:.28},{x:1.24,z:.74,r:.22},{x:-1.62,z:.30,r:.25},
        {x:-.81,z:1.2,r:.20},{x:-1.21,z:-1.05,r:.18},{x:2.42,z:-.85,r:.24}];
      seats.forEach((s,i) => shell(s.x,s.z,s.r*(i === 0 ? 1.26 : 1.02),i%4 === 0 ? 0 : 2,.004,random()<.28));
      for (const [attempts, min, max] of [[850,.26,.54],[850,.15,.27],[1450,.08,.16],[700,.055,.10]]) {
        for (let i = 0; i < attempts; i++) {
          const x = between(-5.65,5.65), z = between(-4.35,4.35), r = between(min,max);
          if (seats.some(s => (x-s.x)**2 + (z-s.z)**2 < (.87 * (s.r+r))**2)) continue;
          seats.push({x,z,r});
          const sx = r*between(.97,1.22), sz = r*between(.69,1.0);
          place(stones[r > .26 ? 1 : 0],rockColors,x,z,sx,r*between(.34,.64),sz,
            between(-Math.PI,Math.PI),between(-.18,.18),between(-.18,.18),-.016,sx*1.30,sz*1.27);
        }
      }
    }
    const scene = new THREE.Scene(), batches = [];
    scene.add(new THREE.Mesh(floor, bedMaterial));
    function batchMesh(geometry,material,entries) {
      const batch = new THREE.InstancedMesh(geometry, material, entries.length);
      const visible = new Int32Array(entries.length);
      let radius = 1.6;
      if (beach) {
        geometry.computeBoundingSphere();
        radius = geometry.boundingSphere.radius + geometry.boundingSphere.center.length();
      }
      entries.forEach((e,i) => {
        batch.setMatrixAt(i,e.matrix);
        if (e.color) batch.setColorAt(i,e.color);
        const m = e.matrix.elements;
        const extent = Math.max(Math.hypot(m[0],m[1],m[2]),Math.hypot(m[4],m[5],m[6]),Math.hypot(m[8],m[9],m[10]));
        e.bound = radius * extent * (beach ? 1.16 : 1);
        if (geometry === oval) e.bound = 1.5 * Math.max(Math.hypot(m[0],m[2]),Math.hypot(m[8],m[10]));
        visible[i] = i;
      });
      batch.frustumCulled = false;
      scene.add(batch);
      batches.push({batch, geometry, entries, visible});
    }
    for (const [geometry, entries] of buckets) batchMesh(geometry,valves.includes(geometry) ? valveMaterial : stoneMaterial,entries);
    batchMesh(oval, shadowMaterial, shadows);
    let relief = null;
    if (pile) {
      const heights = Uint8Array.from(pile, value => Math.round(255*Math.min(1,value/.72)));
      relief = new THREE.DataTexture(heights,stride,96,THREE.RedFormat);
      relief.minFilter = relief.magFilter = THREE.LinearFilter;
      relief.needsUpdate = true;
    }
    const study = {scene, batches, compact: false, relief};
    studies.set(kind, study);
    return study;
  }

  function updateDetail(study, compact) {
    if (!compact && !study.compact && !study.relief) return;
    study.compact = compact;
    const view = camera.matrixWorldInverse.elements;
    for (const {batch, geometry, entries, visible} of study.batches) {
      const valve = valves.indexOf(geometry);
      if (compact && valve > 0 && !reduced.has(geometry)) reduced.set(geometry,shellGeometry(THREE,valve,true));
      batch.geometry = compact && reduced.has(geometry) ? reduced.get(geometry) : geometry;
      let count = 0, changed = false;
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i], m = entry.matrix.elements;
        const x = m[12], y = m[13], z = m[14];
        const dx = view[0]*x + view[4]*y + view[8]*z + view[12];
        const dy = view[1]*x + view[5]*y + view[9]*z + view[13];
        if ((compact || study.relief) && (Math.abs(dx) > camera.right + entry.bound || Math.abs(dy) > camera.top + entry.bound)) continue;
        if (visible[count] !== i) {
          batch.setMatrixAt(count,entry.matrix);
          if (entry.color) batch.setColorAt(count,entry.color);
          visible[count] = i;
          changed = true;
        }
        count++;
      }
      batch.count = count;
      if (changed) {
        batch.instanceMatrix.needsUpdate = true;
        if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
      }
    }
  }

  function render(renderer, kind, progress, aspect, observation) {
    if (kind !== 'pebbles' && kind !== 'shells') return false;
    const study = studies.get(kind) || makeScene(kind);
    const t = THREE.MathUtils.clamp(Number.isFinite(progress) ? progress : 0, 0, 1);
    const eased = t * t * (3 - 2 * t);
    const ratio = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
    const beach = kind === 'shells';
    const size = Math.min((beach ? 1.94 : 1.82) - eased * .69 + (ratio < .8 ? .24 : 0), 4.55 / ratio);
    camera.left = -size * ratio; camera.right = size * ratio;
    camera.top = size; camera.bottom = -size;
    let targetX = (beach ? -.37 : -.46) + eased * (beach ? .86 : .58);
    let targetZ = .25 - eased * .45;
    let eyeX = targetX + 1.07 - .57 * eased, eyeZ = targetZ + 3.24 - .58 * eased;
    const observeX = Number.isFinite(observation?.x) ? THREE.MathUtils.clamp(observation.x,-1,1) : 0;
    const observeY = Number.isFinite(observation?.y) ? THREE.MathUtils.clamp(observation.y,-1,1) : 0;
    if (observeX || observeY) {
      // DOM positive Y points down. Move the point of attention at most 3.4% of the view.
      const dx=eyeX-targetX, dz=eyeZ-targetZ, span=Math.hypot(dx,dz);
      const right=observeX*.066*camera.right, down=observeY*.068*size;
      const offsetX=(dz*right+dx*down)/span, offsetZ=(-dx*right+dz*down)/span;
      targetX+=offsetX; targetZ+=offsetZ;
      eyeX+=.73*offsetX; eyeZ+=.73*offsetZ;
    }
    camera.position.set(eyeX, 5.48 + .37 * eased, eyeZ);
    camera.lookAt(targetX,0,targetZ);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const cssWidth = renderer.domElement?.clientWidth || Infinity;
    updateDetail(study, ratio < .95 || cssWidth <= 720);
    uniforms.exposure.value = eased;
    uniforms.beach.value = beach ? 1 : 0;
    uniforms.shellBed.value = study.relief || grain;
    const still = Number.isFinite(observation?.still) ? Math.max(0,observation.still) : 0;
    // The four ripple rates are multiples of .01 radians/s. Keep long-running GPU phases precise.
    const period = 200*Math.PI;
    uniforms.stillTime.value = still > 2+period ? 2+(still-2)%period : still;
    uniforms.lightDirection.value.set(-.76 + .25 * eased, .91, -.42 + .18 * eased).normalize();
    renderer.render(study.scene, camera);
    return true;
  }

  function dispose() {
    for (const {scene, relief} of studies.values()) {
      scene.traverse(object => { if (object.isInstancedMesh) object.dispose(); });
      relief?.dispose();
    }
    studies.clear();
    for (const geometry of [...stones,...valves,...reduced.values(),floor,oval]) geometry.dispose();
    for (const material of [stoneMaterial,valveMaterial,bedMaterial,shadowMaterial]) material.dispose();
    grain.dispose();
  }
  return {render, dispose};
}

