import * as THREE from './vendor/three/three.module.min.js';
import { cameraAt, formAt, lightingAt, scrollPresentation, sameShadowState, turbinePresence, smoothScrollProgress } from './timeline.mjs';
import { sampleScrollProgress } from './journey.mjs';
import { createInspector } from './inspect.mjs';
import { signalPoints, signalVisibility, signalModes, markDepth } from './signal.mjs';
import { createCinema, createAtmosphericDust } from './cinema.mjs';
import { createFoundry, buildFoundryGeometry } from './foundry.mjs';
import { chromaAt, applyChroma, contactColors, perceptualMix } from './chroma.mjs';
import { createParticleFlow } from './particle-flow.mjs';
import { batchRigidMeshes } from './mesh-batch.mjs';
import { studioPixels, atmospherePixels } from './environment-pixels.mjs';
import { createKineticInstrumentation } from './kinetic.mjs';
import { buildTransmission, buildCoolingFan } from './mechanisms.mjs';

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
  nickel: new THREE.MeshPhysicalMaterial({color: 0xb6bec9, roughness: .27, metalness: .88}),
  ceramic: new THREE.MeshStandardMaterial({color: 0xc5cbd0, roughness: .48, metalness: .18}),
  cobalt: new THREE.MeshStandardMaterial({color: 0x345766, roughness: .25, metalness: .62}),
  copper: new THREE.MeshStandardMaterial({color:0xc7a27c,roughness:.34,metalness:.84}),
  pcb: new THREE.MeshStandardMaterial({color:0x16252c,roughness:.72,metalness:.12}),
  route: new THREE.MeshBasicMaterial({color: 0x85bdcd}),
  white: new THREE.MeshBasicMaterial({color: 0xe4e9ef}),
  screen: new THREE.MeshBasicMaterial({color: 0x23333c})
};

