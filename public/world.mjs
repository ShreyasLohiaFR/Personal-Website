import * as THREE from './vendor/three/three.module.min.js';
import { cameraAt, STATION_SPACING } from './timeline.mjs';

const canvas = document.querySelector('#world-canvas');
const backdrop = document.querySelector('.world');
const fallback = document.querySelector('.world-fallback');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const geometryCache = new Map();

function blockGeometry(w, h, d) {
  const key = [w, h, d].join('/');
  if (geometryCache.has(key)) return geometryCache.get(key);
  const r = Math.min(.075, w / 5, h / 5, d / 5);
  const x = w / 2 - r, y = d / 2 - r;
  const shape = new THREE.Shape();
  shape.moveTo(-x, -y); shape.lineTo(x, -y); shape.lineTo(x, y);
  shape.lineTo(-x, y); shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: h - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r,
    bevelSegments: 4, curveSegments: 4, steps: 1
  });
  geometry.translate(0, 0, -(h - 2 * r) / 2);
  geometry.rotateX(-Math.PI / 2);
  geometryCache.set(key, geometry);
  return geometry;
}

const materials = {
  graphite: new THREE.MeshStandardMaterial({color: 0x252a33, roughness: .62, metalness: .42}),
  carbon: new THREE.MeshStandardMaterial({color: 0x111720, roughness: .65, metalness: .15}),
  nickel: new THREE.MeshStandardMaterial({color: 0xb6bec9, roughness: .27, metalness: .88}),
  ceramic: new THREE.MeshStandardMaterial({color: 0xc5cbd0, roughness: .48, metalness: .18}),
  cobalt: new THREE.MeshStandardMaterial({color: 0x3154b2, roughness: .25, metalness: .62}),
  copper: new THREE.MeshStandardMaterial({color:0xc4a477,roughness:.34,metalness:.84}),
  pcb: new THREE.MeshStandardMaterial({color:0x16252c,roughness:.72,metalness:.12}),
  route: new THREE.MeshBasicMaterial({color: 0x759bff}),
  white: new THREE.MeshBasicMaterial({color: 0xe4e9ef}),
  screen: new THREE.MeshBasicMaterial({color: 0x202a3d})
};

// Directional machining marks on metal, generated locally with no extra download.
function brushedSurface() {
  const width=128,height=128,data=new Uint8Array(width*height*4);
  let seed=1049;
  for(let y=0;y<height;y++){
    seed=(seed*1664525+1013904223)>>>0;
    const grain=(seed/4294967296-.5)*36;
    for(let x=0;x<width;x++){
      const i=(y*width+x)*4;
      data[i]=data[i+1]=data[i+2]=Math.round(88+grain+5*Math.sin(x*.22+y*.11));
      data[i+3]=255;
    }
  }
  const texture=new THREE.DataTexture(data,width,height);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(2,5);texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}
materials.nickel.roughnessMap=brushedSurface();
materials.nickel.roughness=.83;
materials.nickel.anisotropy=.58;
materials.nickel.anisotropyRotation=Math.PI/2;

function batch(parent, geometry, material, points) {
  const mesh=new THREE.InstancedMesh(geometry,material,points.length);
  const matrix=new THREE.Matrix4();
  points.forEach(([x,y,z],i)=>{matrix.makeTranslation(x,y,z);mesh.setMatrixAt(i,matrix);});
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();parent.add(mesh);
}
function box(parent, x, y, z, w, h, d, material, bevel = true) {
  const geometry = bevel ? blockGeometry(w, h, d) : new THREE.BoxGeometry(w,h,d);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function strip(parent, points, width = .034, material = materials.route) {
  const vectors = points.map(p => new THREE.Vector3(...p));
  for (let i = 1; i < vectors.length; i++) {
    const from = vectors[i - 1], to = vectors[i];
    const length = from.distanceTo(to);
    const segment = new THREE.Mesh(new THREE.BoxGeometry(width, width, length + width), material);
    segment.position.copy(from).lerp(to, .5);
    segment.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), to.clone().sub(from).normalize());
    parent.add(segment);
  }
  const path = new THREE.CurvePath();
  for (let i = 1; i < vectors.length; i++) path.add(new THREE.LineCurve3(vectors[i-1],vectors[i]));
  return path;
}

