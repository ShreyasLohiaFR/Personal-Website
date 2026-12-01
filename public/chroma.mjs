// Chromatic direction: a restrained slate/teal family, near-neutral metal,
 // copper as a small warm counterpoint. Colors here are authored sRGB;
 // lighting is converted to Linear-sRGB by Three.js before interpolation.
export const identity=Object.freeze({
 ink:'#0e1419',surface:'#151f27',paper:'#f1eee5',muted:'#bdc9d0',
 ice:'#b9dce8',copper:'#d6ac87',teal:'#a7d9ce',line:'#9fb9c438'
});
export const colorCues=Object.freeze([
 // Arrival: quiet, cool mineral darkness and restrained ivory light.
 {accent:'#b9dce8',key:'#ffeedc',rim:'#a3cde5',sky:'#bfd7e3',ground:'#303a43',fog:'#25343e',shadow:[.98,1.025,1.035],high:[1.025,1.005,.975],sat:1.02},
 // Work: reveal the copper machining through slightly warmer light.
 {accent:'#d6ac87',key:'#ffe4c9',rim:'#a2cbe1',sky:'#d9e0e0',ground:'#343c43',fog:'#293740',shadow:[.99,1.02,1.025],high:[1.035,1.004,.96],sat:1.03},
 // Nexus: blue-green signal pathways, clear/cool environment.
 {accent:'#a9dce9',key:'#f3f3e9',rim:'#9ad7ea',sky:'#d4ecf1',ground:'#263b43',fog:'#213841',shadow:[.975,1.035,1.045],high:[1.015,1.015,.99],sat:1.06},
 // FinTrack: warmer reflected light; a desaturated sea-glass accent.
 {accent:'#addace',key:'#ffe1bc',rim:'#a9d7ce',sky:'#e9e6d8',ground:'#39433e',fog:'#333e3e',shadow:[.995,1.02,1.015],high:[1.04,1.01,.955],sat:1.015},
 // About: return to mineral tones with a gentle amber key.
 {accent:'#d5c3a8',key:'#ffead2',rim:'#b5cfdd',sky:'#dce2e0',ground:'#333e45',fog:'#2c3a43',shadow:[.985,1.02,1.035],high:[1.03,1.008,.97],sat:1.01},
 // Contact: a luminous, hopeful final note without a hue reset.
 {accent:'#c1e3e4',key:'#f8eee0',rim:'#9fd7de',sky:'#d7eae7',ground:'#2d4045',fog:'#273b42',shadow:[.98,1.025,1.035],high:[1.02,1.01,.98],sat:1.025}
]);
export function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);}
const linear=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);
const srgb=v=>v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055;
export const luminance=hex=>rgb(hex).map(linear).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
export function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function blendColor(a,b,t){return '#'+rgb(a).map((v,i)=>Math.round(255*srgb(linear(v)*(1-t)+linear(rgb(b)[i])*t)).toString(16).padStart(2,'0')).join('');}
export function chromaAt(progress){
 const p=Math.max(0,Math.min(5,progress)),a=Math.floor(p),b=Math.min(5,a+1);
 // Center color transitions on the interstitial visual movement.
 const h=[.38,.40,.49,.49,.40,1][a],u=Math.max(0,Math.min(1,(p-a-h)/Math.max(.01,.96-h))),t=u*u*(3-2*u);
 const from=colorCues[a],to=colorCues[b],out={};
 for(const k of ['accent','key','rim','sky','ground','fog'])out[k]=blendColor(from[k],to[k],t);
 for(const k of ['shadow','high'])out[k]=from[k].map((v,i)=>v+(to[k][i]-v)*t);
 out.sat=from.sat+(to.sat-from.sat)*t;
 return out;
}
