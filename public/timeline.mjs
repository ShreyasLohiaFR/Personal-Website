// Six shots in one coordinate space, not six unrelated display stands.
export const poses=[
 {camera:[.8,3.45,10.0],target:[-2.0,2.45,0]},
 {camera:[-1.0,4.3,10.9],target:[-2.08,2.32,0]},
 {camera:[-1.7,6.0,9.2],target:[-2.12,1.65,0]},
 {camera:[-1.45,3.35,9.75],target:[2.20,1.86,0]},
 {camera:[1.3,4.9,10.4],target:[-2.02,2.43,0]},
 {camera:[.25,2.85,11.65],target:[-1.96,2.20,0]}
];
export const forms=[
 {spread:0,board:0,screen:0,scale:1.11,lift:2.65,yaw:-.58,pitch:.13,roll:-.16,turn:0},
 {spread:.88,board:0,screen:0,scale:.98,lift:2.45,yaw:.91,pitch:.26,roll:-.12,turn:.45},
 {spread:0,board:1,screen:0,scale:.44,lift:.10,yaw:0,pitch:-1.5707963267948966,roll:0,turn:.8},
 {spread:0,board:0,screen:1,scale:.45,lift:.12,yaw:0,pitch:-1.5707963267948966,roll:0,turn:1.15},
 {spread:1.0,board:0,screen:0,scale:.97,lift:2.52,yaw:-.89,pitch:.24,roll:-.19,turn:1.6},
 {spread:0,board:0,screen:0,scale:1.03,lift:2.48,yaw:-.08,pitch:.04,roll:0,turn:2}
];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
export function chapterProgress(scroll,starts){
 if(!starts.length||scroll<=starts[0])return 0;
 for(let i=1;i<starts.length;i++)if(scroll<starts[i])return i-1+clamp((scroll-starts[i-1])/Math.max(1,starts[i]-starts[i-1]),0,1);
 return starts.length-1;
}
// Inverse of chapterProgress: retain the visitor's fractional chapter
// when switching between the compact reading and immersive layouts.
export function scrollAtProgress(progress,starts){
 if(!starts.length)return 0;
 const p=clamp(progress,0,starts.length-1),i=Math.floor(p),j=Math.min(i+1,starts.length-1);
 return mix(starts[i],starts[j],p-i);
}
// Important project chapters get longer reading holds than the introduction.
export const holds=Object.freeze([.38,.40,.49,.49,.40,1]);
// Reserve a substantial, fully separated intermediate shot. Its camera
// framing, assembly and text handoffs share the same authored phase window.
export const projectBridge=Object.freeze({start:.33,end:.67});
const smooth=x=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
// Integrated smoothstep velocity: gentle acceleration, a long constant-speed
// dolly, and gentle braking. Peak speed is 1.28x rather than quintic's 1.875x.
export function cinematicEase(value){
 const u=clamp(value,0,1),r=.22,normal=1-r;
 const ramp=x=>{const z=x/r;return r*(z*z*z-.5*z*z*z*z)/normal;};
 if(u<r)return ramp(u);
 if(u>1-r)return 1-ramp(1-u);
 return (u-r*.5)/normal;
}
// Native scroll is the master timeline. The scene may trail by at most a
// few percent of one chapter, never by whole chapters. A short exponential
// response smooths wheel steps without a second long cinematic animation.
// The authored easing in shot() already supplies acceleration and braking.
export const maximumScrollLag=.035;
export function advanceProgress(current,target,seconds){
 const dt=clamp(seconds,0,.5),delta=target-current;
 if(Math.abs(delta)<.001||Math.abs(delta)>.45||dt>.12)return target;
 const residual=Math.min(maximumScrollLag,Math.abs(delta)*Math.exp(-24*dt));
 return residual<.001?target:target-Math.sign(delta)*residual;
}
// The reading layer follows physical document position, but the contrasting
// side must follow the actual camera. Use a conservative blend at handoffs.
export function scrollPresentation(documentProgress,visualProgress=documentProgress){
 const raw=clamp(documentProgress,0,5),visual=clamp(visualProgress,0,5);
 return {right:rightMaskAt(visual),glimpse:Math.min(interludeAt(raw),interludeAt(visual)),lag:Math.abs(raw-visual)};
}
function shot(progress){
 const p=clamp(progress,0,poses.length-1),a=Math.floor(p),b=Math.min(a+1,poses.length-1);
 const hold=holds[a];
 const u=a===b?0:clamp((p-a-hold)/(.96-hold),0,1);
 // Zero velocity and acceleration at either end, with an even middle pace.
 const t=cinematicEase(u);
 return {a,b,t,u};
}
// Unbroken cinematic close-ups during the empty reading intervals.
 // Each lobe returns to zero before the next authored pose. Scroll reversal
 // retraces the same path, and all six original reading shots stay untouched.
