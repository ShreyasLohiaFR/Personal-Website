// Exposed, coaxial planetary reduction stage. 24/12/48 teeth; fixed annulus.
// All axes, center distances and relative angular speeds share the pitch module.
export const transmission=Object.freeze({sun:24,planet:12,ring:48,module:.020,planets:3});
const TAU=Math.PI*2;
export function gearPose(input){
 const {sun,planet,ring}=transmission;
 const carrier=input*sun/(sun+ring);
 return {sun:input,carrier,planet:carrier-(input-carrier)*sun/planet};
}
function toothedPath(THREE,path,count,pitch,inside=false){
 const root=pitch+(inside?.012:-.012),tip=pitch+(inside?-.009:.009);
 for(let i=0;i<count;i++){
  for(const [offset,r] of [[-.50,root],[-.30,root],[-.20,tip],[.20,tip],[.30,root]]){
   const a=(i+offset)*TAU/count*(inside?-1:1),x=r*Math.cos(a),y=r*Math.sin(a);
   if(i===0&&offset===-.50)path.moveTo(x,y);else path.lineTo(x,y);
  }
 }
 path.closePath();
}
function gearGeometry(THREE,count,pitch,bore,internal=false){
 const shape=new THREE.Shape(),hole=new THREE.Path();
 if(internal){shape.absarc(0,0,pitch+.042,0,TAU,false);toothedPath(THREE,hole,count,pitch,true);}
 else{toothedPath(THREE,shape,count,pitch);hole.absarc(0,0,bore,0,TAU,true);}
 shape.holes.push(hole);
 return new THREE.ExtrudeGeometry(shape,{depth:.036,bevelEnabled:true,bevelThickness:.003,bevelSize:.002,bevelSegments:1,curveSegments:32});
}
export function buildTransmission(THREE,parent,materials){
 const {sun,planet,ring,module,planets}=transmission;
 const pitch=n=>n*module/2,orbit=pitch(sun+planet);
 const group=new THREE.Group();group.position.z=.448;parent.add(group);
 const backing=new THREE.Mesh(new THREE.RingGeometry(.17,pitch(ring)+.041,96),materials.frame);backing.position.z=-.023;group.add(backing);
 const annulus=new THREE.Mesh(gearGeometry(THREE,ring,pitch(ring),0,true),materials.frame);
 group.add(annulus);
 const motor=new THREE.Mesh(gearGeometry(THREE,sun,pitch(sun),.175),materials.copper);
 motor.position.z=.003;group.add(motor);
 const wheels=new THREE.InstancedMesh(gearGeometry(THREE,planet,pitch(planet),.037),materials.nickel,planets);
 wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);wheels.frustumCulled=false;group.add(wheels);
 // The output carrier has an annular bearing and three connected spokes
 // behind the visible gears; stationary ring mounts seat on the cover.
 const carrier=new THREE.Group();carrier.position.z=.041;group.add(carrier);
 const disk=new THREE.Mesh(new THREE.RingGeometry(.175,.207,96),materials.frame);carrier.add(disk);
 const pins=new THREE.InstancedMesh(new THREE.CylinderGeometry(.037,.037,.048,16).rotateX(Math.PI/2),materials.frame,planets);
 const arms=new THREE.InstancedMesh(new THREE.BoxGeometry(.184,.037,.018),materials.frame,planets);
 const node=new THREE.Object3D();
 for(let i=0;i<planets;i++){
  const a=i*TAU/planets;
  node.position.set(orbit*Math.cos(a),orbit*Math.sin(a),.012);node.rotation.set(0,0,a);node.updateMatrix();pins.setMatrixAt(i,node.matrix);
  node.position.set((orbit+.19)*.5*Math.cos(a),(orbit+.19)*.5*Math.sin(a),-.05);node.updateMatrix();arms.setMatrixAt(i,node.matrix);
 }
 for(const mesh of [pins,arms]){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();carrier.add(mesh);}
 // These are small internal surfaces; the housing retains its full existing
 // shadows. No independent moving shadow pass is introduced for the gears.
 for(const mesh of [backing,annulus,motor,wheels,disk,pins,arms]){mesh.castShadow=false;mesh.receiveShadow=true;}
 return {update(input){
  const pose=gearPose(input);motor.rotation.z=pose.sun;carrier.rotation.z=pose.carrier;
  for(let i=0;i<planets;i++){
   const a=i*TAU/planets+pose.carrier;
   node.position.set(orbit*Math.cos(a),orbit*Math.sin(a),.003);
   // Twelve teeth divide evenly across the three planet mounting positions.
   node.rotation.set(0,0,pose.planet+i*TAU/planets+Math.PI/planet);
   node.updateMatrix();wheels.setMatrixAt(i,node.matrix);
  }
  wheels.instanceMatrix.needsUpdate=true;return pose.carrier;
 }};
}
export function buildCoolingFan(THREE,parent,x,z,material){
 const group=new THREE.Group();group.position.set(x,1.52,z);parent.add(group);
 const frame=new THREE.Mesh(new THREE.TorusGeometry(.31,.027,8,48),material.frame);frame.rotation.x=-Math.PI/2;group.add(frame);
 const motor=new THREE.Mesh(new THREE.CylinderGeometry(.092,.092,.045,24),material.frame);group.add(motor);
 // Swept blade profiles, mirrored only by rotation about the fixed axle.
 const blade=new THREE.Shape();
 blade.moveTo(.075,-.023);blade.quadraticCurveTo(.185,-.075,.282,-.040);
 blade.lineTo(.275,.025);blade.quadraticCurveTo(.175,.065,.075,.037);blade.closePath();
 const geo=new THREE.ExtrudeGeometry(blade,{depth:.013,bevelEnabled:true,bevelSize:.003,bevelThickness:.002,bevelSegments:1,curveSegments:6});
 geo.rotateX(-Math.PI/2);
 const rotor=new THREE.Group();group.add(rotor);
 const blades=new THREE.InstancedMesh(geo,material.nickel,7),node=new THREE.Object3D();
 for(let i=0;i<7;i++){node.rotation.y=i*TAU/7;node.updateMatrix();blades.setMatrixAt(i,node.matrix);}
 blades.instanceMatrix.needsUpdate=true;blades.computeBoundingSphere();rotor.add(blades);
 // No new shadow-casting moving parts in the tiny fan recess.
 for(const mesh of [frame,motor,blades]){mesh.castShadow=false;mesh.receiveShadow=true;}
 return rotor;
}
