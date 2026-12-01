import {decodeMark,contactMarkSize} from './contact-marks.mjs';
import {sculptCat,sculptResume} from './sculpture.mjs';
import {bakedCat} from './sculpture-samples.mjs';
export const signalModes=Object.freeze(['idle','github','linkedin','resume']);
export const markDepth=Object.freeze({github:1.68,linkedin:.90,resume:.40});
export const markScale=Object.freeze({github:3.72,linkedin:3.45,resume:3.72});
const tau=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x));
export function signalVisibility(progress){
 const t=clamp((progress-4.47)/.48);return t*t*(3-2*t);
}
const rnd=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x);};
export function markSurface(mode){
 const size=contactMarkSize,cells=decodeMark(mode).sort((a,b)=>b[1]-a[1]||a[0]-b[0]);
 const filled=new Set(cells.map(([x,y])=>y*size+x));
 const has=(x,y)=>x>=0&&x<size&&y>=0&&y<size&&filled.has(y*size+x);
 const walls=[];
 for(const [x,y] of cells){
  for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])if(!has(x+dx,y+dy))walls.push({x,y,dx,dy});
 }
 return {cells,walls,has};
}
// Rounded, solid LinkedIn monolith: evaluate the distance to the nearest
// unfilled cell, including both letter cut-outs, to produce curved bevels.
function linkedin(count){
 const {cells,walls,has}=markSurface('linkedin'),size=contactMarkSize,scale=markScale.linkedin,depth=markDepth.linkedin,bevel=.11;
 const p=new Float32Array(count*3),normals=new Float32Array(count*3),detail=new Float32Array(count);
 const front=Math.floor(count*.50),rear=Math.floor(count*.22),side=count-front-rear;
 const candidates=cells.map(([x,y])=>{
  const empty=[];for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++)if(!has(x+dx,y+dy))empty.push([x+dx,y+dy]);
  return empty;
 });
 for(let i=0;i<count;i++){
  const j=rnd(i+9),k=rnd(i+97),r=rnd(i+318);
  let x,y,z,nx=0,ny=0,nz=0;
  if(i<front+rear){
   const isFront=i<front,local=isFront?i:i-front,total=isFront?front:rear;
   const index=Math.min(cells.length-1,Math.floor((local+.5)/Math.max(1,total)*cells.length)),cell=cells[index];
   x=cell[0]+.10+.80*k;y=cell[1]+.10+.80*r;
   let dist=Infinity,gx=0,gy=0;
   for(const [ex,ey] of candidates[index]){
    const dx=x-Math.max(ex,Math.min(ex+1,x)),dy=y-Math.max(ey,Math.min(ey+1,y)),d=Math.hypot(dx,dy);
    if(d<dist){dist=d;gx=dx;gy=dy;}
   }
   const t=clamp(dist*scale/size/bevel),curve=Math.sqrt(Math.max(.0001,1-(1-t)**2)),sign=isFront?1:-1;
   z=sign*(depth*.5-bevel+bevel*curve)+(j-.5)*.008;
   const slope=(1-t)/curve,inv=1/Math.max(.001,dist);
   nx=t<1?-gx*inv*slope:0;ny=t<1?gy*inv*slope:0;nz=sign;
  }else{
   const wall=walls[Math.min(walls.length-1,Math.floor((i-front-rear+.5)/Math.max(1,side)*walls.length))];
   x=wall.x+(wall.dx<0?.025:wall.dx>0?.975:.08+.84*k);
   y=wall.y+(wall.dy<0?.025:wall.dy>0?.975:.08+.84*k);
   z=(r-.5)*(depth-2*bevel);nx=wall.dx;ny=-wall.dy;
  }
  p.set([(x/size-.5)*scale,(.5-y/size)*scale,z],i*3);
  const len=Math.hypot(nx,ny,nz)||1;normals.set([nx/len,ny/len,nz/len],i*3);
 }
 return {positions:p,normals,detail};
}
export function signalPoints(count=14400){
 const idle=new Float32Array(count*3),seeds=new Float32Array(count);
 for(let i=0;i<count;i++){
  const u=(i+.5)/count,a=i*2.399963229728653,j=rnd(i+9),y=2*u-1,h=Math.sqrt(1-y*y),radius=1.77+.10*Math.cos(a*3+u*tau*4)+.12*(j-.5);
  seeds[i]=j;idle.set([radius*h*Math.cos(a),radius*y,radius*h*Math.sin(a)],i*3);
 }
 const cat=count===14400?bakedCat():sculptCat(count),block=linkedin(count),resume=sculptResume(count);
 // Recenter the asymmetric cat to balance its body and curled tail in frame.
 for(let i=0;i<count;i++)cat.positions[i*3]-=.20;
 return {fields:{idle,github:cat.positions,linkedin:block.positions,resume:resume.positions},seeds,
  normals:{github:cat.normals,linkedin:block.normals,resume:resume.normals},resumeDetail:resume.detail};
}