// Directional machining marks on metal, generated locally with no extra download.
function brushedSurface() {
  const width=256,height=512,data=new Uint8Array(width*height*4);
  let seed=1049;
  for(let y=0;y<height;y++){
    seed=(seed*1664525+1013904223)>>>0;
    const grain=(seed/4294967296-.5)*36;
    for(let x=0;x<width;x++){
      const i=(y*width+x)*4;
      data[i]=data[i+1]=data[i+2]=Math.round(116+grain*.72+9*Math.sin(x*.22+y*.11));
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
materials.nickel.roughness=.76;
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
  // Identical route prisms and transforms, submitted as one instanced draw.
  const segments=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,vectors.length-1);
  const node=new THREE.Object3D(),axis=new THREE.Vector3(0,0,1),direction=new THREE.Vector3();
  for (let i = 1; i < vectors.length; i++) {
    const from=vectors[i-1],to=vectors[i];
    node.position.copy(from).lerp(to,.5);
    node.quaternion.setFromUnitVectors(axis,direction.subVectors(to,from).normalize());
    node.scale.set(width,width,from.distanceTo(to)+width);
    node.updateMatrix();segments.setMatrixAt(i-1,node.matrix);
  }
  segments.instanceMatrix.needsUpdate=true;segments.computeBoundingSphere();parent.add(segments);
  const path = new THREE.CurvePath();
  for (let i = 1; i < vectors.length; i++) path.add(new THREE.LineCurve3(vectors[i-1],vectors[i]));
  return path;
}

// Reflective-product lighting: the metal sees softboxes and dark cards,
// not a uniform blue ambient field. Use rounded panel edges and a wrap-safe
// equirectangular distance so the highlights stay continuous as the core turns.
function buildEnvironment(){
  // Worker startup is optional: browsers with blocked workers retain the
  // exact same textures through a deterministic synchronous fallback.
  return new Promise(resolve=>{
    let worker,timer,done=false;
    const finish=value=>{
      if(done)return;done=true;
      clearTimeout(timer);worker?.terminate();
      resolve(value);
    };
    const fallback=()=>finish({studio:studioPixels(),sky:atmospherePixels(),mode:'main'});
    try{
      worker=new Worker(new URL('./environment.worker.mjs',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{if(data.error)fallback();else finish({...data,mode:'worker'});};
      worker.onerror=fallback;
      timer=setTimeout(fallback,12000);
      worker.postMessage('build');
    }catch{fallback();}
  });
}
function prepareFoundry(scanned){
 return new Promise(resolve=>{
   let worker,timer,done=false;
   const finish=value=>{if(done)return;done=true;clearTimeout(timer);worker?.terminate();resolve(value);};
   const fallback=()=>{if(!done)finish({geometry:buildFoundryGeometry(THREE,scanned),mode:'main'});};
   try{
     worker=new Worker(new URL('./foundry.worker.mjs',import.meta.url),{type:'module'});
     worker.onmessage=({data})=>{if(data.error)fallback();else finish({geometry:data.geometry,mode:'worker'});};
     worker.onerror=fallback;timer=setTimeout(fallback,20000);
     worker.postMessage({scanned});
   }catch{fallback();}
 });
}
function studio(renderer,{pixels,width,height}) {
  const texture=new THREE.DataTexture(pixels,width,height,THREE.RGBAFormat,THREE.FloatType);
  texture.mapping=THREE.EquirectangularReflectionMapping;
  texture.colorSpace=THREE.LinearSRGBColorSpace;texture.needsUpdate=true;
  const pmrem=new THREE.PMREMGenerator(renderer);
  const target=pmrem.fromEquirectangular(texture);pmrem.dispose();texture.dispose();
  return target;
}

/* All six shots share this assembly and the same terrain. The sculpture is a
   conceptual computational core, not a literal depiction of either application. */
function surfaceTexture() {
  const size=512,data=new Uint8Array(size*size*4);
  let seed=7321;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    seed=(1664525*seed+1013904223)>>>0;
    const n=seed/4294967296;
    const wave=Math.sin(x*.047+y*.031)*.12+Math.sin(y*.43)*.06;
    const value=Math.round(130+50*(n-.5)+70*wave);
    const i=(y*size+x)*4;
    data[i]=data[i+1]=data[i+2]=value;data[i+3]=255;
  }
  const t=new THREE.DataTexture(data,size,size);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3);
  t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;
  t.magFilter=THREE.LinearFilter;t.needsUpdate=true;
  return t;
}
const micro=surfaceTexture();
materials.nickel.bumpMap=micro;materials.nickel.bumpScale=.004;
const ceramic=new THREE.MeshPhysicalMaterial({color:0xadb6b9,roughness:.54,metalness:.04,clearcoat:.18,clearcoatRoughness:.42,bumpMap:micro,bumpScale:.003});
const vaneMetal=new THREE.MeshPhysicalMaterial({color:0x85919f,metalness:.94,roughness:.36,anisotropy:.53,clearcoat:.06,clearcoatRoughness:.38,bumpMap:micro,bumpScale:.002});
const frameMetal=new THREE.MeshPhysicalMaterial({color:0x4b5561,metalness:.82,roughness:.42,clearcoat:.14});
const inscribedMetal=new THREE.MeshStandardMaterial({color:0x535b67,metalness:.75,roughness:.44});
const dark=new THREE.MeshStandardMaterial({color:0x171d26,metalness:.55,roughness:.38,bumpMap:micro,bumpScale:.018});
const anodized=new THREE.MeshPhysicalMaterial({color:0x315c70,metalness:.78,roughness:.32,clearcoat:.4});
const glow=new THREE.MeshStandardMaterial({color:0xb9dce8,emissive:0x4799b1,emissiveIntensity:1.25,roughness:.45,metalness:.12});
function ring(parent, radius, tube, z, material) {
  // Fine trim needs fewer cross-section segments than the load-bearing rings.
  const mesh=new THREE.Mesh(new THREE.TorusGeometry(radius,tube,tube<.025?8:12,radius<.8?96:160),material);
  mesh.position.z=z;parent.add(mesh);return mesh;
}
function profileRing(parent, points, z, material) {
  const geometry=new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),192);
  geometry.rotateX(Math.PI/2);
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.z=z;parent.add(mesh);return mesh;
}
function radial(parent, count, radius, geometry, material, z, tilt=0) {
  const mesh=new THREE.InstancedMesh(geometry,material,count);
  const node=new THREE.Object3D();
  for(let i=0;i<count;i++){
    const a=i*Math.PI*2/count;
    node.position.set(radius*Math.cos(a),radius*Math.sin(a),z);
    node.rotation.set(0,tilt,a);
    node.updateMatrix();mesh.setMatrixAt(i,node.matrix);
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();parent.add(mesh);
}
function sweptVane() {
  const positions=[],uv=[],indices=[],spans=16,sides=14;
  for(let i=0;i<=spans;i++){
    const u=i/spans, radius=.65+.91*u, sweep=.24*u*u;
    const width=.033+.046*u, depth=.042+.025*Math.sin(Math.PI*u);
    const twist=.70-.38*u;
    for(let j=0;j<sides;j++){
      const a=j*2*Math.PI/sides;
      const y=width*Math.cos(a),z=depth*Math.sin(a);
      positions.push(radius-1.10,sweep+y*Math.cos(twist)-z*Math.sin(twist),z*Math.cos(twist)+y*Math.sin(twist));
      uv.push(u,j/sides);
    }
  }
  for(let i=0;i<spans;i++)for(let j=0;j<sides;j++){
    const a=i*sides+j,b=i*sides+(j+1)%sides,c=a+sides,d=b+sides;
    indices.push(a,b,c,b,d,c);
  }
  // Close both ends with a fan; the hub and shroud hide the mounting faces.
  for(let j=1;j<sides-1;j++)indices.push(0,j+1,j,spans*sides,spans*sides+j,spans*sides+j+1);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}
function ceramicSector(){
  const shape=new THREE.Shape(),half=Math.PI/12-.019;
  shape.absarc(0,0,2.17,-half,half,false);
  shape.lineTo(1.87*Math.cos(half),1.87*Math.sin(half));
  shape.absarc(0,0,1.87,half,-half,true);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape,{depth:.027,bevelEnabled:true,bevelThickness:.009,bevelSize:.008,bevelSegments:2,curveSegments:20});
}
// A recessed six-sided drive is an actual hole in the fastener head, not a
// painted bar. The bevel catches the same studio highlights as the housing.
function socketHead(radius=.045, depth=.025) {
  const shape=new THREE.Shape(),hole=new THREE.Path();
  shape.absarc(0,0,radius,0,Math.PI*2,false);
  for(let i=0;i<6;i++){
    const a=-i*Math.PI/3+Math.PI/6,x=radius*.48*Math.cos(a),y=radius*.48*Math.sin(a);
    if(i===0)hole.moveTo(x,y);else hole.lineTo(x,y);
  }
  hole.closePath();shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:3,bevelSize:radius*.075,bevelThickness:radius*.075,curveSegments:24});
}
function buildCore() {
  const root=new THREE.Group(), rear=new THREE.Group(), rotor=new THREE.Group(), face=new THREE.Group(), hub=new THREE.Group(), optics=new THREE.Group(), cradle=new THREE.Group();
  root.add(rear,rotor,face,cradle);rotor.add(hub);face.add(optics);
  // A segmented suspension frame changes the silhouette and provides a real
  // structural connection between the housing and the surrounding stage.
  const arcLength=1.02;
  for(let i=0;i<3;i++){
    const angle=i*Math.PI*2/3+.33;
    const rail=new THREE.Mesh(new THREE.TorusGeometry(2.40,.073,12,64,arcLength),frameMetal);
    rail.rotation.z=angle;rail.position.z=-.14;cradle.add(rail);
    const edge=new THREE.Mesh(new THREE.TorusGeometry(2.42,.014,8,64,arcLength),materials.nickel);
    edge.rotation.z=angle;edge.position.z=-.078;cradle.add(edge);
    for(const theta of [angle+.065,angle+arcLength-.065]){
      const link=new THREE.Mesh(blockGeometry(.24,.115,.16),frameMetal);
      link.position.set(2.31*Math.cos(theta),2.31*Math.sin(theta),-.14);link.rotation.z=theta;cradle.add(link);
    }
  }
  // The chamfered housing has an actual hollow section and stepped machining.
  profileRing(rear,[[1.63,-.36],[2.18,-.36],[2.30,-.24],[2.30,.20],[2.17,.33],[1.63,.33],[1.58,.27],[1.58,-.28],[1.63,-.36]],0,dark);
  profileRing(rear,[[2.09,-.21],[2.26,-.20],[2.31,-.12],[2.31,.03],[2.27,.10],[2.09,.10],[2.09,-.21]],0,materials.nickel);
  for(const z of [-.22,-.08,.08,.23])ring(rear,2.28,.014,z,materials.nickel);
  radial(rear,96,2.16,new THREE.BoxGeometry(.20,.038,.29),dark,.13,.14);
  // Recessed ventilation slots and mounting sockets break up the machined sidewall.
  radial(rear,48,2.315,new THREE.BoxGeometry(.06,.026,.10),materials.carbon,-.11);
  radial(rear,24,2.285,new THREE.CylinderGeometry(.034,.034,.032,12).rotateX(Math.PI/2),materials.nickel,-.235);
  ring(rear,2.303,.011,-.025,materials.copper);
  // Ceramic sectors, recessed seams, fasteners and a continuous optical track.
  profileRing(face,[[1.68,-.09],[2.23,-.09],[2.29,-.03],[2.29,.04],[2.23,.11],[1.68,.11],[1.64,.06],[1.64,-.04],[1.68,-.09]],0,dark);
  radial(face,12,0,ceramicSector(),ceramic,.116);
  ring(face,2.19,.024,.125,materials.nickel);
  ring(face,2.24,.012,.107,dark);
  ring(face,1.92,.008,.118,materials.nickel);
  // Fine calibration marks are individual pieces in one instanced draw.
  radial(face,72,2.035,new THREE.BoxGeometry(.036,.006,.004),inscribedMetal,.157);
  // Subtle inlaid scale and alternating witness marks: actual machined pieces,
  // instanced so fine craftsmanship does not add dozens of draw submissions.
  radial(face,144,1.973,new THREE.BoxGeometry(.016,.004,.0028),inscribedMetal,.157,.012);
  radial(face,12,2.145,new THREE.BoxGeometry(.024,.030,.004),materials.copper,.164,.13);
  // An optical track is a separate physical subassembly, with its own couplers.
  profileRing(optics,[[1.64,.065],[1.84,.065],[1.87,.10],[1.84,.145],[1.64,.145],[1.61,.10],[1.64,.065]],0,dark);
  ring(optics,1.73,.014,.149,glow);
  ring(optics,1.81,.018,.15,anodized);
  ring(optics,1.66,.009,.148,materials.nickel);
  radial(optics,36,1.77,new THREE.BoxGeometry(.057,.018,.012),materials.copper,.158);
  radial(optics,36,1.705,new THREE.BoxGeometry(.036,.009,.009),glow,.155);
  radial(optics,12,1.84,new THREE.BoxGeometry(.055,.035,.016),materials.nickel,.161);
  radial(face,12,2.00,new THREE.BoxGeometry(.12,.012,.009),materials.nickel,.155);
  radial(face,12,2.10,new THREE.CylinderGeometry(.053,.053,.006,32).rotateX(Math.PI/2),dark,.152);
  radial(face,12,2.10,socketHead(.044,.020),materials.nickel,.158);
  radial(face,12,2.10,new THREE.CylinderGeometry(.024,.024,.006,24).rotateX(Math.PI/2),materials.carbon,.159);
  // Internal rotor: fins radiate around a solid machined hub.
  profileRing(rotor,[[.58,-.17],[1.54,-.17],[1.60,-.1],[1.60,.08],[1.54,.15],[.58,.15],[.58,-.17]],0,anodized);
  radial(rotor,44,1.10,sweptVane(),vaneMetal,.22);
  ring(rotor,1.49,.017,.29,materials.nickel);
  radial(rotor,32,1.43,new THREE.BoxGeometry(.10,.024,.06),dark,.321);
  ring(rotor,1.56,.032,.20,materials.copper);
  // Individual indexing teeth and a thin second track reveal the rotor's
  // engineering when the visitor separates the assembly.
  radial(rotor,48,1.36,new THREE.BoxGeometry(.045,.011,.015),materials.nickel,.297,.035);
  ring(rotor,.77,.008,.256,materials.nickel);
  ring(rotor,.65,.027,.25,glow);
  // The motor drives the internal bladed wheel, not the stationary hub or housing.
  const spindle=new THREE.Group();
  for(const mesh of [...rotor.children])if(mesh!==hub)spindle.add(mesh);
  rotor.add(spindle);
  // A separate, hollow, removable hub reveals the layered contact assembly.
  profileRing(hub,[[.32,-.19],[.59,-.19],[.67,-.11],[.67,.18],[.59,.29],[.32,.29],[.32,-.19]],0,dark);
  profileRing(hub,[[.34,.275],[.57,.275],[.60,.31],[.57,.35],[.34,.35],[.34,.275]],0,materials.nickel);
  radial(hub,18,.45,new THREE.BoxGeometry(.092,.023,.018),materials.copper,.359);
  ring(hub,.34,.018,.35,anodized);
  const cover=new THREE.Group();hub.add(cover);
  const center=new THREE.Mesh(new THREE.CylinderGeometry(.30,.32,.06,72).rotateX(Math.PI/2),ceramic);
  center.position.z=.365;cover.add(center);
  profileRing(cover,[[.17,.39],[.275,.39],[.294,.408],[.275,.428],[.17,.428],[.17,.39]],0,materials.nickel);
  ring(cover,.16,.013,.423,glow);
  const lensFinish=new THREE.MeshPhysicalMaterial({color:0x142b35,metalness:.48,roughness:.17,clearcoat:1,clearcoatRoughness:.10,ior:1.48,envMapIntensity:1.18});
  const lens=new THREE.Mesh(new THREE.SphereGeometry(.15,64,32),lensFinish);
  lens.scale.z=.20;lens.position.z=.417;cover.add(lens);
  radial(cover,6,.238,socketHead(.017,.006),materials.nickel,.430);
  radial(cover,6,.238,new THREE.CylinderGeometry(.009,.009,.004,16).rotateX(Math.PI/2),materials.carbon,.431);
  return {root,rear,rotor,spindle,face,hub,cover,optics,cradle};
}
// A procedural horizon adds spatial depth without downloading any HDR image.
function atmosphere(scene,{pixels,width:w,height:h}){
  const sky=new THREE.DataTexture(pixels,w,h);
  sky.colorSpace=THREE.SRGBColorSpace;
  sky.mapping=THREE.EquirectangularReflectionMapping;
  sky.magFilter=sky.minFilter=THREE.LinearFilter;
  sky.needsUpdate=true;
  scene.background=sky;
}
// The foundry is an original, quiet mineral amphitheatre rather than a blank
// product turntable. A deterministic mesh gives the horizon real parallax.
function strata(scene) {
  // Precision-cut circular channels in the stage echo the same engineered
  // geometry as the central object, keeping the six scenes spatially connected.
  const stage=new THREE.Group();scene.add(stage);
  const edge=new THREE.MeshStandardMaterial({color:0x414b59,metalness:.62,roughness:.58});
  const inlay=new THREE.MeshStandardMaterial({color:0x63838c,metalness:.55,roughness:.45,emissive:0x365665,emissiveIntensity:.16});
  for(const [r,t,m] of [[3.15,.014,edge],[3.27,.009,edge],[3.42,.009,inlay],[4.15,.008,edge]]){
    const mesh=new THREE.Mesh(new THREE.TorusGeometry(r,t,6,128),m);
    mesh.rotation.x=-Math.PI/2;mesh.position.y=-.178;stage.add(mesh);
  }
  const marks=new THREE.InstancedMesh(new THREE.BoxGeometry(.10,.012,.014),edge,48),dummy=new THREE.Object3D();
  for(let i=0;i<48;i++){
    const t=i*Math.PI/24;
    dummy.position.set(Math.cos(t)*3.74,-.174,Math.sin(t)*3.74);
    dummy.rotation.y=-t;dummy.updateMatrix();marks.setMatrixAt(i,dummy.matrix);
  }
  marks.instanceMatrix.needsUpdate=true;stage.add(marks);
}
function boardDetails(group) {
  const solder=new THREE.MeshStandardMaterial({color:0xa9a9a5,metalness:.76,roughness:.39});
  const traceMetal=new THREE.MeshStandardMaterial({color:0x947652,metalness:.78,roughness:.36});
  const ferrite=new THREE.MeshStandardMaterial({color:0x25272b,metalness:.06,roughness:.76});
  const feet=[],heads=[],holes=[];
  for(const x of [-2.27,2.27])for(const z of [-1.53,1.53]){
    feet.push([x,.54,z]);heads.push([x,.593,z]);holes.push([x,.611,z]);
  }
  batch(group,new THREE.CylinderGeometry(.09,.09,.07,20),solder,feet);
  batch(group,new THREE.CylinderGeometry(.058,.058,.033,20),materials.nickel,heads);
  batch(group,new THREE.BoxGeometry(.06,.005,.016),materials.carbon,holes);

  // Low-profile decoupling capacitors and their solder contacts sit beside
  // the compute packages. Batch repeated pieces to limit draw calls.
  const caps=[],pads=[],resistors=[];
  for(const x of [-1.55,.1,1.96])for(let j=0;j<8;j++){
    const z=-1.34+j*.15;
    caps.push([x,.594,z]);pads.push([x-.045,.567,z],[x+.045,.567,z]);
  }
  for(let j=0;j<12;j++)resistors.push([-1.72+j*.24,.587,1.47]);
  batch(group,blockGeometry(.068,.055,.08),ferrite,caps);
  batch(group,new THREE.BoxGeometry(.036,.022,.088),solder,pads);
  batch(group,blockGeometry(.13,.035,.052),materials.ceramic,resistors);
  // Inactive etched copper is distinct from the five animated job routes.
  const copperPaths=[
    [[-2.15,.555,-.85],[-1.85,.555,-.85],[-1.65,.555,-1.05],[-1.65,.555,-1.36],[-1.19,.555,-1.36]],
    [[-2.14,.555,-.68],[-1.94,.555,-.68],[-1.48,.555,-1.14],[-1.12,.555,-1.14]],
    [[-.15,.555,-1.48],[-.15,.555,-1.10],[.07,.555,-.88],[.47,.555,-.88]],
    [[.02,.555,-1.48],[.02,.555,-1.16],[.22,.555,-.96],[.50,.555,-.96]],
    [[.22,.555,1.45],[.45,.555,1.22],[.45,.555,.97],[.64,.555,.78]],
    [[.42,.555,1.45],[.62,.555,1.25],[.62,.555,1.03]]
  ];
  for(const points of copperPaths)strip(group,points,.018,traceMetal);
}
function nexus(group, register) {
  const capture=(id,label,description,anchor,build)=>{
    const component=new THREE.Group();group.add(component);build(component);
    const layers=component.children.map(mesh=>({mesh,y:mesh.position.y}));
    register({id,label,description,chapter:2,root:component,anchor,motion:amount=>{
      // Open the queue as individual layers; other packages lift slightly
      // to reveal their connectors without detaching from the story.
      if(id==='queue'){
        for(const {mesh,y} of layers)mesh.position.y=y+Math.max(0,(y-.59)/.22)*.052*amount;
      }else component.position.y=(id==='input'?.065:id==='result'?.045:.10)*amount;
    }});
  };
  box(group,0,.22,0,5.15,.30,3.75,materials.graphite);
  box(group,0,.39,0,4.97,.055,3.57,materials.nickel);
  box(group,0,.50,0,4.8,.09,3.42,materials.pcb);
  boardDetails(group);
  const contacts=[];
  for(let i=0;i<40;i++) contacts.push([-2.26,.562,-1.47+i*.075],[2.26,.562,-1.47+i*.075]);
  batch(group,new THREE.BoxGeometry(.12,.024,.041),materials.copper,contacts);
  // A recessed perimeter bus makes the compute assembly feel like an
  // engineered object rather than blocks placed on a generic slab.
  const bus=materials.copper.clone();bus.color.set(0xa88759);bus.roughness=.43;
  for(const x of [-2.05,2.05])box(group,x,.557,0,.018,.008,2.62,bus,false);
  for(const z of [-1.31,1.31])box(group,0,.557,z,4.10,.008,.018,bus,false);
  const brackets=[];
  for(const x of [-2.32,2.32])for(const z of [-1.52,1.52])brackets.push([x,.45,z]);
  batch(group,blockGeometry(.25,.14,.25),materials.nickel,brackets);
  const vias=[];
  for(let i=0;i<16;i++) for(const z of [-1.53,1.53]) vias.push([-1.8+i*.24,.561,z]);
  batch(group,new THREE.CylinderGeometry(.025,.025,.012,12),materials.nickel,vias);
  const queue=[-.75,-.25], input=[-1.88,.95], workers=[[1.2,-1.05],[1.2,.65]], result=[-.65,1.25];
  const routes=[
    [[input[0],.57,input[1]],[input[0],.57,queue[1]],[queue[0],.57,queue[1]]],
    [[queue[0],.57,queue[1]],[.28,.57,queue[1]],[.28,.57,-1.05],[1.2,.57,-1.05]],
    [[queue[0],.57,queue[1]],[.28,.57,queue[1]],[.28,.57,.65],[1.2,.57,.65]],
    [[1.2,.57,-1.05],[2.08,.57,-1.05],[2.08,.57,1.25],[result[0],.57,1.25]],
    [[1.2,.57,.65],[2.08,.57,.65],[2.08,.57,1.25],[result[0],.57,1.25]]
  ];
  const packets=[];
  for(const path of routes) {
    const routeMaterial=materials.route.clone();
    const route=strip(group,path,.038,routeMaterial);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(.075,10,8), materials.white.clone());
    group.add(mesh); packets.push({mesh,route,routeMaterial,phase:packets.length*.19});
  }
  capture('input','Input','Submits a task to the durable queue.',[input[0],1.08,input[1]],part=>{
    box(part,input[0],.73,input[1],.77,.45,.75,materials.nickel);
    box(part,input[0],1.01,input[1],.64,.13,.64,materials.cobalt);
    batch(part,new THREE.BoxGeometry(.045,.04,.08),materials.copper,Array.from({length:8},(_,i)=>[input[0]-.28+i*.08,.75,input[1]+.39]));
  });
  capture('queue','Durable queue','PostgreSQL retains pending jobs and their execution state.',[queue[0],1.42,queue[1]],part=>{
  for(let i=0;i<4;i++){
    box(part,queue[0],.68+i*.22,queue[1],1.33,.145,1.24,i===3?materials.cobalt:materials.nickel);
    box(part,queue[0],.59+i*.22,queue[1],1.28,.035,1.19,materials.carbon);
  }
  // Recessed status rail and fine gold contacts along the queue stack.
  box(part,queue[0],1.41,queue[1],.88,.025,.34,materials.graphite);
  batch(part,new THREE.BoxGeometry(.055,.02,.028),materials.copper,
    Array.from({length:9},(_,j)=>[queue[0]-.40+j*.10,1.427,queue[1]+.115]));
  } );
  for (const [i,[x,z]] of workers.entries()) {
    capture('worker-'+(i+1),'Worker '+(i+1),'A concurrent worker claims a job with a lease; an expired lease allows recovery.',[x,1.49,z],part=>{
    box(part,x,.66,z,1.32,.32,1.14,materials.nickel);
    box(part,x,.97,z,1.18,.24,1.03,materials.graphite);
    const fins=Array.from({length:13},(_,i)=>[x-.48+i*.08,1.265,z]);
    batch(part,blockGeometry(.042,.37,.93),materials.nickel,fins);
    box(part,x,1.455,z,.98,.028,.96,materials.graphite);
    // Brushed retaining rails and an inset plate above each heat sink.
    for(const dx of [-.47,.47])box(part,x+dx,1.475,z,.045,.028,.89,materials.nickel);
    box(part,x,1.48,z,.46,.016,.34,materials.carbon);
    batch(part,new THREE.CylinderGeometry(.033,.033,.018,12),materials.nickel,
      [[x-.35,1.485,z-.34],[x+.35,1.485,z-.34],[x-.35,1.485,z+.34],[x+.35,1.485,z+.34]]);
    const ports=Array.from({length:7},(_,i)=>[x-.39+i*.13,.75,z+.58]);
    batch(part,new THREE.BoxGeometry(.065,.07,.03),materials.copper,ports);
    box(part,x,1.01,z+.59,.62,.075,.05,materials.route);
    batch(part,new THREE.BoxGeometry(.024,.035,.11),materials.copper,Array.from({length:11},(_,j)=>[x-.45+j*.09,.69,z-.59]));
    });
  }
  capture('result','Results','Successful execution persists its result; stale lease holders cannot commit.',[result[0],1.01,result[1]],part=>{
  for(let i=0;i<3;i++) box(part,result[0],.63+i*.15,result[1],1.25,.11,.66,materials.nickel);
  box(part,result[0],.98,result[1],1.10,.04,.53,materials.carbon);
  batch(part,new THREE.BoxGeometry(.045,.025,.045),materials.copper,
    Array.from({length:8},(_,i)=>[result[0]-.42+i*.12,1.013,result[1]+.16]));});
  return packets;
}