function studio(renderer) {
  const width=256,height=128;
  const pixels=new Float32Array(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const u=x/width,v=y/height;
    const key=Math.exp(-Math.pow((u-.22)/.12,8)-Math.pow((v-.30)/.22,8));
    const fill=Math.exp(-Math.pow((u-.75)/.09,8)-Math.pow((v-.35)/.27,8));
    const top=Math.exp(-Math.pow((v-.12)/.075,4));
    const i=(y*width+x)*4;
    // HDR panels provide physically meaningful highlights above display white.
    pixels[i]=.09+key*4.4+fill*.65+top*1.65;
    pixels[i+1]=.11+key*4.2+fill*.9+top*1.7;
    pixels[i+2]=.15+key*3.95+fill*1.4+top*1.82;
    pixels[i+3]=1;
  }
  const texture=new THREE.DataTexture(pixels,width,height,THREE.RGBAFormat,THREE.FloatType);
  texture.mapping=THREE.EquirectangularReflectionMapping;
  texture.colorSpace=THREE.LinearSRGBColorSpace;
  texture.needsUpdate=true;
  const pmrem=new THREE.PMREMGenerator(renderer);
  const target=pmrem.fromEquirectangular(texture);
  pmrem.dispose();texture.dispose();
  return target;
}

// Continuous gallery structure: a single floor, channel and set of architectural ribs.
function gallery(scene) {
  const terrain = new THREE.PlaneGeometry(54, 146, 100, 220);
  terrain.rotateX(-Math.PI/2);
  terrain.translate(0,-.12,-45);
  const position=terrain.attributes.position;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i);
    const edge=Math.max(0,Math.abs(x)-5.3);
    const ridge=(.42*Math.sin(z*.28+x*.72)+.18*Math.sin(z*.77-x*1.38)+.10*Math.sin(z*1.7+x*3.2));
    position.setY(i,-.12+Math.min(edge*.27,3.8)*(1.15+ridge));
  }
  terrain.computeVertexNormals();
  const stone=new THREE.MeshStandardMaterial({color:0x202631,roughness:.91,metalness:.09});
  scene.add(new THREE.Mesh(terrain,stone));
  // A fine single ribbon is the only guiding line through the landscape.
  const points=[];
  for(let i=0;i<=120;i++){
    const z=12-i;
    points.push(new THREE.Vector3(.50*Math.sin(z*.11),.035,z));
  }
  const path=new THREE.CatmullRomCurve3(points);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(path,160,.022,6,false),materials.route));
}

const contactShade = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { opacity: {value: .48} },
  vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: 'varying vec2 vUv; uniform float opacity; void main(){vec2 p=abs(vUv-.5)*2.;float a=1.-smoothstep(.46,1.,max(p.x,p.y));gl_FragColor=vec4(.015,.02,.03,opacity*a);}'
});
function pedestal(parent, width, depth) {
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(width+2.2,depth+2.2),contactShade);
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=-.10;
  parent.add(shadow);
  box(parent,0,.19,0,width+.26,.27,depth+.26,materials.carbon);
  box(parent,0,.38,0,width,.13,depth,materials.graphite);
  box(parent,0,.457,0,width-.12,.04,depth-.12,materials.graphite);
  for(const x of [-width/2+.20,width/2-.20])for(const z of [-depth/2+.20,depth/2-.20]){
    const screw=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.012,12),materials.nickel);
    screw.position.set(x,.484,z);parent.add(screw);
  }
}

function portal(parent, x,y,z,w,h,depth,mat) {
  const t=.23;
  box(parent,x-w/2,y+h/2,z,t,h,depth,mat);
  box(parent,x+w/2,y+h/2,z,t,h,depth,mat);
  box(parent,x,y+h,z,w+t,t,depth,mat);
  box(parent,x,y,z,w+t,t,depth,mat);
}