export function interludeAt(progress){
 const index=Math.floor(clamp(progress,0,5)),r=progress-index;
 if(index===5)return 0;
 const begin=holds[index]+.09,end=.91;
 if(index===2){
   // Open the vignette for the entire center shot rather than one fleeting peak.
   const u=clamp((r-holds[2])/(.96-holds[2]),0,1);
   return smooth((u-.08)/(projectBridge.start-.08))*(1-smooth((u-projectBridge.end)/(.96-projectBridge.end)));
 }
 if(r<=begin||r>=end)return 0;
 // Use a broad, gently eased optical reveal instead of the narrow sin^4
 // peak. Every handoff now has a legible center, without a hard scroll stop.
 const u=(r-begin)/(end-begin);
 const reveal=smooth(u/.36)*(1-smooth((u-.64)/.36));
 // Keep contrast while either neighboring reading layer is visible.
 return reveal*(1-Math.max(copyAt(progress,index),copyAt(progress,index+1)));
}
export function cameraAt(progress,mobile=false){
 const {a,b,t,u}=shot(progress);
 if(a===2&&b===3){
   // A deliberate center-stage orbit of the exposed computational core.
   // All three legs use the same zero-velocity endpoint easing, so reverse
   // scrolling retraces the composition without a jump or a forced stop.
   const first={camera:[-.48,4.15,10.45],target:[0,2.43,0]};
   const last={camera:[.42,3.95,10.15],target:[0,2.43,0]};
   const {start,end}=projectBridge;
   let from,to,k;
   if(u<=start){from=poses[a];to=first;k=cinematicEase(u/start);}
   else if(u>=end){from=last;to=poses[b];k=cinematicEase((u-end)/(1-end));}
   else{from=first;to=last;k=cinematicEase((u-start)/(end-start));}
   const camera=from.camera.map((v,i)=>mix(v,to.camera[i],k));
   const target=from.target.map((v,i)=>mix(v,to.target[i],k));
   if(mobile){target[0]=0;camera[0]*=.35;camera[2]+=1.1;}
   return {camera,target};
 }
 const camera=poses[a].camera.map((v,i)=>mix(v,poses[b].camera[i],t));
 const target=poses[a].target.map((v,i)=>mix(v,poses[b].target[i],t));
 // A restrained pullback and lift reveal the connected object during handoffs,
 // with zero displacement and velocity at each authored composition.
 const arc=16*t*t*(1-t)*(1-t);
 camera[1]+=(a===2?.38:.18)*arc;
 camera[2]+=(a===2?.75:.32)*arc;
 if(!mobile){
   const glimpse=interludeAt(progress);
   // Arrival and the final handoff briefly make the artwork the entire shot.
   // Less pronounced pull-ins at the project handoffs keep the physical scale.
   const strength=a===0?1:a===4?.8:a===2?.32:.55;
   target[0]*=1-.83*glimpse*strength;
   camera[2]-=1.65*glimpse*strength;
   camera[1]+=.20*glimpse*strength;
 }
 if(mobile){target[0]=0;camera[0]*=.35;camera[2]+=1.1;}
 return {camera,target};
}
export function formAt(progress){
 const {a,b,t,u}=shot(progress);
 const interpolate=(from,to,p)=>Object.fromEntries(Object.keys(from).map(key=>[key,mix(from[key],to[key],p)]));
 // Dock the core before the project rises through its plane. The small overlap
 // is between the tail of docking and the almost-invisible start of reveal.
 // Withdraw is the exact spatial reverse, so scrubbing cannot introduce cuts.
 const reveal=(from,to,phase)=>{
   if(phase<=0)return {...from};
   if(phase>=1)return {...to};
   const dock=cinematicEase(phase/.60);
   const emerge=cinematicEase((phase-.35)/.65);
   const f=interpolate(from,to,dock);
   f.board=mix(from.board,to.board,emerge);
   f.screen=mix(from.screen,to.screen,emerge);
   return f;
 };
 // The board retracts fully before the display emerges. Both are never staged on top of each other.
 if(a===2&&b===3){
   const middle={spread:.86,board:0,screen:0,scale:.8,lift:2.65,yaw:.1,pitch:.11,roll:.02,turn:.98};
   // Three distinct stages: retract the board, expose the full core for
   // 34% of the handoff, then assemble the display. No overlapping models.
   const {start,end}=projectBridge;
   if(u<=start)return reveal(middle,forms[a],1-u/start);
   if(u>=end)return reveal(middle,forms[b],(u-end)/(1-end));
   const orbit=cinematicEase((u-start)/(end-start));
   return {...middle,yaw:middle.yaw+.24*Math.sin(Math.PI*orbit)**2};
 }
 if(a===1&&b===2)return reveal(forms[a],forms[b],u);
 if(a===3&&b===4)return reveal(forms[b],forms[a],1-u);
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
 const arrival=index===0?1:index===3?smooth((relative+.12)/.08):smooth((relative+.22)/.18);
 const departure=index===poses.length-1?1:1-smooth((relative-holds[index])/(index===2?.15:.28));
 return clamp(arrival*departure,0,1);
}

