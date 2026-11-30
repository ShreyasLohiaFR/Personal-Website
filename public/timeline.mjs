// Six shots in one coordinate space, not six unrelated display stands.
export const poses=[
 {camera:[.8,3.45,10.0],target:[-2.0,2.45,0]},
 {camera:[1.6,4.0,10.5],target:[-2.0,2.25,0]},
 {camera:[-1.0,6.6,10.2],target:[-2.1,1.75,0]},
 {camera:[-1.3,3.6,9.5],target:[2.15,1.95,0]},
 {camera:[1.8,4.2,10.4],target:[-1.95,2.1,0]},
 {camera:[.1,3.3,11.8],target:[-1.8,2.2,0]}
];
export const forms=[
 {spread:0,board:0,screen:0,scale:1.03,lift:2.45,yaw:-.34,pitch:.06,roll:-.13,turn:0},
 {spread:.78,board:0,screen:0,scale:.97,lift:2.45,yaw:.48,pitch:.19,roll:-.23,turn:.45},
 {spread:.12,board:1,screen:0,scale:.42,lift:3.32,yaw:-.4,pitch:.08,roll:-.1,turn:.8},
 {spread:0,board:0,screen:1,scale:.39,lift:3.45,yaw:.36,pitch:.04,roll:.08,turn:1.15},
 {spread:1.0,board:0,screen:0,scale:.93,lift:2.52,yaw:-.5,pitch:.2,roll:-.18,turn:1.6},
 {spread:0,board:0,screen:0,scale:1.03,lift:2.48,yaw:-.08,pitch:.04,roll:0,turn:2}
];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
export function chapterProgress(scroll,starts){
 if(!starts.length||scroll<=starts[0])return 0;
 for(let i=1;i<starts.length;i++)if(scroll<starts[i])return i-1+clamp((scroll-starts[i-1])/Math.max(1,starts[i]-starts[i-1]),0,1);
 return starts.length-1;
}
function shot(progress){
 const p=clamp(progress,0,poses.length-1),a=Math.floor(p),b=Math.min(a+1,poses.length-1);
 const u=clamp((p-a-.24)/.66,0,1);
 // Zero velocity and acceleration at either end: reversible, no cut or jump.
 const t=u*u*u*(u*(u*6-15)+10);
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
 return Object.fromEntries(Object.keys(forms[a]).map(key=>[key,mix(forms[a][key],forms[b][key],t)]));
}
