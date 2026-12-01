import {decodeMark,contactMarkSize} from './contact-marks.mjs';
export const signalModes=Object.freeze(['idle','github','linkedin','resume']);
export const markDepth=Object.freeze({github:.78,linkedin:.72,resume:.58});
export const markScale=Object.freeze({github:3.72,linkedin:3.45,resume:3.72});
const tau=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x));
export function signalVisibility(progress){
 const t=clamp((progress-4.47)/.48);return t*t*(3-2*t);
}
const rnd=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x);};
// Each boundary includes the holes cut out of the original brand mask.
// Particles on those walls occupy the full extrusion depth.
export function markSurface(mode){
 const size=contactMarkSize,cells=decodeMark(mode).sort((a,b)=>b[1]-a[1]||a[0]-b[0]);
 const filled=new Set(cells.map(([x,y])=>y*size+x));
 const has=(x,y)=>x>=0&&x<size&&y>=0&&y<size&&filled.has(y*size+x);
 const walls=[];
 for(const [x,y] of cells){
  for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
   if(!has(x+dx,y+dy))walls.push({x,y,dx,dy});
  }
 }
 return {cells,walls};
}
export function signalPoints(count=14400){
 const fields=Object.fromEntries(signalModes.map(k=>[k,new Float32Array(count*3)]));
 const normals=Object.fromEntries(signalModes.slice(1).map(k=>[k,new Float32Array(count*3)]));
 const seeds=new Float32Array(count),size=contactMarkSize;
 const targets=Object.fromEntries(signalModes.slice(1).map(mode=>[mode,markSurface(mode)]));
 const front=Math.floor(count*.52),rear=Math.floor(count*.23),side=count-front-rear;
 for(let i=0;i<count;i++){
  const u=(i+.5)/count,a=i*2.399963229728653,j=rnd(i+9),k=rnd(i+97),r=rnd(i+318);
  seeds[i]=j;
  const y=2*u-1,h=Math.sqrt(1-y*y),radius=1.77+.10*Math.cos(a*3+u*tau*4)+.12*(j-.5);
  fields.idle.set([radius*h*Math.cos(a),radius*y,radius*h*Math.sin(a)],i*3);
  for(const mode of signalModes.slice(1)){
   const {cells,walls}=targets[mode],scale=markScale[mode],depth=markDepth[mode];
   let x,y,z,nx=0,ny=0,nz=0;
   if(i<front+rear){
    const isFront=i<front,local=isFront?i:i-front,total=isFront?front:rear;
    const cell=cells[Math.min(cells.length-1,Math.floor((local+.5)/Math.max(1,total)*cells.length))];
    x=cell[0]+.12+.76*k;y=cell[1]+.12+.76*r;
    z=(isFront?1:-1)*depth*.5+(j-.5)*.012;
    nz=isFront?1:-1;
   }else{
    // The outer perimeter and the inside of every cut-out are solid depth walls.
    const wall=walls[Math.min(walls.length-1,Math.floor((i-front-rear+.5)/Math.max(1,side)*walls.length))];
    x=wall.x+(wall.dx<0?.035:wall.dx>0?.965:.12+.76*k);
    y=wall.y+(wall.dy<0?.035:wall.dy>0?.965:.12+.76*k);
    z=(r-.5)*depth;nx=wall.dx;ny=-wall.dy;
   }
   fields[mode].set([(x/size-.5)*scale,(.5-y/size)*scale,z],i*3);
   normals[mode].set([nx,ny,nz],i*3);
  }
 }
 return {fields,seeds,normals};
}