function arrival(group) {
  pedestal(group,4.4,3.15);
  // A folded, continuous ribbon with a machined rectangular cross-section.
  const curve = new THREE.CatmullRomCurve3([
    [-1.65,.57,.92],[-1.55,1.45,.55],[-1.08,2.65,-.18],
    [.1,3.85,-.54],[1.45,3.45,-.22],[1.72,2.24,.52],
    [.72,1.68,.8],[-.62,1.83,.1],[-1.16,2.75,-.64],
    [.17,3.08,-1.12],[1.47,2.48,-.92],[1.63,.57,-.78]
  ].map(p=>new THREE.Vector3(...p)));
  const frames=curve.computeFrenetFrames(160,false);
  const profile=[[-.28,-.09],[-.23,-.14],[.23,-.14],[.28,-.09],[.28,.09],[.23,.14],[-.23,.14],[-.28,.09]];
  const positions=[],indices=[],accent=[];
  for(let i=0;i<=160;i++){
    const center=curve.getPointAt(i/160);
    for(const [x,y] of profile){
      const p=center.clone().addScaledVector(frames.normals[i],x).addScaledVector(frames.binormals[i],y);
      positions.push(p.x,p.y,p.z);
    }
  }
  for(let i=0;i<160;i++)for(let j=0;j<8;j++){
    const a=i*8+j,b=i*8+(j+1)%8,c=b+8,d=a+8;
    (j===3?accent:indices).push(a,b,d,b,c,d);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices.concat(accent));
  geometry.addGroup(0,indices.length,0);
  geometry.addGroup(indices.length,accent.length,1);
  geometry.computeVertexNormals();
  const metal=materials.nickel.clone();metal.side=THREE.DoubleSide;
  const edge=materials.cobalt.clone();edge.side=THREE.DoubleSide;
  group.add(new THREE.Mesh(geometry,[metal,edge]));
  for(const [x,z] of [[-1.65,.92],[1.63,-.78]])box(group,x,.54,z,.8,.16,.55,materials.carbon);
  strip(group,[[-2,.48,1.35],[0,.48,1.35],[0,.48,-1.4],[1.7,.48,-1.4]],.034);
  box(group,-1.78,.53,1.1,.2,.08,.38,materials.cobalt);
}

function connection(group) {
  // A fork in the gallery floor leads toward two different engineering paths.
  const surface=materials.graphite;
  box(group,0,.13,-.2,4.9,.20,3.9,surface);
  const branches=[
    [[0,.26,1.8],[0,.26,.35],[-1.4,.26,.35],[-1.4,.26,-1.5]],
    [[0,.26,.35],[1.4,.26,.35],[1.4,.26,-1.5]]
  ];
  branches.forEach(points=>strip(group,points,.045));
  // Low-profile layered compute assembly.
  for(let i=0;i<4;i++){
    box(group,-1.4,.43+i*.23,-.74,1.65,.19,1.55,materials.nickel);
    box(group,-1.4,.32+i*.23,-.74,1.58,.035,1.48,materials.carbon);
  }
  box(group,-1.4,1.26,-.74,1.48,.075,1.4,materials.cobalt);
  batch(group,new THREE.BoxGeometry(.035,.06,.07),materials.copper,
    Array.from({length:14},(_,i)=>[-2.05+i*.10,.45,.045]));
  // A thin dimensional interface, deliberately distinct from the server assembly.
  const panel=new THREE.Group();
  panel.position.set(1.35,1.32,-.65);
  panel.rotation.y=-.20;
  box(panel,0,0,0,1.86,2.0,.12,materials.nickel);
  box(panel,0,0,.072,1.73,1.87,.025,materials.carbon);
  box(panel,-.56,.66,.092,.37,.11,.015,materials.route,false);
  box(panel,.16,.42,.092,1.03,.035,.015,materials.ceramic,false);
  for(let i=0;i<6;i++){
    const h=.17+[.21,.08,.38,.18,.46,.32][i];
    box(panel,-.63+i*.25,-.54+h/2,.092,.15,h,.022,materials.cobalt,false);
  }
  group.add(panel);
  box(group,1.35,.35,-.65,1.5,.16,1.1,materials.graphite);
}

