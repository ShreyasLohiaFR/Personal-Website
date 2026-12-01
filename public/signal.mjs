// Deterministic point distributions for the final chapter. No external artwork,
// physics dependency or random runtime allocation. Each destination is an
// abstract engineering motif, not an imitation of a third-party brand mark.
export const signalModes = Object.freeze(['idle','network','collaboration','document']);
const tau=2*Math.PI, mix=(a,b,t)=>a+(b-a)*t;
const clamp=x=>Math.max(0,Math.min(1,x));
export function signalVisibility(progress){
 const t=clamp((progress-4.47)/.48);
 return t*t*(3-2*t);
}
export function signalPoints(count=2600){
 const fields=Object.fromEntries(signalModes.map(k=>[k,new Float32Array(count*3)]));
 const seeds=new Float32Array(count);
 const rnd=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x);};
 for(let i=0;i<count;i++){
  const u=(i+.5)/count, a=i*2.399963229728653, j=rnd(i+9), k=rnd(i+97), r=rnd(i+318);
  seeds[i]=j;
  // A hollow, ribbed signal sphere with subtle internal depth.
  const y=2*u-1,h=Math.sqrt(1-y*y),radius=1.77+.10*Math.cos(a*3+u*tau*4)+.12*(j-.5);
  fields.idle.set([radius*h*Math.cos(a),radius*y,radius*h*Math.sin(a)],i*3);
  // A distributed mesh: seven vertices and connecting filaments.
  const nodes=[[-1.5,.95,.24],[1.48,1.02,-.16],[-1.58,-.85,-.15],[1.52,-.88,.30],[0,.15,.5],[0,1.64,-.1],[0,-1.56,-.3]];
  const edges=[[0,4],[1,4],[2,4],[3,4],[4,5],[4,6],[0,5],[1,5],[2,6],[3,6],[0,2],[1,3],[0,1],[2,3]];
  const e=edges[i%edges.length],p=nodes[e[0]],q=nodes[e[1]],t=j;
  const thickness=i%9===0?.18:.052;
  fields.network.set([mix(p[0],q[0],t)+(k-.5)*thickness,mix(p[1],q[1],t)+(r-.5)*thickness,mix(p[2],q[2],t)+(rnd(i+541)-.5)*thickness],i*3);
  // Two intertwining waves, collaboration as coherent signals.
  const s=i%2===0?-1:1,w=(u-.5)*3.35,b=u*tau*1.25+s*Math.PI*.5;
  fields.collaboration.set([.80*Math.cos(b)+(j-.5)*.15,w,.80*Math.sin(b)+(k-.5)*.15],i*3);
  // A document in layered wireframe with rows of data, not a literal resume.
  const row=i%13, col=Math.floor(i/13), v=col/Math.max(1,Math.ceil(count/13)-1);
  if(row===0||row===12)fields.document.set([mix(-1.18,1.18,v),row===0?1.55:-1.55,(j-.5)*.08],i*3);
  else if(row===1||row===11)fields.document.set([row===1?-1.18:1.18,mix(-1.55,1.55,v),(j-.5)*.08],i*3);
  else fields.document.set([mix(-.87,row===3?.42:.87,v),1.15-(row-2)*.255+(j-.5)*.055,.13+(k-.5)*.06],i*3);
 }
 return {fields,seeds};
}
