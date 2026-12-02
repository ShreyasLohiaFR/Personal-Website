// Functional instrumentation: optical encoders and visible task traffic.
// No independently oscillating trim or invented telemetry.
const TAU=Math.PI*2;
export function encoderTurns(rotorAngle,opticalAngle){return [rotorAngle/TAU,opticalAngle/TAU];}
export function createKineticInstrumentation(THREE,{core,board,packets}){
 const tint=new THREE.Color(0xa6d9e6);
 const encoder={value:new THREE.Vector2()},strength={value:1};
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
  uniforms:{encoder,strength,tint:{value:tint}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:`attribute float track;varying vec2 xy;varying float band;void main(){xy=position.xy;band=track;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec2 encoder;uniform float strength;uniform vec3 tint;varying vec2 xy;varying float band;
   void main(){float a=atan(xy.y,xy.x)/6.2831853;
    float sweep=fract(a-mix(encoder.x,encoder.y,band));
    float head=exp(-pow(min(sweep,1.-sweep)*13.,2.));
    float tail=exp(-sweep*7.)*(1.-smoothstep(.35,.48,sweep));
    float dash=smoothstep(.10,.19,fract(a*(72.-24.*band)))*(1.-smoothstep(.78,.90,fract(a*(72.-24.*band))));
    float alpha=strength*dash*(.13+.87*max(head,tail*.65));
    if(alpha<.015)discard;gl_FragColor=vec4(tint*(.62+2.4*head+tail),alpha);
   }`
 }));
 core.face.add(scanner);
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
 // Optical readout and data trails are self-lit and never cast shadows.
 scanner.castShadow=false;dataFlow.castShadow=false;
 return {update(rotorAngle,opticalAngle,presence,color,boardVisible){
  encoder.value.set(...encoderTurns(rotorAngle,opticalAngle));strength.value=presence;tint.set(color);
  scanner.visible=presence>.005;
  if(boardVisible)packets.forEach((packet,i)=>{phases[i]=packet.phase;});
 }};
}