function nexus(group) {
  pedestal(group,5.15,3.75);
  box(group,0,.50,0,4.8,.09,3.42,materials.pcb);
  const contacts=[];
  for(let i=0;i<40;i++) contacts.push([-2.26,.562,-1.47+i*.075],[2.26,.562,-1.47+i*.075]);
  batch(group,new THREE.BoxGeometry(.12,.024,.041),materials.copper,contacts);
  const vias=[];
  for(let i=0;i<16;i++) for(const z of [-1.53,1.53]) vias.push([-1.8+i*.24,.561,z]);
  batch(group,new THREE.CylinderGeometry(.025,.025,.012,12),materials.nickel,vias);
  const queue=[-.75,-.25], input=[-1.88,.95], workers=[[1.2,-1.05],[1.2,.65]], result=[-.65,1.25];
  const routes=[
    [[input[0],.51,input[1]],[input[0],.51,queue[1]],[queue[0],.51,queue[1]]],
    [[queue[0],.51,queue[1]],[.28,.51,queue[1]],[.28,.51,-1.05],[1.2,.51,-1.05]],
    [[queue[0],.51,queue[1]],[.28,.51,queue[1]],[.28,.51,.65],[1.2,.51,.65]],
    [[1.2,.51,-1.05],[2.08,.51,-1.05],[2.08,.51,1.25],[result[0],.51,1.25]],
    [[1.2,.51,.65],[2.08,.51,.65],[2.08,.51,1.25],[result[0],.51,1.25]]
  ];
  const packets=[];
  for(const path of routes) {
    const route=strip(group,path,.038);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(.075,10,8), materials.white);
    group.add(mesh); packets.push({mesh,route});
  }
  box(group,input[0],.73,input[1],.77,.45,.75,materials.nickel);
  box(group,input[0],1.01,input[1],.64,.13,.64,materials.cobalt);
  for(let i=0;i<4;i++){
    box(group,queue[0],.68+i*.22,queue[1],1.33,.145,1.24,i===3?materials.cobalt:materials.nickel);
    box(group,queue[0],.59+i*.22,queue[1],1.28,.035,1.19,materials.carbon);
  }
  for (const [x,z] of workers) {
    box(group,x,.66,z,1.32,.32,1.14,materials.nickel);
    box(group,x,.97,z,1.18,.24,1.03,materials.graphite);
    const fins=Array.from({length:13},(_,i)=>[x-.48+i*.08,1.265,z]);
    batch(group,blockGeometry(.042,.37,.93),materials.nickel,fins);
    box(group,x,1.455,z,.98,.028,.96,materials.graphite);
    const ports=Array.from({length:7},(_,i)=>[x-.39+i*.13,.75,z+.58]);
    batch(group,new THREE.BoxGeometry(.065,.07,.03),materials.copper,ports);
    box(group,x,1.01,z+.59,.62,.075,.05,materials.route);
  }
  for(let i=0;i<3;i++) box(group,result[0],.63+i*.15,result[1],1.25,.11,.66,materials.nickel);
  return packets;
}

function fintrack(group, onTexture) {
  pedestal(group,4.9,3.0);
  const display = new THREE.Group();
  display.position.set(0,2.12,-.35);
  display.rotation.y = .04;
  box(display,0,0,0,4.65,2.98,.12,materials.nickel);
  box(display,0,0,.072,4.59,2.92,.028,materials.carbon);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(4.5,2.81), materials.screen.clone());
  screen.position.z=.092;
  display.add(screen);
  group.add(display);
  box(group,0,.87,-.35,.2,.78,.26,materials.nickel);
  box(group,0,.54,-.35,1.7,.10,1.1,materials.nickel);
  strip(group,[[-2.18,.49,1.1],[-1.1,.49,1.1],[-1.1,.49,-.35],[0,.49,-.35]],.037);
  // The actual repository screenshot is used as the display's texture.
  new THREE.TextureLoader().load('images/fintrack-landing.png', texture=>{
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=2;
    screen.material.map=texture;
    screen.material.color.set(0xffffff);
    screen.material.toneMapped=false;
    screen.material.needsUpdate=true;
    onTexture();
  },undefined,()=>{ /* A failed image leaves a simple monitor; case-study text remains available. */ });
}

