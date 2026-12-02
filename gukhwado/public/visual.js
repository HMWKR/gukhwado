import * as THREE from './vendor/three/three.module.js';
import { makeMaterialStudy } from './material-study.js';

// All geometry is explanatory. X/Y come from the plan's OSM coastline, Z is illustrative.
export async function makeVisual(canvas, video) {
  const response = await fetch('./media/coastline.json');
  if (!response.ok) throw new Error('Coastline data unavailable');
  const {islands, harbor} = await response.json();
  const renderer = new THREE.WebGLRenderer({canvas, alpha:false, antialias:true, powerPreference:'low-power'});
  renderer.debug.onShaderError=()=>{throw new Error('The scene shader could not be compiled');};
  const terrain = new THREE.Scene();
  terrain.background = new THREE.Color('#3e6c71');
  const camera = new THREE.OrthographicCamera(-2,2,2,-2,.1,40);
  const viewTarget = new THREE.Vector3();
  const mapRoot = new THREE.Group();
  terrain.add(mapRoot);
  terrain.add(new THREE.AmbientLight(0xffffff,1.95));
  const sunlight = new THREE.DirectionalLight(0xfff0d2,2.2);
  sunlight.position.set(-3,3,6);
  terrain.add(sunlight);
  const point = ([x,y]) => new THREE.Vector2((x-267)/86,(409-y)/86);
  const contours = {};
  for (const [id, raw] of Object.entries(islands)) {
    const pts = raw.slice(0,-1).map(point);
    contours[id]=pts;
    const shape = new THREE.Shape(pts);
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{
      depth:.12, bevelEnabled:true, bevelSegments:2, steps:1, bevelSize:.018, bevelThickness:.025,
    }), [
      new THREE.MeshStandardMaterial({color:0xbcc6a3,roughness:1}),
      new THREE.MeshStandardMaterial({color:0x978977,roughness:.95}),
    ]);
    mesh.position.z=-.06;
    mapRoot.add(mesh);
    const outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map(p=>new THREE.Vector3(p.x,p.y,.09))),
      new THREE.LineBasicMaterial({color:0x546b5f}));
    mapRoot.add(outline);
  }
  const barCenters={};
  function sandbar(id) {
    let nearest = Infinity, start, end;
    for (const p of contours.main) for (const q of contours[id]) {
      const distance=p.distanceToSquared(q);
      if (distance<nearest) {nearest=distance;start=p;end=q;}
    }
    const direction=end.clone().sub(start);
    barCenters[id]=start.clone().lerp(end,.5);
    const normal=new THREE.Vector2(-direction.y,direction.x).normalize();
    const vertices=[], colors=[], indices=[];
    const columns=12, length=36, color=new THREE.Color();
    for(let i=0;i<=length;i++) {
      const t=i/length;
      for(let j=0;j<=columns;j++) {
        const across=j/columns*2-1;
        const width=.061+.075*Math.abs(t-.5)*2;
        const p=start.clone().lerp(end,t).addScaledVector(normal,across*width+.042*Math.sin(Math.PI*t));
        const grain=(Math.sin(i*7.41+j*23.6)*.5+.5);
        const z=-.162+.121*(1-Math.pow(Math.abs(across),1.65))+.009*Math.sin(t*12)*Math.sin(t*Math.PI);
        vertices.push(p.x,p.y,z);
        color.setRGB(.62+grain*.11,.49+grain*.09,.30+grain*.07);
        colors.push(color.r,color.g,color.b);
        if(i<length&&j<columns){
          const a=i*(columns+1)+j,b=a+columns+1;
          indices.push(a,b,a+1,b,b+1,a+1);
        }
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.88}));
    mapRoot.add(mesh);
  }
  sandbar('south');sandbar('north');
  // Distance from the published plan-view shoreline, in scene units.
  const segments=Object.values(contours).flatMap(pts=>pts.map((p,i)=>{
    const q=pts[(i+1)%pts.length],dx=q.x-p.x,dy=q.y-p.y;
    return [p.x,p.y,dx,dy,1/(dx*dx+dy*dy||1)];
  }));
  const cols=144,rows=192,field=new Uint8Array(cols*rows);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const px=(x+.5)/cols*6-3,py=(y+.5)/rows*8-4;
    let nearest=1;
    for(const [sx,sy,dx,dy,inv] of segments){
      const t=Math.max(0,Math.min(1,((px-sx)*dx+(py-sy)*dy)*inv));
      const ox=px-sx-t*dx,oy=py-sy-t*dy;
      nearest=Math.min(nearest,ox*ox+oy*oy);
    }
    field[y*cols+x]=Math.round(255*Math.sqrt(nearest));
  }
  const coastField=new THREE.DataTexture(field,cols,rows,THREE.RedFormat);
  coastField.magFilter=coastField.minFilter=THREE.LinearFilter;coastField.needsUpdate=true;
  const seaUniforms={level:{value:1},phase:{value:0},coastField:{value:coastField}};
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(42,42),new THREE.ShaderMaterial({
    uniforms:seaUniforms,
    vertexShader:'varying vec2 coordinate; void main(){coordinate=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:[
      'varying vec2 coordinate; uniform float level; uniform float phase;uniform sampler2D coastField;',
      'void main(){vec2 p=coordinate;float w=sin(p.y*23.+p.x*2.+sin(p.x*4.8)*.32+phase);',
      'float ripple=smoothstep(.85,1.,w)*(.25+.75*smoothstep(.1,1.,sin(p.x*9.+p.y*3.)));',
      'float glints=pow(max(0.,sin(p.y*58.+sin(p.x*18.)*.43+phase*1.31)),12.)*(.4+.6*sin(p.x*12.-phase)*.5);',
      'vec3 base=mix(vec3(.071,.188,.171),vec3(.045,.142,.164),level);',
      'float d=texture2D(coastField,p/vec2(6.,8.)+.5).r;',
      'float line=1.-smoothstep(.014,.058,abs(fract(d*9.-level*.25)-.5));',
      'float nearShore=1.-smoothstep(.05,.63,d);',
      'vec3 chart=base+nearShore*vec3(.045,.09,.065)+nearShore*line*vec3(.085,.115,.095);',
      'gl_FragColor=vec4(chart+ripple*.019+glints*.014,1.);',
      '#include <colorspace_fragment>',
      '}'
    ].join('\n'),
  }));
  sea.position.z=-.13;
  terrain.add(sea);
  const dotPos=point(harbor);
  const marker=new THREE.Mesh(new THREE.CircleGeometry(.047,24),new THREE.MeshBasicMaterial({color:0xb56946}));
  marker.position.set(dotPos.x,dotPos.y,.094);
  mapRoot.add(marker);

  const cinema=new THREE.Scene();
  const lens=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);
  lens.position.z=2;
  const texture=new THREE.VideoTexture(video);
  texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
  const wave={value:0},waterDistortion={value:0};
  material.onBeforeCompile=shader=>{
    shader.uniforms.storyWave=wave;shader.uniforms.storyWater=waterDistortion;
    shader.fragmentShader='uniform float storyWave; uniform float storyWater;\n'+shader.fragmentShader.replace('#include <map_fragment>',[
      '#ifdef USE_MAP','vec2 uv=vMapUv;',
      'float water=(1.-smoothstep(.22,.52,uv.y));',
      'uv.x+=.0009*storyWater*water*sin(uv.y*95.+storyWave);',
      'vec4 sampledDiffuseColor=texture2D(map,clamp(uv,.001,.999));',
      '#ifdef DECODE_VIDEO_TEXTURE','sampledDiffuseColor=sRGBTransferEOTF(sampledDiffuseColor);','#endif',
      'diffuseColor*=sampledDiffuseColor;','#endif'
    ].join('\n'));
  };
  const film=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
  cinema.add(film);
  let width=0,height=0,study=null;
  const mapLabels={north:point([258,248]),main:point([278,418]),south:point([194,570])};
  function resize() {
    const w=Math.max(1,Math.round(canvas.clientWidth)), h=Math.max(1,Math.round(canvas.clientHeight));
    if(w!==width||h!==height){
      width=w;height=h;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65,Math.sqrt(2100000/(w*h))));
      renderer.setSize(w,h,false);
    }
    return width/height;
  }
  function renderMap(key,time,progress,still=0) {
    const aspect=resize();
    const wide=key==='shoal' || key==='north';
    const approach=key==='shoal'?THREE.MathUtils.smoothstep(progress,.02,1):0;
    const northward=key==='north'?THREE.MathUtils.smoothstep(time,53,60.9):0;
    const toBeach=key==='north'?THREE.MathUtils.smoothstep(time,58.2,61.2):0;
    const portrait=aspect<.82;
    const size=Math.max(wide?2.0:2.75,(wide?1.3:1.65)/aspect)*(1-.47*approach-.22*toBeach)*(portrait?1.22:1);
    const offsetX=aspect>1.18?.27:0, offsetY=portrait?.17:aspect>1.18?.025:.2;
    camera.left=-size*aspect*(1+offsetX);camera.right=size*aspect*(1-offsetX);
    camera.top=size*(1-offsetY);camera.bottom=-size*(1+offsetY);
    viewTarget.set(key==='shoal'?-.24:0,key==='shoal'?-1.15:key==='north'?1.18:0,0);
    if(approach>0){
      viewTarget.x=THREE.MathUtils.lerp(viewTarget.x,barCenters.south.x,approach);
      viewTarget.y=THREE.MathUtils.lerp(viewTarget.y,barCenters.south.y,approach);
    }
    if(key==='north'){
      viewTarget.x=THREE.MathUtils.lerp(barCenters.north.x,mapLabels.north.x-.1,toBeach);
      viewTarget.y=THREE.MathUtils.lerp(.64,barCenters.north.y+.18,northward);
      viewTarget.y=THREE.MathUtils.lerp(viewTarget.y,mapLabels.north.y,toBeach);
    }
    camera.position.copy(viewTarget).add(new THREE.Vector3(-.35,-2.5,9));
    camera.up.set(0,1,0);camera.lookAt(viewTarget);camera.updateProjectionMatrix();
    const exposed = time>=68 ? 1-THREE.MathUtils.clamp((time-68)/3,0,1) :
      time>=31 ? THREE.MathUtils.clamp((time-31)/4,0,1) : .28;
    sea.position.z=.004-exposed*.14;
    seaUniforms.level.value=1-exposed;
    seaUniforms.phase.value=time*1.35+still*.46;
    mapRoot.rotation.z=0;
    renderer.render(terrain,camera);
    return Object.fromEntries(Object.entries(mapLabels).map(([name,v])=>{
      const ndc=new THREE.Vector3(v.x,v.y,.11).applyMatrix4(mapRoot.matrixWorld).project(camera);
      return [name,[(ndc.x+1)*50,(1-ndc.y)*50]];
    }));
  }
  function renderSurface(kind,progress,observation){
    const aspect=resize();
    if(!study)study=makeMaterialStudy(THREE);
    study.render(renderer,kind,progress,aspect,observation);
  }
  function renderVideo(time,key,still=0,look=null) {
    if (!video.videoWidth || video.readyState<2) return false;
    const aspect=resize(), filmAspect=video.videoWidth/video.videoHeight;
    const shore=['pebbles','beach','rock'].includes(key);
    const zoom=shore?1.045:1;
    film.scale.set(zoom*Math.max(1,filmAspect/aspect),zoom*Math.max(1,aspect/filmAspect),1);
    // Match the poster crop throughout the first dissolve, including portrait screens.
    const focusX=key==='wake'?(innerWidth<=800?.64:.56):key==='approach'?(innerWidth<=560?.42:.55):.5;
    film.position.x=(1-2*focusX)*(film.scale.x-1);
    film.position.y=key==='approach'||key==='wake'?.02*(film.scale.y-1):0;
    if(shore&&look){film.position.x-=.036*look.x;film.position.y+=.027*look.y;}
    wave.value=time*2.2+still*.72;
    waterDistortion.value=key==='approach'||key==='tide'||key==='pine'?1:0;
    texture.needsUpdate=true;
    renderer.render(cinema,lens);
    return true;
  }
  function dispose() {
    study?.dispose();
    for(const root of [terrain,cinema])root.traverse(obj=>{
      obj.geometry?.dispose();
      const materials=Array.isArray(obj.material)?obj.material:[obj.material];
      for(const item of materials)item?.dispose();
    });
    texture.dispose();
    coastField.dispose();
    renderer.dispose();
  }
  return {renderMap,renderSurface,renderVideo,dispose};
}