function fintrack(group, onTexture, rendererAnisotropy, register) {
  box(group,0,.18,0,4.9,.22,3,materials.graphite);
  box(group,0,.31,0,4.74,.045,2.84,materials.nickel);
  box(group,0,.36,0,4.64,.055,2.74,materials.carbon);
  const display = new THREE.Group();
  display.position.set(0,2.12,-.35);
  display.rotation.y = .04;
  box(display,0,0,-.015,4.65,2.98,.17,materials.nickel);
  box(display,0,0,-.115,4.49,2.82,.06,materials.graphite);
  box(display,0,0,.078,4.59,2.92,.028,materials.carbon);
  box(display,0,1.462,.09,.39,.022,.012,materials.graphite,false);
  const sensor=new THREE.Mesh(new THREE.SphereGeometry(.016,16,10),anodized);
  sensor.scale.z=.26;sensor.position.set(0,1.462,.105);display.add(sensor);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(4.5,2.81), materials.screen.clone());
  screen.position.z=.100;
  display.add(screen);
  group.add(display);
  // The independent stand includes a stepped foot, recessed upright and pivot.
  const stand=new THREE.Group();group.add(stand);
  box(stand,0,.89,-.62,.24,.88,.22,materials.nickel);
  box(stand,0,.89,-.493,.115,.70,.026,materials.graphite);
  box(stand,0,1.30,-.59,.52,.36,.15,materials.graphite);
  box(stand,0,.46,-.49,1.68,.09,1.03,materials.nickel);
  box(stand,0,.41,-.49,1.60,.026,.95,materials.carbon);
  box(stand,0,.517,-.49,1.27,.018,.72,materials.graphite);
  const hinge=new THREE.Mesh(new THREE.CylinderGeometry(.125,.125,.58,32).rotateZ(Math.PI/2),materials.nickel);
  hinge.position.set(0,1.37,-.55);stand.add(hinge);
  for(const x of [-.30,.30]){
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(.088,.088,.028,24).rotateZ(Math.PI/2),materials.carbon);
    cap.position.set(x,1.37,-.55);stand.add(cap);
  }
  batch(stand,new THREE.CylinderGeometry(.028,.028,.014,12),materials.nickel,[[-.59,.527,-.73],[.59,.527,-.73],[-.59,.527,-.25],[.59,.527,-.25]]);
  // A small adjustable tilt reveals the hinge without obscuring the real screenshot.
  register({id:'stand',label:'Display stand',description:'A stepped base and machined pivot support the conceptual display; inspect to reveal its tilt.',chapter:3,root:stand,anchor:[0,.48,-.49],motion:amount=>{display.rotation.x=-.055*amount;}});
  const ventPositions=[];
  for(let i=0;i<28;i++)ventPositions.push([-1.62+i*.12,-1.31,-.149]);
  batch(display,new THREE.BoxGeometry(.06,.014,.009),materials.carbon,ventPositions);
  // Precision rear-shell heat vents, machined screw seats and bezel detail.
  const vents=[],screws=[];
  for(let j=0;j<2;j++)for(let i=0;i<30;i++)vents.push([-1.74+i*.12,1.17-j*.055,-.150]);
  for(const x of [-2.10,2.10])for(const y of [-1.23,1.23])screws.push([x,y,-.150]);
  batch(display,new THREE.BoxGeometry(.075,.018,.009),materials.carbon,vents);
  batch(display,new THREE.CylinderGeometry(.024,.024,.009,12).rotateX(Math.PI/2),materials.nickel,screws);
  box(display,1.98,-1.445,.099,.085,.012,.010,materials.route,false);
  // Real screenshots, loaded only as the visitor requests them.
  const views=['landing','login','register'],textures=new Map();
  let view=0,request=0;
  function show(index){
    view=index;const name=views[index],token=++request;
    const apply=texture=>{
      if(token!==request)return;
      screen.material.map=texture;screen.material.color.set(0xffffff);
      screen.material.toneMapped=false;screen.material.needsUpdate=true;
      backdrop.dataset.screenView=name;onTexture();
    };
    if(textures.has(name)){apply(textures.get(name));return;}
    new THREE.TextureLoader().load('images/fintrack-'+name+'.png',texture=>{
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.anisotropy=Math.min(8,rendererAnisotropy());
      textures.set(name,texture);apply(texture);
    },undefined,()=>{ /* Retain the last successfully loaded screenshot. */ });
  }
  register({id:'screen',label:'Screen',description:'Select again to cycle the actual landing, sign-in and registration screens.',chapter:3,root:screen,anchor:[0,0,0],preserveColor:true,activate:()=>show((view+1)%views.length)});
  register({id:'housing',label:'Display housing',description:'The monitor is a conceptual presentation of the web application.',chapter:3,root:display,exclude:[screen],anchor:[2.30,0,.10]});
  show(0);
}