function background(group) {
  // A layered architectural section: foundations beneath progressively smaller assemblies.
  const layers=[
    {w:4.6,d:3.35,y:.25,mat:materials.graphite},
    {w:4.1,d:2.95,y:.77,mat:materials.nickel},
    {w:3.55,d:2.55,y:1.35,mat:materials.pcb},
    {w:2.75,d:2.0,y:1.94,mat:materials.nickel},
    {w:1.65,d:1.42,y:2.53,mat:materials.cobalt}
  ];
  for(const layer of layers){
    box(group,0,layer.y,0,layer.w,.19,layer.d,layer.mat);
    const supports=[];
    for(const x of [-layer.w/2+.16,layer.w/2-.16])
      for(const z of [-layer.d/2+.16,layer.d/2-.16])
        supports.push([x,layer.y-.19,z]);
    batch(group,new THREE.CylinderGeometry(.055,.055,.23,12),materials.graphite,supports);
  }
  for(let i=0;i<3;i++){
    strip(group,[[-1.4+i*.24,1.46,.92],[-1.4+i*.24,1.46,.1],[.95,1.46,.1]],.024,materials.copper);
  }
  box(group,0,2.67,0,1.15,.08,1.02,materials.nickel);
}

function contact(group) {
  // A walk-through threshold integrated into the floor rather than another exhibit stand.
  const opening=4.1;
  portal(group,0,.06,-.8,opening,4.25,.46,materials.nickel);
  portal(group,0,.10,-1.06,opening-.45,3.95,.12,materials.cobalt);
  box(group,0,.08,.25,4.45,.12,4.8,materials.graphite);
  strip(group,[[0,.16,2.5],[0,.16,-2.2]],.07);
  for(const side of [-1,1]){
    box(group,side*1.98,.18,.15,.14,.14,4.4,materials.carbon);
    box(group,side*1.86,.25,-.75,.04,.04,2.55,materials.route);
  }
}