// Move the contrast mask only after the outgoing project has had its reading beat.
export function rightMaskAt(progress){
 return smooth((progress-2.66)/.29)*(1-smooth((progress-3.66)/.29));
}

// Shadow reuse is valid only if every actual caster/light input matches.
// Exact equality avoids substituting an approximate shadow during a transition.
export function sameShadowState(previous,next){
 return Array.isArray(previous)&&previous.length===next.length&&next.every((v,i)=>v===previous[i]);
}

// Spin only while the mechanical core is a meaningful part of the shot.
// Fade the motor as the board, display or contact sculpture takes over.
export function turbinePresence(form,closing){
 return clamp((1-Math.max(form.board,form.screen)-.12)/.45,0,1)*
  clamp((form.scale-.5)/.25,0,1)*clamp((1-closing-.1)/.5,0,1);
}

// Keep the scroll-only image crisp. Resolution changes are a last resort,
// after removing expensive secondary effects; the minimum is 85% per axis.
export const scrollResolutionLevels=Object.freeze([1,.9,.85]);
export function scrollResolutionStep(level,pressure,seconds){
 const nextPressure=seconds>.028?pressure+1:Math.max(0,pressure-1);
 if(nextPressure>=3&&level<scrollResolutionLevels.length-1)return {level:level+1,pressure:0};
 return {level,pressure:Math.min(nextPressure,3)};
}

// Continuous bounded camera response. At normal refresh rates the motion
// is unchanged. During a long GPU stall, allow up to 150ms of timeline
// integration per painted frame rather than advancing at 50ms forever.
// The speed ceiling still prevents a full-chapter jump on any frame.
export function smoothScrollProgress(current,target,seconds){
 const delta=target-current,dt=clamp(seconds,0,.15);
 if(Math.abs(delta)<.0006)return target;
 const step=Math.min(Math.abs(delta),Math.abs(delta)*(1-Math.exp(-18*dt)),3.6*dt);
 return clamp(current+Math.sign(delta)*step,0,5);
}
