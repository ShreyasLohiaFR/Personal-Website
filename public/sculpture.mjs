// Authored sculptural fields. The cat is an original interpretation of
// GitHub's cat silhouette, rather than a flat brand stamp or copied mascot mesh.
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smoothMin=(a,b,k)=>{const h=clamp(.5+.5*(b-a)/k,0,1);return mix(b,a,h)-k*h*(1-h);};
const smoothMax=(a,b,k)=>-smoothMin(-a,-b,k);
function ell(x,y,z,cx,cy,cz,rx,ry,rz){
 x=(x-cx)/rx;y=(y-cy)/ry;z=(z-cz)/rz;
 const a=Math.hypot(x,y,z),b=Math.hypot(x/rx,y/ry,z/rz);
 return b>1e-8?a*(a-1)/b:-Math.min(rx,ry,rz);
}
function capsule(x,y,z,a,b,r1,r2=r1){
 const vx=b[0]-a[0],vy=b[1]-a[1],vz=b[2]-a[2],px=x-a[0],py=y-a[1],pz=z-a[2];
 const t=clamp((px*vx+py*vy+pz*vz)/(vx*vx+vy*vy+vz*vz),0,1);
 return Math.hypot(px-vx*t,py-vy*t,pz-vz*t)-mix(r1,r2,t);
}
const tails=[[.48,-1.04,-.48],[.94,-.99,-.52],[1.28,-.77,-.47],[1.48,-.41,-.35],[1.47,-.06,-.22],[1.29,.13,-.04],[1.11,.04,.04]];
export function catField(x,y,z){
 // Large sculpted skull, softly defined cheeks, compact seated body and paws.
 let d=ell(x,y,z,0,.48,0,1.04,.87,.75);
 d=smoothMin(d,ell(x,y,z,0,-.81,-.12,.66,.79,.61),.30);
 d=smoothMin(d,ell(x,y,z,0,-.26,-.02,.52,.51,.48),.20);
 for(const side of [-1,1]){
  // Curved taper from wide roots to narrow rounded ear tips.
  const X=side*x;
  const ear=capsule(X,y,z,[.55,1.03,-.05],[.83,1.78,-.18],.41,.043);
  d=smoothMin(d,ear,.18);
  d=smoothMin(d,ell(x,y,z,side*.53,-1.33,.17,.38,.29,.43),.14);
  d=smoothMin(d,ell(x,y,z,side*.35,-.89,.35,.23,.49,.26),.10);
  // Shallow carved ear bowls, and the eye sockets in the curved face.
  d=smoothMax(d,-ell(X,y,z,.68,1.37,.19,.21,.35,.22),.065);
  d=smoothMax(d,-ell(X,y,z,.40,.60,.69,.235,.142,.21),.055);
 }
 for(let i=0;i<tails.length-1;i++)d=smoothMin(d,capsule(x,y,z,tails[i],tails[i+1],.18-i*.013,.167-i*.013),.12);
 d=smoothMin(d,ell(x,y,z,0,.18,.69,.45,.31,.19),.12);
 // Gentle mouth incision and nose; no anthropomorphic or cartoon eyes.
 d=smoothMax(d,-capsule(x,y,z,[-.13,.09,.846],[.13,.09,.846],.028),.025);
 d=smoothMin(d,ell(x,y,z,0,.255,.858,.115,.074,.066),.03);
 return d;
}
function rng(n){let s=n>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
// Cast rays from a surrounding sphere toward the volume. A fixed seed gives
// stable surface samples on both sides of the sculpture, plus actual normals.
export function sculptCat(count){
 const rand=rng(85117),positions=new Float32Array(count*3),normals=new Float32Array(count*3);
 const eps=.004;let n=0,attempts=0;
 while(n<count&&attempts++<count*28){
  const sy=rand()*2-1,a=rand()*Math.PI*2,h=Math.sqrt(1-sy*sy);
  const dx=h*Math.cos(a),dy=sy,dz=h*Math.sin(a);
  // Orthogonal disk sampling avoids concentrating all rays at the origin.
  const ux=-Math.sin(a),uz=Math.cos(a),vx=dy*uz,vy=dz*ux-dx*uz,vz=-dy*ux;
  const radius=2.03*Math.sqrt(rand()),angle=rand()*Math.PI*2;
  const offX=radius*(Math.cos(angle)*ux+Math.sin(angle)*vx),offY=radius*Math.sin(angle)*vy,offZ=radius*(Math.cos(angle)*uz+Math.sin(angle)*vz);
  let t=0,hit=false,x=0,y=0,z=0;
  for(let j=0;j<64&&t<7.8;j++){
   x=dx*(3.8-t)+offX;y=dy*(3.8-t)+offY;z=dz*(3.8-t)+offZ;
   const d=catField(x,y,z);
   if(d<.006){hit=true;break;}
   t+=Math.max(.008,d*.75);
  }
  if(!hit)continue;
  const nx=catField(x+eps,y,z)-catField(x-eps,y,z),ny=catField(x,y+eps,z)-catField(x,y-eps,z),nz=catField(x,y,z+eps)-catField(x,y,z-eps);
  const len=Math.hypot(nx,ny,nz)||1;
  positions.set([x,y,z],n*3);normals.set([nx/len,ny/len,nz/len],n*3);n++;
 }
 if(n<count)throw Error('Sculpture sampler did not fill all particles');
 // Stable vertical ordering coordinates the sphere-to-sculpture handoff.
 const order=Array.from({length:count},(_,i)=>i).sort((a,b)=>positions[a*3+1]-positions[b*3+1]);
 const p=new Float32Array(count*3),normal=new Float32Array(count*3);
 for(let i=0;i<count;i++){p.set(positions.subarray(order[i]*3,order[i]*3+3),i*3);normal.set(normals.subarray(order[i]*3,order[i]*3+3),i*3);}
 return {positions:p,normals:normal};
}

// A folded, gently bowed paper sculpture, not a wireframe icon. Its corner
// is a separate triangular surface, and printed details are raised geometry.
export function sculptResume(count){
 const rand=rng(2401),p=new Float32Array(count*3),normals=new Float32Array(count*3),detail=new Float32Array(count);
 const halfW=1.17,halfH=1.60,fold=.69;
 const bow=(x,y)=>.08*(x*x-.48)+.035*Math.sin(y*1.2);
 const front=(x,y)=>.09+bow(x,y);
 function point(i,x,y,z,nx,ny,nz,feature=0){
  p.set([x,y,z],i*3);const len=Math.hypot(nx,ny,nz)||1;normals.set([nx/len,ny/len,nz/len],i*3);detail[i]=feature;
 }
 const inside=(x,y)=>x+y<=halfW+halfH-fold;
 const sample=()=>{let x,y;do{x=(rand()*2-1)*halfW;y=(rand()*2-1)*halfH;}while(!inside(x,y));return [x,y];};
 const a=Math.floor(count*.45),b=Math.floor(count*.65),c=Math.floor(count*.75),d=Math.floor(count*.83);
 const edges=[[-halfW,-halfH,halfW,-halfH],[halfW,-halfH,halfW,halfH-fold],[halfW,halfH-fold,halfW-fold,halfH],[halfW-fold,halfH,-halfW,halfH],[-halfW,halfH,-halfW,-halfH]];
 const lines=[[-.78,.51,.74],[-.78,.25,.86],[-.78,-.01,.61],[-.78,-.36,.85],[-.78,-.60,.73],[-.78,-.84,.86],[-.78,-1.12,.48]];
 for(let i=0;i<count;i++){
  if(i<a||i<b){
   const [x,y]=sample(),isFront=i<a;
   const sign=isFront?1:-1;
   point(i,x,y,front(x,y)-(isFront?0:.18),-sign*.16*x,-sign*.042*Math.cos(y*1.2),sign);
  }else if(i<c){
   const e=edges[i%edges.length],t=rand(),x=mix(e[0],e[2],t),y=mix(e[1],e[3],t);
   point(i,x,y,front(x,y)-.18*rand(),e[3]-e[1],-(e[2]-e[0]),0,.25);
  }else if(i<d){
   // Turned-back triangular flap has a raised tip and real angular surface.
   let u=rand(),v=rand();if(u+v>1){u=1-u;v=1-v;}
   const x=halfW-fold+fold*u,y=halfH-fold+fold*v;
   // Normal of the actual bowed page plus raised triangular fold.
   point(i,x,y,front(x,y)+.20*(1-u-v)+.025,.20/fold-.16*x,.20/fold-.042*Math.cos(y*1.2),1,.30);
  }else if(i<Math.floor(count*.88)){
   const angle=rand()*Math.PI*2,r=.21*Math.sqrt(rand()),x=-.62+r*Math.cos(angle),y=1.04+r*Math.sin(angle);
   point(i,x,y,front(x,y)+.035,0,0,1,1);
  }else{
   const l=lines[i%lines.length],x=mix(l[0],l[2],rand()),y=l[1]+(rand()-.5)*.045;
   point(i,x,y,front(x,y)+.045,0,0,1,1);
  }
 }
 return {positions:p,normals,detail};
}
