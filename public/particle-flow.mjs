// Bounded damped spring simulation in the artwork's local coordinate space.
// The pointer is a 3D ray, not a screen-space offset for the entire object.
// Slightly softer restoring force, broader interaction and a longer fluid wake.
export const particleTuning=Object.freeze({radius:.94,maxDisplacement:.80,spring:31,damping:7.4,push:28,swirl:23,drag:3.1,dragLimit:20});
export function createParticleFlow(count){
 const offsets=new Float32Array(count*3),velocities=new Float32Array(count*3);
 let energy=0;
 const {radius,maxDisplacement,spring,damping,push:repulsion,swirl:rotation,drag:dragGain,dragLimit}=particleTuning,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function step(fields,weights,ray,seconds){
  const dt=clamp(seconds||1/60,1/240,.10),steps=Math.ceil(dt/.016),h=dt/steps;
  if(!ray&&energy<.00005)return false;
  const active=!!ray,origin=ray?.origin||[0,0,0],direction=ray?.direction||[0,0,1],drag=ray?.velocity||[0,0,0];
  const decay=Math.exp(-damping*h);
  const dragX=clamp(drag[0]*dragGain,-dragLimit,dragLimit),dragY=clamp(drag[1]*dragGain,-dragLimit,dragLimit),dragZ=clamp(drag[2]*dragGain,-dragLimit,dragLimit);
  let peak=0;
  for(let i=0;i<offsets.length;i+=3){
   if(!active&&offsets[i]===0&&offsets[i+1]===0&&offsets[i+2]===0&&velocities[i]===0&&velocities[i+1]===0&&velocities[i+2]===0)continue;
   const bx=active?fields[0][i]*weights[0]+fields[1][i]*weights[1]+fields[2][i]*weights[2]+fields[3][i]*weights[3]:0;
   const by=active?fields[0][i+1]*weights[0]+fields[1][i+1]*weights[1]+fields[2][i+1]*weights[2]+fields[3][i+1]*weights[3]:0;
   const bz=active?fields[0][i+2]*weights[0]+fields[1][i+2]*weights[1]+fields[2][i+2]*weights[2]+fields[3][i+2]*weights[3]:0;
   let ox=offsets[i],oy=offsets[i+1],oz=offsets[i+2],vx=velocities[i],vy=velocities[i+1],vz=velocities[i+2];
   for(let j=0;j<steps;j++){
    let fx=-spring*ox,fy=-spring*oy,fz=-spring*oz;
    if(active){
     const dx=bx+ox-origin[0],dy=by+oy-origin[1],dz=bz+oz-origin[2],t=dx*direction[0]+dy*direction[1]+dz*direction[2];
     const rx=dx-t*direction[0],ry=dy-t*direction[1],rz=dz-t*direction[2],dist=Math.hypot(rx,ry,rz);
     if(dist<radius&&t>0){
      const fall=(1-dist/radius)**2,inv=1/Math.max(.08,dist),push=repulsion*fall*inv;
      const swirl=rotation*fall*inv;
      fx+=push*rx+swirl*(direction[1]*rz-direction[2]*ry)+fall*dragX;
      fy+=push*ry+swirl*(direction[2]*rx-direction[0]*rz)+fall*dragY;
      fz+=push*rz+swirl*(direction[0]*ry-direction[1]*rx)+fall*dragZ;
     }
    }
    vx=(vx+fx*h)*decay;vy=(vy+fy*h)*decay;vz=(vz+fz*h)*decay;
    ox+=vx*h;oy+=vy*h;oz+=vz*h;
    const length=Math.hypot(ox,oy,oz);
    if(length>maxDisplacement){const s=maxDisplacement/length;ox*=s;oy*=s;oz*=s;vx*=.65;vy*=.65;vz*=.65;}
   }
   offsets[i]=ox;offsets[i+1]=oy;offsets[i+2]=oz;
   velocities[i]=vx;velocities[i+1]=vy;velocities[i+2]=vz;
   peak=Math.max(peak,Math.abs(ox)+Math.abs(oy)+Math.abs(oz),.12*(Math.abs(vx)+Math.abs(vy)+Math.abs(vz)));
  }
  energy=peak;
  if(!active&&energy<.00005){offsets.fill(0);velocities.fill(0);energy=0;}
  return true;
 }
 return {offsets,step,reset(){offsets.fill(0);velocities.fill(0);energy=0;},get energy(){return energy;}};
}
