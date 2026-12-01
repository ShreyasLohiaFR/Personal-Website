// Bounded damped spring simulation in the artwork's local coordinate space.
// The pointer is a 3D ray, not a screen-space offset for the entire object.
export function createParticleFlow(count){
 const offsets=new Float32Array(count*3),velocities=new Float32Array(count*3);
 let energy=0;
 const maxDisplacement=.62,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function step(fields,weights,ray,seconds){
  const dt=clamp(seconds||1/60,1/240,.10),steps=Math.ceil(dt/.016),h=dt/steps;
  if(!ray&&energy<.00005)return false;
  const active=!!ray,origin=ray?.origin||[0,0,0],direction=ray?.direction||[0,0,1],drag=ray?.velocity||[0,0,0];
  let peak=0;
  for(let i=0;i<offsets.length;i+=3){
   const bx=fields[0][i]*weights[0]+fields[1][i]*weights[1]+fields[2][i]*weights[2]+fields[3][i]*weights[3];
   const by=fields[0][i+1]*weights[0]+fields[1][i+1]*weights[1]+fields[2][i+1]*weights[2]+fields[3][i+1]*weights[3];
   const bz=fields[0][i+2]*weights[0]+fields[1][i+2]*weights[1]+fields[2][i+2]*weights[2]+fields[3][i+2]*weights[3];
   let ox=offsets[i],oy=offsets[i+1],oz=offsets[i+2],vx=velocities[i],vy=velocities[i+1],vz=velocities[i+2];
   for(let j=0;j<steps;j++){
    let fx=-38*ox,fy=-38*oy,fz=-38*oz;
    if(active){
     const dx=bx+ox-origin[0],dy=by+oy-origin[1],dz=bz+oz-origin[2],t=dx*direction[0]+dy*direction[1]+dz*direction[2];
     const rx=dx-t*direction[0],ry=dy-t*direction[1],rz=dz-t*direction[2],dist=Math.hypot(rx,ry,rz);
     if(dist<.74&&t>0){
      const fall=(1-dist/.74)**2,inv=1/Math.max(.08,dist),push=22*fall*inv;
      const swirl=16*fall*inv;
      fx+=push*rx+swirl*(direction[1]*rz-direction[2]*ry)+fall*clamp(drag[0]*2.3,-16,16);
      fy+=push*ry+swirl*(direction[2]*rx-direction[0]*rz)+fall*clamp(drag[1]*2.3,-16,16);
      fz+=push*rz+swirl*(direction[0]*ry-direction[1]*rx)+fall*clamp(drag[2]*2.3,-16,16);
     }
    }
    const damping=Math.exp(-8.5*h);
    vx=(vx+fx*h)*damping;vy=(vy+fy*h)*damping;vz=(vz+fz*h)*damping;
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
