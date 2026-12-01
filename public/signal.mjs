import {decodeMark,contactMarkSize} from './contact-marks.mjs';
// Deterministic morph targets: the idle signal sphere becomes each destination's
// recognizable vector silhouette. Mode names agree with the actual contact links.
export const signalModes=Object.freeze(['idle','github','linkedin','resume']);
const tau=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x));
export function signalVisibility(progress){
 const t=clamp((progress-4.47)/.48);return t*t*(3-2*t);
}
const rnd=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x);};
export function signalPoints(count=6400){
 const fields=Object.fromEntries(signalModes.map(k=>[k,new Float32Array(count*3)]));
 const seeds=new Float32Array(count),size=contactMarkSize;
 // Keep a vertical ordering so morphs read as a coherent settling movement
 // instead of particles repeatedly crossing the entire composition.
 const targets=Object.fromEntries(signalModes.slice(1).map(mode=>{
  const cells=decodeMark(mode).sort((a,b)=>b[1]-a[1]||a[0]-b[0]);
  return [mode,cells];
 }));
 for(let i=0;i<count;i++){
  const u=(i+.5)/count,a=i*2.399963229728653,j=rnd(i+9),k=rnd(i+97),r=rnd(i+318);
  seeds[i]=j;
  const y=2*u-1,h=Math.sqrt(1-y*y),radius=1.77+.10*Math.cos(a*3+u*tau*4)+.12*(j-.5);
  fields.idle.set([radius*h*Math.cos(a),radius*y,radius*h*Math.sin(a)],i*3);
  for(const mode of signalModes.slice(1)){
   const cells=targets[mode];
   // Stratified sampling keeps all logo strokes and negative spaces intact.
   const cell=cells[Math.min(cells.length-1,Math.floor(u*cells.length))];
   const scale=mode==='linkedin'?3.45:3.72;
   const x=(cell[0]+.16+.68*k)/size-.5,y=.5-(cell[1]+.16+.68*r)/size;
   fields[mode].set([x*scale,y*scale,(j-.5)*.042],i*3);
  }
 }
 return {fields,seeds};
}