// A GPU-driven signal sculpture: every point travels continuously between
// the four distributions. Link hover/focus changes weights, never the URL.
function buildSignal(scene){
  const {fields,seeds,normals,resumeDetail}=signalPoints();
  const fieldList=signalModes.map(k=>fields[k]),flow=createParticleFlow(seeds.length);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(fields.idle,3));
  g.setAttribute('githubMark',new THREE.BufferAttribute(fields.github,3));
  g.setAttribute('linkedinMark',new THREE.BufferAttribute(fields.linkedin,3));
  g.setAttribute('resumeMark',new THREE.BufferAttribute(fields.resume,3));
  g.setAttribute('seed',new THREE.BufferAttribute(seeds,1));
  g.setAttribute('githubNormal',new THREE.BufferAttribute(normals.github,3));
  g.setAttribute('linkedinNormal',new THREE.BufferAttribute(normals.linkedin,3));
  g.setAttribute('resumeNormal',new THREE.BufferAttribute(normals.resume,3));
  g.setAttribute('resumeDetail',new THREE.BufferAttribute(resumeDetail,1));
  const displacement=new THREE.BufferAttribute(flow.offsets,3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('displacement',displacement);
  const weights=new THREE.Vector4(1,0,0,0),facing=new THREE.Quaternion(),angle=new THREE.Quaternion(),euler=new THREE.Euler(0,0,0,'YXZ'),up=new THREE.Vector3(0,1,0);
  const lowColor=new THREE.Color(contactColors.idle.low),highColor=new THREE.Color(contactColors.idle.high);
  const m=new THREE.ShaderMaterial({
    uniforms:{weights:{value:weights},visibility:{value:0},pixelScale:{value:1},clock:{value:0},lowColor:{value:lowColor},highColor:{value:highColor}},
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 githubMark; attribute vec3 linkedinMark; attribute vec3 resumeMark;
      attribute vec3 githubNormal;attribute vec3 linkedinNormal;attribute vec3 resumeNormal;
      attribute float resumeDetail;attribute vec3 displacement;attribute float seed;
      uniform vec4 weights;uniform float visibility;uniform float pixelScale;uniform float clock;
      varying float intensity;varying float variation;varying vec4 mode;
      varying vec3 litNormal;varying float detail;varying float disturbance;
      void main(){
        vec3 p=position*weights.x+githubMark*weights.y+linkedinMark*weights.z+resumeMark*weights.w;
        vec3 n=normalize(normalize(position)*weights.x+githubNormal*weights.y+linkedinNormal*weights.z+resumeNormal*weights.w+vec3(0.,0.,.0001));
        litNormal=normalize(normalMatrix*n);
        detail=resumeDetail*weights.w;
        disturbance=min(1.,length(displacement)*2.4);
        float ripple=mix(.003,.042,weights.x);
        p.xy+=ripple*vec2(sin(clock*.42+seed*6.283),cos(clock*.36+seed*9.0));
        p+=displacement;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float size=dot(weights,vec4(2.05,2.55,2.40,2.45));
        gl_PointSize=clamp((size+1.2*seed+disturbance*.40)*pixelScale*10.5/max(1.,-mv.z),1.15,7.0);
        intensity=visibility*mix(.84+.16*seed,.31+.33*seed,weights.x);
        variation=seed;mode=weights;
      }`,
    fragmentShader:`
      uniform vec3 lowColor;uniform vec3 highColor;
      varying float intensity;varying float variation;varying vec4 mode;
      varying vec3 litNormal;varying float detail;varying float disturbance;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float a=(1.-smoothstep(.16,.95,r))*intensity;
        if(a<.055)discard;
        float diffuse=.24+.76*max(0.,dot(normalize(litNormal),normalize(vec3(-.57,.72,1.))));
        float rim=.16*pow(1.-abs(litNormal.z),2.);
        float sheen=pow(max(0.,dot(normalize(litNormal),normalize(vec3(.21,.48,1.)))),14.)*.22;
        vec3 color=mix(lowColor,highColor,.38+.62*variation)*mix(diffuse+rim+sheen,1.,mode.x);
        // Printed resume details are raised warm highlights; disturbed matter
        // catches more light without replacing the destination's color identity.
        color*=mix(1.,.61+detail*.95,mode.w);
        color=mix(color,highColor*1.18,disturbance*.24);
        gl_FragColor=vec4(color,a);
      }`
  });
  const points=new THREE.Points(g,m);points.frustumCulled=false;points.visible=false;points.position.set(0,2.35,.2);scene.add(points);
  let target=0,clock=0,graceUntil=0,lastMode=0,rayHit=false,pointerActive=false;
  const pointer=new THREE.Vector2(),raycaster=new THREE.Raycaster(),inverse=new THREE.Matrix4(),origin=new THREE.Vector3(),direction=new THREE.Vector3(),centerHit=new THREE.Vector3(),priorHit=new THREE.Vector3(),drag=new THREE.Vector3();
  let lastHit=false,wasVisible=true,wake=()=>{},hovered=null,focused=null;
  const links=[...document.querySelectorAll('#contact .contact-links a')];
  function select(){
    const link=hovered||focused;
    if(link){target=Math.max(0,signalModes.indexOf(link.dataset.signal));lastMode=target;}
    else if(lastMode&&(rayHit||performance.now()<graceUntil)){target=lastMode;}
    else{target=0;lastMode=0;}
    backdrop.dataset.signalTarget=signalModes[target];
  }
  for(const link of links){
    link.addEventListener('pointerenter',()=>{hovered=link;select();wake();});
    link.addEventListener('pointerleave',()=>{if(hovered===link){hovered=null;graceUntil=performance.now()+700;}select();wake();});
    link.addEventListener('focus',()=>{focused=link;select();wake();});
    link.addEventListener('blur',()=>{if(focused===link)focused=null;select();wake();});
  }
  addEventListener('pointermove',event=>{
    if(event.pointerType==='touch')return;
    const bounds=canvas.getBoundingClientRect();
    if(bounds.width&&bounds.height){
      pointer.set((event.clientX-bounds.left)/bounds.width*2-1,1-(event.clientY-bounds.top)/bounds.height*2);
      pointerActive=event.clientX>=bounds.left&&event.clientX<=bounds.right&&event.clientY>=bounds.top&&event.clientY<=bounds.bottom;
    }
    if(points.visible)wake();
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{pointerActive=false;rayHit=false;graceUntil=0;select();if(points.visible)wake();});
  backdrop.dataset.signalTarget='idle';
  function palette(){
    let low=contactColors.idle.low,high=contactColors.idle.high,accent=contactColors.idle.accent,total=weights.x;
    for(let i=1;i<4;i++){
      const w=weights.getComponent(i);
      if(w<=0)continue;
      const c=contactColors[signalModes[i]],t=w/Math.max(.00001,total+w);
      low=perceptualMix(low,c.low,t);high=perceptualMix(high,c.high,t);accent=perceptualMix(accent,c.accent,t);total+=w;
    }
    lowColor.set(low);highColor.set(high);
    document.body.style.setProperty('--contact-accent',accent);
  }
  return {
    wake(fn){wake=fn;},
    update(progress,dt,ratio,x,y,camera,scrolling=false){
      const v=signalVisibility(progress);
      points.visible=v>.002;m.uniforms.visibility.value=v;m.uniforms.pixelScale.value=ratio;
      m.depthWrite=v>.98;
      if(!points.visible){
        // The finale was never visible, or has already been reset. Do not
        // rewrite/upload 43,200 displacement floats on every scroll frame.
        if(wasVisible){
          weights.set(1,0,0,0);flow.reset();displacement.needsUpdate=true;
          rayHit=false;lastHit=false;lastMode=0;graceUntil=0;target=0;
          backdrop.dataset.signalVisibility='0.000';backdrop.dataset.particleFlow='0.0000';
          document.body.style.removeProperty('--contact-accent');
        }
        wasVisible=false;return;
      }
      wasVisible=true;
      if(scrolling){lastHit=false;rayHit=false;backdrop.dataset.signalVisibility=v.toFixed(3);return;}
      clock+=Math.min(dt||1/60,.10);m.uniforms.clock.value=clock;
      // The angle follows the visitor gently, preserving readability and
      // revealing the actual curvature, tail, folded paper and bevels.
      const yaw=-.40+.25*x,pitch=.10+.13*y;
      angle.setFromEuler(euler.set(pitch,yaw,.025));
      facing.copy(camera.quaternion).multiply(angle);
      points.quaternion.setFromAxisAngle(up,-.22+.12*x).slerp(facing,1-weights.x);
      camera.updateMatrixWorld(true);points.updateMatrixWorld(true);
      // Project the real artwork's center into client coordinates for the
      // visual review; the pointer field itself uses the actual 3D ray.
      const projected=centerHit.copy(points.position).project(camera);
      const bounds=canvas.getBoundingClientRect();
      backdrop.dataset.signalCenter=[bounds.left+(projected.x+1)*bounds.width*.5,bounds.top+(1-projected.y)*bounds.height*.5].map(n=>n.toFixed(1)).join(',');
      let ray=null;rayHit=false;
      if(pointerActive&&v>.93){
        raycaster.setFromCamera(pointer,camera);
        inverse.copy(points.matrixWorld).invert();
        origin.copy(raycaster.ray.origin).applyMatrix4(inverse);
        direction.copy(raycaster.ray.direction).transformDirection(inverse);
        const t=-origin.dot(direction);
        centerHit.copy(origin).addScaledVector(direction,t);
        rayHit=t>0&&centerHit.length()<2.32;
        if(rayHit){
          drag.set(0,0,0);
          if(lastHit)drag.copy(centerHit).sub(priorHit).multiplyScalar(1/Math.max(.016,Math.min(.10,dt||1/60))).clampLength(0,9);
          priorHit.copy(centerHit);
          ray={origin:origin.toArray(),direction:direction.toArray(),velocity:drag.toArray()};
        }
      }
      lastHit=rayHit;select();
      const ease=1-Math.exp(-Math.max(dt,.016)*8);
      for(let i=0;i<4;i++){let n=weights.getComponent(i),t=i===target?1:0;n+=(t-n)*ease;weights.setComponent(i,Math.abs(t-n)<.002?t:n);}
      if(flow.step(fieldList,weights.toArray(),ray,dt))displacement.needsUpdate=true;
      palette();
      backdrop.dataset.signalAngle=yaw.toFixed(3);
      backdrop.dataset.signalDepth=target===0?'3.54':String(markDepth[signalModes[target]]);
      backdrop.dataset.signalVisibility=v.toFixed(3);
      backdrop.dataset.signalWeights=weights.toArray().map(x=>x.toFixed(3)).join(',');
      backdrop.dataset.particleFlow=flow.energy.toFixed(4);
      backdrop.dataset.particlePointer=String(rayHit);
    },
    get animating(){return points.visible&&(weights.getComponent(target)<.998||rayHit||flow.energy>.00005||(!hovered&&!focused&&lastMode>0));}
  };
}

async function loadRock(renderer){
  const loader=new THREE.TextureLoader();
  try{
    const textures=await Promise.all(['albedo','normal','roughness'].map(name=>loader.loadAsync('images/materials/dark-rock-'+name+'.jpg')));
    for(const t of textures){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=renderer.capabilities.getMaxAnisotropy();}
    textures[0].colorSpace=THREE.SRGBColorSpace;
    return {albedo:textures[0],normal:textures[1],roughness:textures[2]};
  }catch(error){console.warn('Scanned material unavailable; keeping procedural stone.',error);return null;}
}
async function mount() {
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.info.autoReset=false;
  // Start the texture network requests before the CPU/GPU environment build.
  const rockPromise=loadRock(renderer),environmentPromise=buildEnvironment();
  const startup=performance.now();
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.09;renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene();
  scene.fog=new THREE.FogExp2(0x293849,.045);
  scene.environmentIntensity=.85;
  const fill=new THREE.HemisphereLight(0xe4e8ef,0x252831,.43);
  scene.add(fill);
  const key=new THREE.DirectionalLight(0xffe9d3,2.65);
  key.position.set(-4.5,7.5,6);scene.add(key,key.target);
  key.target.position.set(0,1.2,0);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-5.8,right:5.8,top:5.8,bottom:-5.8,near:.5,far:22});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=.026;
  key.shadow.bias=-.00012;
  key.shadow.radius=4;
  key.shadow.intensity=.48;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const rim=new THREE.DirectionalLight(0x94b3ff,2.0);
  rim.position.set(5,3,-4);scene.add(rim,rim.target);
  const foundryPromise=rockPromise.then(rock=>prepareFoundry(!!rock));
  const [rock,environment]=await Promise.all([rockPromise,environmentPromise]);
  backdrop.dataset.rockMaterial=rock?'scanned':'procedural';
  backdrop.dataset.environmentBuild=environment.mode;
  backdrop.dataset.environmentReadyMs=String(Math.round(performance.now()-startup));
  atmosphere(scene,environment.sky);
  const env=studio(renderer,environment.studio);scene.environment=env.texture;
  const fixedStageStart=scene.children.length;
  const foundry=await foundryPromise;
  backdrop.dataset.foundryBuild=foundry.mode;
  backdrop.dataset.foundryReadyMs=String(Math.round(performance.now()-startup));
  createFoundry(THREE,scene,rock,micro,foundry.geometry);strata(scene);
  // Static world matrices never change, including the full authored terrain.
  // Cache the exact transforms instead of recomposing them each animation frame.
  for(const root of scene.children.slice(fixedStageStart)){
    root.updateMatrixWorld(true);
    root.traverse(node=>{node.matrixAutoUpdate=false;node.matrixWorldAutoUpdate=false;});
  }
  const cinema=createCinema(THREE,renderer),dust=createAtmosphericDust(THREE,scene);
  backdrop.dataset.cinematic=cinema?'hdr':'direct';
  const core=buildCore();
  let savedDraws=0;
  for(const part of [core.rear,core.spindle,core.face,core.hub,core.cover,core.optics,core.cradle])savedDraws+=batchRigidMeshes(THREE,part);
  backdrop.dataset.rigidBatchesSaved=String(savedDraws);
  scene.add(core.root);
  const signal=buildSignal(scene);
  const board=new THREE.Group(), display=new THREE.Group();scene.add(board,display);
  const parts=[];const register=part=>parts.push(part);
  register({id:'ceramic',label:'Ceramic face',description:'Beveled ceramic sectors and fine calibration marks protect the conceptual assembly.',chapter:'core',root:core.face,exclude:[core.optics],anchor:[2.02,0,.17]});
  register({id:'optics',label:'Optical track',description:'Inspect the separate optical ring, copper couplers and recessed light guide.',chapter:'core',root:core.optics,anchor:[1.73,0,.16],motion:amount=>{core.optics.position.z=.11*amount;core.optics.rotation.z=.13*amount;}});
  register({id:'rotor',label:'Rotor',description:'Swept individual metal vanes rotate independently of the housing.',chapter:'core',root:core.rotor,exclude:[core.hub],anchor:[.95,0,.32]});
  register({id:'hub',label:'Core hub',description:'A removable face reveals the optical ring and machined contact assembly.',chapter:'core',root:core.hub,anchor:[0,0,.45],motion:amount=>{core.cover.position.z=.18*amount;core.cover.rotation.z=.14*amount;}});
  register({id:'housing-core',label:'Machined housing',description:'A layered metal enclosure with recessed seams and fasteners.',chapter:'core',root:core.rear,anchor:[2.29,0,.12],motion:amount=>{core.rear.position.z-=.12*amount;}});
  register({id:'cradle',label:'Suspension frame',description:'Three machined structural rails cradle the housing and rotate independently during inspection.',chapter:'core',root:core.cradle,anchor:[2.4*Math.cos(.84),2.4*Math.sin(.84),-.14],motion:amount=>{core.cradle.rotation.z=.18*amount;}});
  const packets=nexus(board,register);fintrack(display,()=>{dirty=true;requestFrame();},()=>renderer.capabilities.getMaxAnisotropy(),register);
  // Each rigid assembly can be consolidated independently; never merge the
  // queue's individually animated layers or the screen's replaceable image.
  for(const part of parts)if([2,3].includes(part.chapter)&&!['queue','screen'].includes(part.id))savedDraws+=batchRigidMeshes(THREE,part.root);
  savedDraws+=batchRigidMeshes(THREE,display);
  // The board's loose static traces and mounting hardware share materials;
  // packet meshes each own distinct materials and remain separate.
  savedDraws+=batchRigidMeshes(THREE,board);
  backdrop.dataset.rigidBatchesSaved=String(savedDraws);
  for(const root of [core.root,board,display])root.traverse(o=>{
    if(o.isMesh && !o.material.isMeshBasicMaterial){o.castShadow=true;o.receiveShadow=true;}
  });
  // Core meshes are rigid inside animated joints; their local matrices are
  // immutable, while world matrices still follow the moving parent groups.
  core.root.traverse(node=>{if(node.isMesh){node.updateMatrix();node.matrixAutoUpdate=false;}});
  const camera=new THREE.PerspectiveCamera(42,1,.1,60);
  let frame=0,last=0,elapsed=0,progress=0,desired=0,dirty=true,lost=false;
  let enabled=!reduced.matches&&!document.body.classList.contains('static');
  let firstDraw=true,resolution=1,nativeResolution=1,px=0,py=0,ox=0,oy=0;
  let scrollUntil=0,scrollMode=false,navigateTo=null;
  let reveal=null,rotorAngle=0,rotorSpeed=0,opticalAngle=0;
  let cachedProgress=NaN,cachedLight=null,cachedChroma=null;
  let shadows=true,shadowState=null;
  const frameSamples=[],cpuSamples=[],gpuSamples=[];
  // Optional asynchronous GPU timing: do not wait on GPU results or force a
  // synchronous readback. A bounded queue keeps diagnostics lightweight.
  const gl=renderer.getContext(),timer=gl.getExtension('EXT_disjoint_timer_query_webgl2'),gpuQueries=[];
  // Bound GPU queue depth. Never synchronously wait for rendering: when two
  // submissions are outstanding, let the compositor present the document
  // and coalesce incoming scroll/pointer events into the next available draw.
  const pendingFrames=[];let paceGpu=typeof gl.fenceSync==='function',deferredFrames=0;
  function gpuAvailable(){
    if(!paceGpu)return true;
    while(pendingFrames.length){
      const status=gl.clientWaitSync(pendingFrames[0],0,0);
      if(status===gl.TIMEOUT_EXPIRED)return pendingFrames.length<2;
      gl.deleteSync(pendingFrames.shift());
      if(status===gl.WAIT_FAILED){
        paceGpu=false;for(const fence of pendingFrames)gl.deleteSync(fence);
        pendingFrames.length=0;return true;
      }
    }
    return true;
  }
  function submitted(){
    if(!paceGpu)return;
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(fence){pendingFrames.push(fence);gl.flush();}
    else paceGpu=false;
  }
  function pollGpu(){
    if(!timer||!gpuQueries.length)return;
    if(gl.getParameter(timer.GPU_DISJOINT_EXT)){
      for(const q of gpuQueries)gl.deleteQuery(q);
      gpuQueries.length=0;gpuSamples.length=0;return;
    }
    while(gpuQueries.length&&gl.getQueryParameter(gpuQueries[0],gl.QUERY_RESULT_AVAILABLE)){
      const q=gpuQueries.shift(),ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;
      gl.deleteQuery(q);
      if(Number.isFinite(ms)&&ms>=0){gpuSamples.push(ms);if(gpuSamples.length>120)gpuSamples.shift();}
    }
  }
  const profile=new URLSearchParams(location.search).has('profile');
  const profilePanel=profile?document.createElement('output'):null;
  if(profilePanel){
    profilePanel.setAttribute('aria-label','Local rendering diagnostics');
    profilePanel.style.cssText='position:fixed;z-index:1000;top:84px;right:12px;white-space:pre;font:12px/1.5 monospace;color:#eff6fa;background:#0e1419e8;padding:12px;pointer-events:none;border:1px solid #9fb9c438;border-radius:8px';
    document.body.append(profilePanel);
  }
  let nextReport=0;
  function reportTiming(now){
    if(now<nextReport)return;
    nextReport=now+350;
    const stats=(samples)=>{if(!samples.length)return 'n/a';const sorted=[...samples].sort((a,b)=>a-b);return sorted[Math.floor((sorted.length-1)*.95)].toFixed(1);};
    const d=backdrop.dataset;
    d.cpuP95=stats(cpuSamples);d.gpuP95=stats(gpuSamples);d.deferredFrames=String(deferredFrames);
    if(profilePanel)profilePanel.textContent='Frame p95: '+stats(frameSamples)+' ms\\nCPU draw p95: '+d.cpuP95+' ms\\nGPU render p95: '+d.gpuP95+' ms\\nDraw calls: '+d.drawCalls+'\\nTriangles: '+d.triangles+'\\nPixel ratio: '+d.pixelRatio+' / '+d.nativePixelRatio+'\\nShadows: '+d.shadows;
  }
  const lerp=(a,b,t)=>a+(b-a)*t;
  const routeParts=[['input','queue'],['queue','worker-1'],['queue','worker-2'],['worker-1','result'],['worker-2','result']];
  const baseRoute=new THREE.Color(0x85bdcd),brightRoute=new THREE.Color(0xc4e6eb);
  const inspect=createInspector(THREE,{parts,scene,camera,backdrop,request:()=>{dirty=true;requestFrame();}});
  const kinetic=createKineticInstrumentation(THREE,{core,board,packets});
  // Build after the rigid batching and inspector material traversal: these
  // assemblies have real independently animated axes and must stay separate.
  const transmission=buildTransmission(THREE,core.cover,{frame:frameMetal,copper:materials.copper,nickel:materials.nickel});
  const fanMaterial={frame:frameMetal,nickel:materials.nickel};
  const fans=[['worker-1',1.2,-1.05],['worker-2',1.2,.65]].map(([id,x,z])=>({id,rotor:buildCoolingFan(THREE,parts.find(p=>p.id===id).root,x,z,fanMaterial),phase:0}));
  signal.wake(()=>{dirty=true;requestFrame();});
  function draw(wallTime=0,form=formAt(progress),scrolling=false){
    const sceneRatio=resolution;
    const mobile=innerWidth<=760,pose=cameraAt(progress,mobile);
    camera.position.set(pose.camera[0]+ox*.22,pose.camera[1]+oy*.12,pose.camera[2]);
    camera.lookAt(...pose.target);
    core.root.position.set(0,form.lift,.45*Math.max(form.board,form.screen));
    const closing=signalVisibility(progress);
    core.root.visible=closing<.998;
    core.root.scale.setScalar(form.scale*Math.max(.002,1-closing));
    signal.update(progress,wallTime,sceneRatio,ox,oy,camera,false);
    core.root.rotation.set(form.pitch,form.yaw,form.roll);
    core.rear.position.z=-.4-form.spread*.7;
    core.cradle.position.z=-.32-form.spread*.79;
    core.rotor.position.z=-.04+form.spread*.10;
    core.face.position.z=.43+form.spread*.8;
    core.rotor.rotation.z=form.turn;
    const presence=turbinePresence(form,closing);
    const speedTarget=presence*(.78+.58*inspect.strength('rotor'));
    const dt=Math.min(Math.max(wallTime,0),.1);
    rotorSpeed+=(speedTarget-rotorSpeed)*(1-Math.exp(-4*dt));
    rotorAngle=(rotorAngle+rotorSpeed*dt)%(Math.PI*2);
    opticalAngle=(opticalAngle-presence*.26*dt)%(Math.PI*2);
    core.spindle.rotation.z=rotorAngle;
    backdrop.dataset.turbineAngle=rotorAngle.toFixed(4);
    backdrop.dataset.turbineSpeed=rotorSpeed.toFixed(3);
    board.visible=form.board>.005;board.scale.setScalar(Math.max(.005,form.board));
    board.position.set(0,lerp(-.3,.36,form.board),lerp(-1.5,.45,form.board));
    board.rotation.y=lerp(-.45,.14,form.board);
    display.visible=form.screen>.005;display.scale.setScalar(Math.max(.005,form.screen));
    display.position.set(0,lerp(-.25,.45,form.screen),lerp(-1.2,.45,form.screen));
    display.rotation.y=lerp(.5,-.06,form.screen)+.055*inspect.strength('screen');
    // Stable shots still animate particles and packets. Reuse their exact
    // authored lighting rather than recomputing the perceptual palette.
    if(progress!==cachedProgress){
      cachedProgress=progress;cachedLight=lightingAt(progress);cachedChroma=chromaAt(progress);
    }
    const light=cachedLight,chroma=cachedChroma;
    applyChroma(document.body,chroma);
    materials.copper.color.set(chroma.metal);
    baseRoute.set(chroma.signal);brightRoute.set(chroma.accent);
    key.color.set(chroma.key);rim.color.set(chroma.rim);fill.color.set(chroma.sky);fill.groundColor.set(chroma.ground);scene.fog.color.set(chroma.fog);
    key.position.set(...light.key);
    key.intensity=light.intensity;rim.intensity=light.rim;fill.intensity=light.fill;
    scene.environmentIntensity=light.environment;renderer.toneMappingExposure=light.exposure;
    inspect.update(progress,desired,form,wallTime,closing>.02,scrolling);
    // The optical scanner counter-rotates independently of the motor.
    // The monitor stand adjusts only in response to deliberate inspection.
    core.optics.rotation.z=.13*inspect.strength('optics')+opticalAngle;
    // Structural parts stay seated in normal operation and only articulate
    // when the visitor deliberately inspects their mechanical joints.
    core.cover.position.z=.18*inspect.strength('hub');
    core.cover.rotation.z=.14*inspect.strength('hub');
    core.cradle.rotation.z=.18*inspect.strength('cradle');
    core.optics.position.z=.11*inspect.strength('optics');
    backdrop.dataset.actuatorStroke=core.cover.position.z.toFixed(4);
    display.rotation.x=0;
    backdrop.dataset.opticalAngle=opticalAngle.toFixed(4);
    backdrop.dataset.displayTilt=(-.055*inspect.strength('stand')).toFixed(4);
    // Different components emphasize their own conceptual job routes.
    // Skip off-stage packet work and reuse color objects across frames.
    if(board.visible)for(const [i,packet] of packets.entries()){
      const {mesh,route,routeMaterial}=packet;
      const response=Math.max(...routeParts[i].map(id=>inspect.strength(id)));
      packet.phase=(packet.phase+Math.min(wallTime,.1)*(.18+.24*response))%1;
      mesh.position.copy(route.getPointAt(packet.phase));mesh.position.y+=.055;
      mesh.scale.setScalar(1+.55*response);
      routeMaterial.color.copy(baseRoute).lerp(brightRoute,response);
    }
    const carrierAngle=transmission.update(rotorAngle);
    backdrop.dataset.carrierAngle=carrierAngle.toFixed(4);
    if(board.visible){
      for(const fan of fans){
        const load=inspect.strength(fan.id);
        fan.phase=(fan.phase+dt*(1.6+1.7*load))%(Math.PI*2);
        fan.rotor.rotation.y=fan.phase;
      }
      backdrop.dataset.fanAngles=fans.map(f=>f.phase.toFixed(4)).join(',');
    }
    kinetic.update(rotorAngle,opticalAngle,presence,chroma.accent,board.visible);
    backdrop.dataset.encoderAngle=rotorAngle.toFixed(4);
    core.face.position.z+=.12*inspect.strength('ceramic');
    core.rotor.rotation.z+=.16*inspect.strength('rotor');
    // Emissive queue packets and pointer parallax do not affect the key-light shadow.
    // Reuse the exact shadow map throughout reading holds and camera-only
    // movement. Invalidate on actual caster/light changes, not scroll pixels.
    const nextShadow=[...Object.values(form),closing,...light.key,display.rotation.y,display.rotation.x,core.root.visible?rotorAngle:0,core.root.visible?opticalAngle:0,core.cover.position.z,core.cover.rotation.z,core.cradle.rotation.z,core.optics.position.z];
    if(shadows&&(!sameShadowState(shadowState,nextShadow)||inspect.changed)){
      renderer.shadowMap.needsUpdate=true;shadowState=nextShadow;
    }
    dust.update(progress,elapsed,sceneRatio,ox,oy);
    renderer.info.reset();
    // Profile only on demand; timing queries are asynchronous and never
    // block the normal render path.
    let query=null;
    if(profile&&timer){
      pollGpu();
      if(gpuQueries.length<4){query=gl.createQuery();if(query)gl.beginQuery(timer.TIME_ELAPSED_EXT,query);}
    }
    if(cinema)cinema.render(scene,camera,progress,chroma);else renderer.render(scene,camera);
    backdrop.dataset.renderMode=scrolling?'scroll':'showcase';
    backdrop.dataset.effects='full';
    if(query){gl.endQuery(timer.TIME_ELAPSED_EXT);gpuQueries.push(query);}
    submitted();
    if(firstDraw){
      firstDraw=false;
      canvas.hidden=false;
      if(reduced.matches||!canvas.animate){fallback.hidden=true;}
      else{
        // Keep the poster behind the first completed frame until its fade finishes.
        reveal=canvas.animate([{opacity:0},{opacity:1}],{duration:420,easing:'cubic-bezier(.2,.7,.2,1)'});
        reveal.onfinish=()=>{reveal=null;if(enabled&&!lost)fallback.hidden=true;};
      }
    }
    const presentation=scrollPresentation(desired,progress);
    const style=document.body.style;
    for(const [name,value] of [['--right-mask',presentation.right],['--visual-glimpse',presentation.glimpse]]){
      const next=String(value);if(style.getPropertyValue(name)!==next)style.setProperty(name,next);
    }
    backdrop.dataset.scrollLag=presentation.lag.toFixed(4);
    backdrop.dataset.position=progress.toFixed(3);
    backdrop.dataset.form=[form.spread,form.board,form.screen].map(v=>v.toFixed(3)).join(',');
    backdrop.dataset.drawCalls=String(renderer.info.render.calls);
    backdrop.dataset.triangles=String(renderer.info.render.triangles);
    backdrop.dataset.shadows=String(renderer.shadowMap.enabled);
    backdrop.dataset.pixelRatio=sceneRatio.toFixed(2);
    backdrop.dataset.scrollScale='1.00';
    backdrop.dataset.nativePixelRatio=nativeResolution.toFixed(2);
    if(frameSamples.length>=8){
      const sorted=[...frameSamples].sort((a,b)=>a-b);
      backdrop.dataset.frameP50=sorted[Math.floor((sorted.length-1)*.5)].toFixed(1);
      backdrop.dataset.frameP95=sorted[Math.floor((sorted.length-1)*.95)].toFixed(1);
      backdrop.dataset.frameSamples=String(sorted.length);
    }
    dirty=false;
  }
  function resize(){
    if(lost)return;
    const {width,height}=backdrop.getBoundingClientRect(),budget=width<=760?1050000:5200000;
    nativeResolution=Math.min(devicePixelRatio||1,width<=760?1.4:2,Math.sqrt(budget/Math.max(1,width*height)));
    resolution=nativeResolution;
    shadows=width>760;
    renderer.shadowMap.enabled=shadows;
    key.castShadow=shadows;
    shadowState=null;
    renderer.setPixelRatio(resolution);renderer.setSize(width,height,false);
    camera.aspect=width/Math.max(height,1);camera.fov=width<=760?43:42;camera.updateProjectionMatrix();
    dirty=true;requestFrame();
  }
  function requestFrame(){if(!frame&&enabled&&!document.hidden&&!lost)frame=requestAnimationFrame(tick);}
  function tick(now){
    frame=0;if(!enabled||document.hidden||lost){last=0;return;}
    const scrolling=now<scrollUntil;
    if(scrolling!==scrollMode){scrollMode=scrolling;dirty=true;}
    // Bound outstanding GPU work, not the animation itself. Retry on the
    // next available frame; never freeze the entire duration of a gesture.
    if(!gpuAvailable()){deferredFrames++;dirty=true;requestFrame();return;}
    const wallTime=last?Math.max(0,(now-last)/1000):0;
    const dt=Math.min(wallTime,.1);
    const input=sampleScrollProgress();
    if(input!==desired){desired=input;dirty=true;backdrop.dataset.desired=desired.toFixed(3);}
    const previousProgress=progress;
    if(firstDraw||navigateTo!==null){progress=desired;navigateTo=null;}
    else progress=smoothScrollProgress(progress,desired,wallTime||1/60);
    // A final subpixel change can be smaller than the rounded diagnostic
    // dataset. Still paint the exact destination once; never let the
    // rounding of an instrumentation value decide whether to render.
    if(progress!==previousProgress)dirty=true;
    const ease=1-Math.exp(-Math.max(wallTime,.016)*7);
    ox+=(px-ox)*ease;oy+=(py-oy)*ease;
    const scrollSettling=Math.abs(desired-progress)>.0006;
    const moving=scrollSettling||Math.abs(px-ox)>.01||Math.abs(py-oy)>.01;
    const form=formAt(progress),queueActive=form.board>.65,active=moving||queueActive||inspect.animating||signal.animating;
    const spinning=turbinePresence(form,signalVisibility(progress))>.001;
    if(!scrolling&&spinning&&!active&&!dirty&&last&&wallTime<1/30){requestFrame();return;}
    last=now;elapsed+=dt;
    if(wallTime>0){frameSamples.push(wallTime*1000);if(frameSamples.length>120)frameSamples.shift();}
    if(dirty||active||spinning||scrolling||backdrop.dataset.position!==progress.toFixed(3)){
      const begin=performance.now();draw(wallTime,form,scrolling);
      cpuSamples.push(performance.now()-begin);if(cpuSamples.length>120)cpuSamples.shift();
      reportTiming(now);
    }
    backdrop.dataset.scrollMode=scrolling?'active':scrollSettling?'settling':'idle';
    if(scrolling||active||spinning)requestFrame();else last=0;
  }
  function setMotion(value){
    enabled=!!value&&!lost;
    inspect.enable(enabled);
    if(!enabled&&reveal){reveal.cancel();reveal=null;}
    canvas.hidden=!enabled||firstDraw;fallback.hidden=enabled&&!firstDraw&&!reveal;
    if(!enabled){cancelAnimationFrame(frame);frame=last=0;return;}
    progress=desired;last=0;scrollUntil=0;scrollMode=false;navigateTo=null;
    dirty=true;requestFrame();
  }
  addEventListener('resize',resize);
  const noteScroll=()=>{if(enabled){scrollUntil=performance.now()+170;dirty=true;requestFrame();}};
  addEventListener('scroll',noteScroll,{passive:true});
  addEventListener('wheel',event=>{if(event.deltaY!==0&&!event.ctrlKey)noteScroll();},{passive:true});
  document.addEventListener('path:scroll',event=>{if(desired!==event.detail){desired=event.detail;dirty=true;}backdrop.dataset.desired=desired.toFixed(3);requestFrame();});
  document.addEventListener('path:navigate',event=>{if(enabled){navigateTo=event.detail;dirty=true;requestFrame();}});
  document.addEventListener('path:motion',event=>setMotion(event.detail));
  document.addEventListener('visibilitychange',()=>{last=0;dirty=true;requestFrame();});
  addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'||!enabled)return;
    px=event.clientX/Math.max(innerWidth,1)-.5;py=event.clientY/Math.max(innerHeight,1)-.5;requestFrame();
  },{passive:true});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;setMotion(false);backdrop.dataset.renderer='fallback';document.dispatchEvent(new Event('path:fallback'));});
  backdrop.dataset.sceneBuildMs=String(Math.round(performance.now()-startup));
  resize();backdrop.dataset.renderer='webgl';setMotion(enabled);document.dispatchEvent(new Event('path:ready'));
}
mount().catch(error=>{console.warn('3D unavailable; using the readable experience.',error);canvas.hidden=true;fallback.hidden=false;backdrop.dataset.renderer='fallback';document.dispatchEvent(new Event('path:fallback'));});
