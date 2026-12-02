// Chromatic direction: a restrained slate/teal family, near-neutral metal,
 // copper as a small warm counterpoint. Colors here are authored sRGB;
 // lighting is converted to Linear-sRGB by Three.js before interpolation.
export const identity=Object.freeze({
 ink:'#0e1419',surface:'#151f27',paper:'#f1eee5',muted:'#bdc9d0',
 ice:'#b9dce8',copper:'#d6ac87',teal:'#a7d9ce',line:'#9fb9c438'
});
export const colorCues=Object.freeze([
 // Arrival: quiet, cool mineral darkness and restrained ivory light.
 {accent:'#c5e0eb',surface:'#15232b',ink:'#10191f',subtle:'#829eae',signal:'#b1dbea',metal:'#ceb299',key:'#ffeedc',rim:'#a3cde5',sky:'#bfd7e3',ground:'#303a43',fog:'#25343e',shadow:[.98,1.025,1.035],high:[1.025,1.005,.975],sat:1.02},
 // Work: reveal the copper machining through slightly warmer light.
 {accent:'#e1bb94',surface:'#252422',ink:'#1a1918',subtle:'#aa927d',signal:'#e0b693',metal:'#e6c49e',key:'#ffe4c9',rim:'#a2cbe1',sky:'#d9e0e0',ground:'#343c43',fog:'#293740',shadow:[.99,1.02,1.025],high:[1.035,1.004,.96],sat:1.03},
 // Nexus: blue-green signal pathways, clear/cool environment.
 {accent:'#a9dfed',surface:'#12282e',ink:'#0e1c22',subtle:'#7cabb7',signal:'#75d7e9',metal:'#c0d4d4',key:'#f3f3e9',rim:'#9ad7ea',sky:'#d4ecf1',ground:'#263b43',fog:'#213841',shadow:[.975,1.035,1.045],high:[1.015,1.015,.99],sat:1.06},
 // FinTrack: warmer reflected light; a desaturated sea-glass accent.
 {accent:'#b4e0c7',surface:'#1a2926',ink:'#131d1b',subtle:'#86b29f',signal:'#8ad8b8',metal:'#e3c8a5',key:'#ffe1bc',rim:'#a9d7ce',sky:'#e9e6d8',ground:'#39433e',fog:'#333e3e',shadow:[.995,1.02,1.015],high:[1.04,1.01,.955],sat:1.015},
 // About: return to mineral tones with a gentle amber key.
 {accent:'#ead3ac',surface:'#282722',ink:'#1a1b18',subtle:'#b3a389',signal:'#dec599',metal:'#c9b090',key:'#ffead2',rim:'#b5cfdd',sky:'#dce2e0',ground:'#333e45',fog:'#2c3a43',shadow:[.985,1.02,1.035],high:[1.03,1.008,.97],sat:1.01},
 // Contact: a luminous, hopeful final note without a hue reset.
 {accent:'#bce5ed',surface:'#142630',ink:'#111b24',subtle:'#8baebf',signal:'#9cdaed',metal:'#dbbda2',key:'#f8eee0',rim:'#9fd7de',sky:'#d7eae7',ground:'#2d4045',fog:'#273b42',shadow:[.98,1.025,1.035],high:[1.02,1.01,.98],sat:1.025}
]);
export function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);}
const linear=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);
const srgb=v=>v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055;
export const luminance=hex=>rgb(hex).map(linear).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
export function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function blendColor(a,b,t){return '#'+rgb(a).map((v,i)=>Math.round(255*srgb(linear(v)*(1-t)+linear(rgb(b)[i])*t)).toString(16).padStart(2,'0')).join('');}
// OKLab/OKLCH conversion matrices; scene lights are still converted to
// Linear-sRGB by Three. Perceptual interpolation is used for the color cues.
// Preserve hue/lightness while reducing chroma if an sRGB destination clips.
export function toOKLCH(hex){
 const [r,g,b]=rgb(hex).map(linear);
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
 const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
 const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 const L=.2104542553*l+.7936177850*m-.0040720468*s;
 const A=1.9779984951*l-2.4285922050*m+.4505937099*s;
 const B=.0259040371*l+.7827717662*m-.8086757660*s;
 return [L,Math.hypot(A,B),Math.atan2(B,A)];
}
function oklchLinear([L,C,H]){
 const a=C*Math.cos(H),b=C*Math.sin(H);
 const l=(L+.3963377774*a+.2158037573*b)**3;
 const m=(L-.1055613458*a-.0638541728*b)**3;
 const s=(L-.0894841775*a-1.2914855480*b)**3;
 return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.7076147010*s];
}
export function fromOKLCH([L,C,H]){
 const gamut=v=>v.every(x=>x>=-1e-7&&x<=1+1e-7);
 let v=oklchLinear([L,C,H]);
 if(!gamut(v)){
  let low=0,high=C;
  for(let i=0;i<20;i++){const mid=(low+high)*.5;if(gamut(oklchLinear([L,mid,H])))low=mid;else high=mid;}
  v=oklchLinear([L,low,H]);
 }
 return '#'+v.map(x=>Math.round(255*srgb(Math.max(0,Math.min(1,x)))).toString(16).padStart(2,'0')).join('');
}
const labCache=new Map();
function cachedOKLCH(hex){let value=labCache.get(hex);if(!value){value=toOKLCH(hex);if(labCache.size>=256)labCache.clear();labCache.set(hex,value);}return value;}
export function perceptualMix(a,b,t){
 if(t<=0)return a;if(t>=1)return b;if(a===b)return a;
 const [l,c,h]=cachedOKLCH(a),[L,C,H]=cachedOKLCH(b);
 const h1=c<.0001?H:h,h2=C<.0001?h1:H;
 const delta=((h2-h1+Math.PI*3)%(Math.PI*2))-Math.PI;
 return fromOKLCH([l+(L-l)*t,c+(C-c)*t,h1+delta*t]);
}
export const contactColors=Object.freeze({
 idle:{accent:'#bce5ed',low:'#557e91',high:'#daeff3'},
 github:{accent:'#ecd8ba',low:'#887663',high:'#fff1d9'},
 linkedin:{accent:'#a7dafa',low:'#397ca3',high:'#d0edff'},
 resume:{accent:'#e8ca9e',low:'#9b7957',high:'#fff0d3'}
});
export function applyChroma(element,c){
 const root=element.style;
 for(const [k,v] of Object.entries({accent:c.accent,surface:c.surface,ink:c.ink,subtle:c.subtle,signal:c.signal,metal:c.metal})){const name='--journey-'+k;if(root.getPropertyValue(name)!==v)root.setProperty(name,v);}
}
export function chromaAt(progress){
 const p=Math.max(0,Math.min(5,progress)),a=Math.floor(p),b=Math.min(5,a+1);
 // Center color transitions on the interstitial visual movement.
 const h=[.38,.40,.49,.49,.40,1][a],u=Math.max(0,Math.min(1,(p-a-h)/Math.max(.01,.96-h))),t=u*u*(3-2*u);
 const from=colorCues[a],to=colorCues[b];
 if(t<=0)return from;if(t>=1)return to;
 const out={};
 for(const k of ['accent','key','rim','sky','ground','fog','surface','ink','subtle','signal','metal'])out[k]=perceptualMix(from[k],to[k],t);
 for(const k of ['shadow','high'])out[k]=from[k].map((v,i)=>v+(to[k][i]-v)*t);
 out.sat=from.sat+(to.sat-from.sat)*t;
 return out;
}
