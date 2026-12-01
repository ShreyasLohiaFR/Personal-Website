// Six shots in one coordinate space, not six unrelated display stands.
export const poses=[
 {camera:[.8,3.45,10.0],target:[-2.0,2.45,0]},
 {camera:[1.6,4.0,10.5],target:[-2.0,2.25,0]},
 {camera:[-1.15,6.35,9.65],target:[-2.2,1.70,0]},
 {camera:[-1.45,3.35,9.75],target:[2.20,1.86,0]},
 {camera:[1.5,4.8,9.7],target:[-1.95,2.5,0]},
 {camera:[.65,3.7,12.2],target:[-1.9,2.1,0]}
];
export const forms=[
 {spread:0,board:0,screen:0,scale:1.11,lift:2.65,yaw:-.58,pitch:.13,roll:-.16,turn:0},
 {spread:.78,board:0,screen:0,scale:.97,lift:2.45,yaw:.48,pitch:.19,roll:-.23,turn:.45},
 {spread:0,board:1,screen:0,scale:.44,lift:.10,yaw:0,pitch:-1.5707963267948966,roll:0,turn:.8},
 {spread:0,board:0,screen:1,scale:.45,lift:.12,yaw:0,pitch:-1.5707963267948966,roll:0,turn:1.15},
 {spread:1.0,board:0,screen:0,scale:.92,lift:2.52,yaw:-.74,pitch:.29,roll:-.25,turn:1.6},
 {spread:0,board:0,screen:0,scale:1.03,lift:2.48,yaw:-.08,pitch:.04,roll:0,turn:2}
];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
export function chapterProgress(scroll,starts){
 if(!starts.length||scroll<=starts[0])return 0;
 for(let i=1;i<starts.length;i++)if(scroll<starts[i])return i-1+clamp((scroll-starts[i-1])/Math.max(1,starts[i]-starts[i-1]),0,1);
 return starts.length-1;
}
// Important project chapters get longer reading holds than the introduction.
export const holds=Object.freeze([.38,.40,.49,.49,.40,1]);
const smooth=x=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
function shot(progress){
 const p=clamp(progress,0,poses.length-1),a=Math.floor(p),b=Math.min(a+1,poses.length-1);
 const hold=holds[a];
 const u=a===b?0:clamp((p-a-hold)/(.96-hold),0,1);
 // Zero velocity and acceleration at either end: reversible, no cut or jump.
 const t=clamp(u*u*u*(u*(u*6-15)+10),0,1);
 return {a,b,t};
}
export function cameraAt(progress,mobile=false){
 const {a,b,t}=shot(progress);
 const camera=poses[a].camera.map((v,i)=>mix(v,poses[b].camera[i],t));
 const target=poses[a].target.map((v,i)=>mix(v,poses[b].target[i],t));
 if(mobile){target[0]=0;camera[0]*=.35;camera[2]+=1.1;}
 return {camera,target};
}
export function formAt(progress){
 const {a,b,t}=shot(progress);
 const interpolate=(from,to,p)=>Object.fromEntries(Object.keys(from).map(key=>[key,mix(from[key],to[key],p)]));
 // The board retracts fully before the display emerges. Both are never staged on top of each other.
 if(a===2&&b===3){
   const middle={spread:.86,board:0,screen:0,scale:.8,lift:2.65,yaw:.1,pitch:.11,roll:.02,turn:.98};
   const u=t<.5?t*2:(t-.5)*2;
   const eased=clamp(u*u*(3-2*u),0,1);
   return t<.5?interpolate(forms[a],middle,eased):interpolate(middle,forms[b],eased);
 }
 return interpolate(forms[a],forms[b],t);
}

const lightCues=[
 {key:[-5.2,7.2,2.5],intensity:2.6,rim:1.95,fill:.38,environment:.75,exposure:1.03},
 {key:[-3.5,7.5,2.2],intensity:2.45,rim:2.1,fill:.40,environment:.73,exposure:1.03},
 {key:[-3.2,8.8,4.0],intensity:2.8,rim:1.45,fill:.68,environment:.84,exposure:1.10},
 {key:[-2.2,6.0,5.0],intensity:1.9,rim:.70,fill:.55,environment:.76,exposure:1.03},
 {key:[-5.1,6.8,1.7],intensity:2.8,rim:2.0,fill:.43,environment:.76,exposure:1.05},
 {key:[-4.7,7.4,2.8],intensity:2.6,rim:1.55,fill:.40,environment:.75,exposure:1.03}
];
export function lightingAt(progress){
 const {a,b,t}=shot(progress),from=lightCues[a],to=lightCues[b];
 return {key:from.key.map((v,i)=>mix(v,to.key[i],t)),
 ...Object.fromEntries(['intensity','rim','fill','environment','exposure'].map(k=>[k,mix(from[k],to[k],t)]))};
}

// Hold the reading beat, then let the sculpture carry the handoff. This curve
// is based only on scroll position, so reverse scrolling is deterministic.
export function copyAt(progress,index){
 const relative=progress-index;
 const arrival=index===0?1:smooth((relative+.22)/.18);
 const departure=index===poses.length-1?1:1-smooth((relative-holds[index])/.23);
 return clamp(arrival*departure,0,1);
}

// Move the contrast mask only after the outgoing project has had its reading beat.
export function rightMaskAt(progress){
 return smooth((progress-2.66)/.29)*(1-smooth((progress-3.66)/.29));
}
