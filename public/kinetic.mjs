// Kinetic instrumentation: small physical joints plus GPU-driven optical/data
// signals. These are conceptual engineering illustrations, not live metrics.
const TAU=Math.PI*2;
export function shutterPose(index,clock,amount=1){
 const a=index*TAU/12;
 const wave=.5+.5*Math.sin(clock*1.65-a*2);
 return {angle:a,radius:1.92+.10*wave*amount,rotation:a+.50*wave*amount,stroke:wave*amount};
}
export function createKineticInstrumentation(THREE,{core,board,monitor,packets,metal}){
 const tint=new THREE.Color(0xa6d9e6);
 const clock={value:0},strength={value:1};
 // A single indexed surface carries the two independently sweeping
 // segmented optical tracks. The bands are thin, physical inlays.
 const positions=[],tracks=[],indices=[];
 for(const [track,radius,width] of [[0,2.19,.028],[1,1.70,.035]]){
  const start=positions.length/3;
  for(let i=0;i<=144;i++){
   const a=i*TAU/144;
   for(const r of [radius-width*.5,radius+width*.5]){
    positions.push(r*Math.cos(a),r*Math.sin(a),.192);tracks.push(track);
   }
   if(i<144){const k=start+i*2;indices.push(k,k+1,k+2,k+2,k+1,k+3);}
  }
 }
 const rings=new THREE.BufferGeometry();
 rings.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 rings.setAttribute('track',new THREE.Float32BufferAttribute(tracks,1));rings.setIndex(indices);
 const scanner=new THREE.Mesh(rings,new THREE.ShaderMaterial({
  uniforms:{clock,strength,tint:{value:tint}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:`attribute float track;varying vec2 xy;varying float band;void main(){xy=position.xy;band=track;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float clock;uniform float strength;uniform vec3 tint;varying vec2 xy;varying float band;
   void main(){float a=atan(xy.y,xy.x)/6.2831853;
    float sweep=fract(a*(1.-2.*band)-clock*(.16+.075*band));
    float head=exp(-pow(min(sweep,1.-sweep)*13.,2.));
    float tail=exp(-sweep*7.)*(1.-smoothstep(.35,.48,sweep));
    float dash=smoothstep(.10,.19,fract(a*(72.-24.*band)))*(1.-smoothstep(.78,.90,fract(a*(72.-24.*band))));
    float alpha=strength*dash*(.13+.87*max(head,tail*.65));
    if(alpha<.015)discard;gl_FragColor=vec4(tint*(.62+2.4*head+tail),alpha);
   }`
 }));
 core.face.add(scanner);
 // Twelve individual solid sensor shutters form a synchronized traveling wave.
 // They are instanced, with rigid metal material and one matrix upload.
 const shutters=new THREE.InstancedMesh(new THREE.BoxGeometry(.185,.052,.034),metal,12);
 shutters.instanceMatrix.setUsage(THREE.DynamicDrawUsage);shutters.frustumCulled=false;core.face.add(shutters);
 const joint=new THREE.Object3D();
 // Encode complete normalized route distances once. Shader pulses are synced
 // to the existing five moving task packets, rather than invented telemetry.
 const p=[],u=[],routeIds=[],ix=[];
 packets.forEach(({route},routeIndex)=>{
  let total=0;const lengths=route.curves.map(c=>c.getLength());const length=lengths.reduce((a,b)=>a+b,0);
  route.curves.forEach((curve,i)=>{
   const a=curve.getPoint(0),b=curve.getPoint(1),dx=b.x-a.x,dz=b.z-a.z,span=Math.hypot(dx,dz)||1;
   const nx=-dz/span*.032,nz=dx/span*.032,start=p.length/3;
   for(const [v,d] of [[a,total/length],[b,(total+lengths[i])/length]]){
    p.push(v.x+nx,v.y+.025,v.z+nz,v.x-nx,v.y+.025,v.z-nz);u.push(d,d);routeIds.push(routeIndex,routeIndex);
   }
   ix.push(start,start+1,start+2,start+2,start+1,start+3);total+=lengths[i];
  });
 });
 const traces=new THREE.BufferGeometry();
 traces.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
 traces.setAttribute('distanceAlong',new THREE.Float32BufferAttribute(u,1));
 traces.setAttribute('routeId',new THREE.Float32BufferAttribute(routeIds,1));traces.setIndex(ix);
 const phases=new Float32Array(packets.length);
 const dataFlow=new THREE.Mesh(traces,new THREE.ShaderMaterial({
  uniforms:{phases:{value:phases},tint:{value:tint}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:`attribute float distanceAlong;attribute float routeId;varying float distanceOnRoute;varying float id;void main(){distanceOnRoute=distanceAlong;id=routeId;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float phases[5];uniform vec3 tint;varying float distanceOnRoute;varying float id;
   void main(){float phase=phases[0];if(id>.5)phase=phases[1];if(id>1.5)phase=phases[2];if(id>2.5)phase=phases[3];if(id>3.5)phase=phases[4];
    float lag=phase-distanceOnRoute;
    float tail=step(0.,lag)*exp(-lag*12.)*(1.-smoothstep(.24,.42,lag));
    float lead=exp(-abs(lag)*55.);float wave=max(tail*.8,lead);
    if(wave<.025)discard;gl_FragColor=vec4(tint*(.85+2.1*wave),wave);
   }`
 }));
 board.add(dataFlow);
 // An inset segmented signal bar below the real FinTrack screenshot.
 // No fake dashboard data and no changes to the screenshot itself.
 const bezel=new THREE.Mesh(new THREE.PlaneGeometry(2.1,.026),new THREE.ShaderMaterial({
  uniforms:{clock,tint:{value:tint}},transparent:true,depthWrite:false,
  vertexShader:`varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float clock;uniform vec3 tint;varying vec2 vUV;void main(){
   float cell=floor(vUV.x*42.);float x=fract(vUV.x*42.);
   float gap=smoothstep(.09,.18,x)*(1.-smoothstep(.82,.91,x));
   float pulse=pow(.5+.5*cos(cell*.36-clock*3.),5.);
   float alpha=gap*(.2+.8*pulse);if(alpha<.04)discard;
   gl_FragColor=vec4(tint*(.6+1.8*pulse),alpha);
  }`
 }));
 bezel.position.set(0,-1.444,.109);monitor.add(bezel);
 // Small decorative joints and self-lit inlays never invalidate shadow maps.
 for(const mesh of [scanner,shutters,dataFlow,bezel]){mesh.castShadow=false;mesh.receiveShadow=mesh===shutters;}
 return {update(time,presence,color,boardVisible){
  clock.value=time;strength.value=presence;tint.set(color);
  scanner.visible=shutters.visible=presence>.005;
  if(shutters.visible){
   for(let i=0;i<12;i++){
    const {angle,radius,rotation}=shutterPose(i,time,presence);
    joint.position.set(radius*Math.cos(angle),radius*Math.sin(angle),.225);
    joint.rotation.set(0,0,rotation);joint.updateMatrix();shutters.setMatrixAt(i,joint.matrix);
   }
   shutters.instanceMatrix.needsUpdate=true;
  }
  if(boardVisible)packets.forEach((packet,i)=>{phases[i]=packet.phase;});
  return shutterPose(0,time,presence).stroke;
 }};
}