function mount() {
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'});
  renderer.setClearColor(0x101216);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background=new THREE.Color(0x101216);
  scene.fog=new THREE.FogExp2(0x101216,.055);
  const environment=studio(renderer);
  scene.environment=environment.texture;
  scene.environmentIntensity=.85;
  scene.add(new THREE.HemisphereLight(0xdbe5ff,0x242833,.75));
  const light=new THREE.DirectionalLight(0xffe9d2,2.45);
  light.position.set(-4,8,6);
  scene.add(light,light.target);
  const rim=new THREE.DirectionalLight(0x9db4f5,1.05);
  rim.position.set(6,4,-6);
  scene.add(rim,rim.target);
  gallery(scene);

  const groups=[];
  let packetMeshes=[];
  let frame=0, last=0, elapsed=0, progress=0, desired=0, dirty=true, lost=false;
  let enabled=!reduced.matches && !document.body.classList.contains('static');
  let px=0,py=0,ox=0,oy=0;
  const camera=new THREE.PerspectiveCamera(47,1,.1,55);
  let resolution=1;
  let firstDraw=true;
  const makers=[arrival,connection,nexus,fintrack,background,contact];
  makers.forEach((make,i)=>{
    const group=new THREE.Group();
    group.position.set(i===3?-2.65:2.65,.13,-i*STATION_SPACING);
    scene.add(group);
    groups.push(group);
    if(i===2) packetMeshes=make(group);
    else make(group,()=>{dirty=true;requestFrame();});
    if(i===0)group.scale.setScalar(1.18);
    // Station geometry shares the ground rather than a surrounding frame.
  });

  function draw() {
    const mobile=innerWidth<=760;
    const pose=cameraAt(progress,mobile);
    camera.position.set(pose.camera[0]+ox*.3,pose.camera[1]+oy*.15,pose.camera[2]);
    camera.lookAt(pose.target[0],pose.target[1],pose.target[2]);
    const stationZ=-progress*STATION_SPACING;
    light.position.set(-3.5,7,stationZ+3.5);
    light.target.position.set(1.8,1,stationZ);
    rim.position.set(5,4,stationZ-4);
    rim.target.position.set(1.5,1.8,stationZ);
    const current=Math.round(progress);
    groups.forEach((group,i)=>{
      group.visible=Math.abs(i-current)<=1;
      // Modest object-specific reframing as the camera approaches each exhibit.
      const approach=Math.max(0,1-Math.abs(progress-i));
      if(i===0) group.rotation.y=(1-approach)*-.16;
      if(i===1) group.rotation.y=(1-approach)*.16;
      if(i===3) group.rotation.y=(1-approach)*-.12;
    });
    packetMeshes.forEach(({mesh,route},i)=>{
      mesh.position.copy(route.getPointAt((elapsed*.19+i*.19)%1));
      mesh.position.y+=.055;
    });
    renderer.render(scene,camera);
    if(firstDraw){firstDraw=false;canvas.hidden=false;fallback.hidden=true;}
    backdrop.dataset.position=progress.toFixed(3);
    backdrop.dataset.drawCalls=String(renderer.info.render.calls);
    dirty=false;
  }

  function resize() {
    if(lost) return;
    const {width,height}=backdrop.getBoundingClientRect();
    const pixelBudget=width<=760?1050000:5200000;
    resolution=Math.min(devicePixelRatio||1,width<=760?1.45:2,Math.sqrt(pixelBudget/Math.max(1,width*height)));
    renderer.setPixelRatio(resolution);
    renderer.setSize(width,height,false);
    camera.aspect=width/Math.max(height,1);
    camera.fov=width<=760?39:47;
    camera.updateProjectionMatrix();
    dirty=true; requestFrame();
  }

  function requestFrame() {
    if(!frame && enabled && !document.hidden && !lost) frame=requestAnimationFrame(tick);
  }

  let slowFrames=0;
  function tick(now) {
    frame=0;
    if(!enabled||document.hidden||lost){last=0;return;}
    const dt=last?Math.min((now-last)/1000,.1):0;
    last=now;
    elapsed+=dt;
    // Software-rendered and lower-power devices should not sustain excessive pixel work.
    if(dt>.045) slowFrames++; else slowFrames=Math.max(0,slowFrames-1);
    if(slowFrames>24 && resolution>.78){
      resolution=Math.max(.75,resolution*.78);
      renderer.setPixelRatio(resolution); renderer.setSize(backdrop.clientWidth,backdrop.clientHeight,false);
      slowFrames=0; dirty=true;
    }
    const delta=desired-progress;
    const ease=1-Math.exp(-Math.max(dt,.016)*10);
    progress+=delta*ease;
    if(Math.abs(delta)<.001) progress=desired;
    ox+=(px-ox)*ease; oy+=(py-oy)*ease;
    if(dirty||Math.abs(delta)>.001||Math.abs(px-ox)>.01||Math.abs(py-oy)>.01||Math.round(progress)===2) draw();
    // Outside the queue station, stop drawing once the camera has settled.
    if(Math.abs(desired-progress)>.001||Math.abs(px-ox)>.01||Math.abs(py-oy)>.01||Math.round(progress)===2) requestFrame();
    else last=0;
  }

  function setMotion(value) {
    enabled=!!value&&!lost;
    canvas.hidden=!enabled || firstDraw;
    fallback.hidden=enabled && !firstDraw;
    if(!enabled){cancelAnimationFrame(frame);frame=last=0;return;}
    dirty=true; requestFrame();
  }

  addEventListener('resize',resize);
  document.addEventListener('path:scroll',event=>{desired=event.detail;dirty=true;requestFrame();});
  document.addEventListener('path:motion',event=>setMotion(event.detail));
  document.addEventListener('visibilitychange',()=>{last=0;dirty=true;requestFrame();});
  addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'||!enabled) return;
    px=event.clientX/Math.max(innerWidth,1)-.5;
    py=event.clientY/Math.max(innerHeight,1)-.5;
    requestFrame();
  },{passive:true});
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();lost=true;setMotion(false);
    backdrop.dataset.renderer='fallback';
    document.dispatchEvent(new Event('path:fallback'));
  });
  resize();
  backdrop.dataset.renderer='webgl';
  setMotion(enabled);
  document.dispatchEvent(new Event('path:ready'));
}

try {
  mount();
} catch(error) {
  console.warn('3D environment unavailable; using the accessible overview.',error);
  canvas.hidden=true;
  fallback.hidden=false;
  backdrop.dataset.renderer='fallback';
  document.dispatchEvent(new Event('path:fallback'));
}
