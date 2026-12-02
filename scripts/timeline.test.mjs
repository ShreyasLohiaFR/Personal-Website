import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cameraAt,chapterProgress,poses,forms,formAt,lightingAt,copyAt,holds,rightMaskAt,cinematicEase,advanceProgress,interludeAt,maximumScrollLag,scrollPresentation,scrollAtProgress} from '../public/timeline.mjs';
test('progress respects uneven chapter heights and clamps',()=>{
 const s=[0,700,1700,2400,3300,4200];
 assert.equal(chapterProgress(-100,s),0);assert.equal(chapterProgress(700,s),1);
 assert.equal(chapterProgress(1200,s),1.5);assert.equal(chapterProgress(9000,s),5);
});
test('every shot reaches its intended camera and form',()=>{
 for(let i=0;i<poses.length;i++){assert.deepEqual(cameraAt(i),poses[i]);assert.deepEqual(formAt(i),forms[i]);}
});
test('camera and assembly are continuous across chapter boundaries',()=>{
 for(let i=1;i<5;i++){
  const a=cameraAt(i-.0001),b=cameraAt(i+.0001);
  for(const key of ['camera','target'])assert.ok(a[key].every((v,j)=>Math.abs(v-b[key][j])<.001));
  const x=formAt(i-.0001),y=formAt(i+.0001);
  for(const key of Object.keys(x))assert.ok(Math.abs(x[key]-y[key])<.001);
 }
});
test('portrait framing and interpolated assembly states stay valid',()=>{
 for(let p=0;p<=5;p+=.025){const c=cameraAt(p,true),f=formAt(p);assert.ok([...c.camera,...c.target,...Object.values(f)].every(Number.isFinite));assert.ok(f.board>=0&&f.board<=1&&f.screen>=0&&f.screen<=1&&f.scale>0);}
 assert.equal(formAt(2).board,1);assert.equal(formAt(3).screen,1);assert.equal(formAt(5).spread,0);
});

test('the board retracts before the display emerges in the shared space',()=>{
 for(let p=2;p<=3;p+=.005){const f=formAt(p);assert.ok(f.board*f.screen===0);}
});

test('lighting cues are continuous and reversible at every chapter boundary',()=>{
 for(let p=0;p<=5;p+=.025){const c=lightingAt(p);assert.ok([...c.key,c.intensity,c.rim,c.fill,c.environment,c.exposure].every(Number.isFinite));assert.ok(c.fill>0&&c.exposure>0);}
 for(let i=1;i<5;i++){const a=lightingAt(i-.0001),b=lightingAt(i+.0001);assert.ok(a.key.every((v,j)=>Math.abs(v-b.key[j])<.001));for(const k of ['intensity','rim','fill','environment','exposure'])assert.ok(Math.abs(a[k]-b[k])<.001);}
});

test('copy handoffs preserve all six reading beats and are bounded',()=>{
 for(let i=0;i<6;i++)assert.equal(copyAt(i,i),1);
 for(let p=0;p<=5;p+=.025)for(let i=0;i<6;i++)assert.ok(copyAt(p,i)>=0&&copyAt(p,i)<=1);
 assert.equal(copyAt(.70,0),0);assert.equal(copyAt(.70,1),0);
 assert.ok(copyAt(.96,1)>.9);
});

test('project reading holds keep both camera and assembly still',()=>{
 for(let i=0;i<5;i++){
  const p=i+holds[i]-.001;
  assert.deepEqual(cameraAt(p),poses[i]);assert.deepEqual(formAt(p),forms[i]);assert.equal(copyAt(p,i),1);
 }
 assert.ok(holds[2]>holds[0]&&holds[3]>holds[0]);
 assert.equal(rightMaskAt(2.49),0);assert.equal(rightMaskAt(3),1);assert.equal(rightMaskAt(4),0);assert.ok(rightMaskAt(2.80)>0&&rightMaskAt(2.80)<1);
});


test('cinematic motion is monotone with a restrained peak speed and flat endpoints',()=>{
 assert.equal(cinematicEase(0),0);assert.equal(cinematicEase(1),1);
 const step=.0001;
 let peak=0;
 for(let i=0;i<10000;i++){
  const speed=(cinematicEase((i+1)*step)-cinematicEase(i*step))/step;
  assert.ok(speed>=-1e-8);peak=Math.max(peak,speed);
 }
 assert.ok(peak<1.29, String(peak));
 assert.ok(cinematicEase(step)/step<.001);
 assert.ok((1-cinematicEase(1-step))/step<.001);
});
test('scroll following has bounded lag, settles quickly and respects direction',()=>{
 for(const rate of [2,5,10,30,60,120]){
  for(const direction of [-1,1]){
   let p=direction===1?0:5;
   for(let i=1;i<=rate*5;i++){
    const target=direction===1?i/rate:5-i/rate,next=advanceProgress(p,target,1/rate);
    assert.ok(direction*(next-p)>=-1e-9);
    assert.ok(Math.abs(next-target)<=maximumScrollLag+1e-9);
    p=next;
   }
   const target=direction===1?5:0;
   for(let i=0;i<Math.ceil(.2*rate)+1;i++)p=advanceProgress(p,target,1/rate);
   assert.equal(p,target);
  }
 }
 assert.equal(advanceProgress(0,4.8,1/60),4.8);
 assert.equal(advanceProgress(4.8,0,1/60),0);
 assert.equal(advanceProgress(2,2.3,.15),2.3);
});
test('scroll mask follows drawn scene, interlude never exceeds either layer',()=>{
 for(let p=0;p<=5;p+=.01){
  const visual=Math.max(0,p-.035),state=scrollPresentation(p,visual);
  assert.equal(state.right,rightMaskAt(visual));
  assert.ok(state.glimpse<=interludeAt(p)+1e-9);
  assert.ok(state.glimpse<=interludeAt(visual)+1e-9);
  assert.ok(state.lag<=maximumScrollLag+1e-9);
 }
});
test('project handoff includes a fully separated middle composition',()=>{
 const mid=2+holds[2]+(.96-holds[2])*.5;
 const f=formAt(mid);
 assert.equal(f.board,0);assert.equal(f.screen,0);assert.ok(f.spread>.8);
});


test('the core is already docked when a project has meaningful visible scale',()=>{
 for(let i=0;i<=5000;i++){
   const f=formAt(i/1000);
   if(Math.max(f.board,f.screen)>.12){
      assert.ok(f.pitch < -1.10, 'pitch '+f.pitch+' at '+i/1000);
      assert.ok(f.lift < .95, 'lift '+f.lift+' at '+i/1000);
   }
 }
});


// Deterministic, bounded positions and monotone visibility ensure the closing
// artwork can scrub reversibly without loading external assets.
import {signalPoints,signalModes,signalVisibility,markDepth,markScale,markSurface} from '../public/signal.mjs';
test('closing signal visibility is continuous, bounded and fully revealed',()=>{
 assert.equal(signalVisibility(4),0);
 assert.equal(signalVisibility(5),1);
 let prior=0;
 for(let i=0;i<=5000;i++){const v=signalVisibility(i/1000);assert.ok(v>=prior&&v<=1);prior=v;}
});
test('signal sphere and logo distributions have finite deterministic positions',()=>{
 const {fields,seeds}=signalPoints(1800),other=signalPoints(1800);
 assert.equal(seeds.length,1800);
 assert.deepEqual(seeds,other.seeds);
 for(const mode of signalModes){
  assert.equal(fields[mode].length,5400);
  assert.ok(fields[mode].every(x=>Number.isFinite(x)&&Math.abs(x)<2.2));
  assert.deepEqual(fields[mode],other.fields[mode]);
 }
 for(const mode of signalModes.slice(1))assert.notDeepEqual(fields[mode],fields.idle);
});


test('cinematic interludes preserve every original reading shot and stay bounded',()=>{
 for(let i=0;i<6;i++){assert.equal(interludeAt(i),0);assert.deepEqual(cameraAt(i),poses[i]);}
 for(let p=0;p<=5;p+=.005){const g=interludeAt(p);assert.ok(g>=0&&g<=1);if(p-Math.floor(p)<=holds[Math.floor(p)])assert.equal(g,0);}
 assert.ok(interludeAt(.69)>.95);assert.ok(Math.abs(cameraAt(.69).target[0])<1);
});

test('mode changes preserve fractional chapter position on both layout scales',()=>{
 const wide=[0,1422,2916,4662,6408,7902],compact=[0,650,1300,2050,2800,3450];
 for(let i=0;i<=500;i++){
  const p=i/100;
  const a=scrollAtProgress(p,wide),b=scrollAtProgress(p,compact);
  assert.ok(Math.abs(chapterProgress(a,wide)-p)<1e-9);
  assert.ok(Math.abs(chapterProgress(b,compact)-p)<1e-9);
 }
});

import {decodeMark,contactMarkSize} from '../public/contact-marks.mjs';
import {catField,sculptResume} from '../public/sculpture.mjs';
import {createParticleFlow,particleTuning} from '../public/particle-flow.mjs';
test('three contact sculptures are volumetric, finite and preserve their designed surface details',()=>{
 const count=14400,{fields,normals,resumeDetail}=signalPoints(count);
 assert.deepEqual(signalModes,['idle','github','linkedin','resume']);
 for(const mode of signalModes.slice(1)){
  let minZ=Infinity,maxZ=-Infinity;
  for(let i=0;i<count;i++){
   const [x,y,z]=fields[mode].subarray(i*3,i*3+3),n=normals[mode].subarray(i*3,i*3+3);
   assert.ok([x,y,z,...n].every(Number.isFinite));
   assert.ok(Math.abs(Math.hypot(...n)-1)<.001);
   minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
   if(mode==='github')assert.ok(Math.abs(catField(x+.20,y,z))<.065,'cat sample on sculpture surface');
  }
  assert.ok(maxZ-minZ>=markDepth[mode]-.02);
 }
 const {cells,walls}=markSurface('linkedin'),filled=new Set(cells.map(([x,y])=>y*contactMarkSize+x)),frontCells=new Set(),rearCells=new Set();
 let bevelNormals=0;
 for(let i=0;i<count;i++){
  const [px,py,z]=fields.linkedin.subarray(i*3,i*3+3),[nx,ny,nz]=normals.linkedin.subarray(i*3,i*3+3);
  const x=Math.floor((px/markScale.linkedin+.5)*64),y=Math.floor((.5-py/markScale.linkedin)*64),idx=y*64+x;
  assert.ok(filled.has(idx),'preserve letter cut-outs');
  if(nz>0)frontCells.add(idx);else if(nz<0)rearCells.add(idx);
  if(Math.abs(nz)>.01&&Math.abs(nz)<.99)bevelNormals++;
 }
 assert.equal(frontCells.size,filled.size);assert.equal(rearCells.size,filled.size);
 assert.ok(bevelNormals>150&&walls.length>150);
 assert.ok(resumeDetail.filter(v=>v===1).length>1600);
 assert.ok(Math.max(...fields.github.filter((_,i)=>i%3===1))>1.65,'ear tips');
 assert.ok(Math.max(...fields.github.filter((_,i)=>i%3===0))>1.35,'curled tail');
});
test('cursor flow acts locally, preserves momentum and springs back to the sculpture',()=>{
 const fields=Array.from({length:4},()=>new Float32Array([.20,0,0,.35,.2,.5,1.8,1.8,0,-1.8,-1.8,0]));
 const flow=createParticleFlow(4),weights=[0,1,0,0],ray={origin:[0,0,5],direction:[0,0,-1],velocity:[2,0,0]};
 for(let i=0;i<30;i++)flow.step(fields,weights,ray,1/60);
 assert.ok(Math.hypot(...flow.offsets.subarray(0,3))>.10);
 assert.ok(Math.abs(flow.offsets[1])>.01,'tangential movement');
 assert.deepEqual(Array.from(flow.offsets.subarray(6)),[0,0,0,0,0,0]);
 const prior=Array.from(flow.offsets);
 flow.step(fields,weights,null,1/60);
 assert.notDeepEqual(Array.from(flow.offsets),prior);
 assert.ok(flow.energy>.01);
 for(let i=0;i<180;i++)flow.step(fields,weights,null,1/60);
 assert.equal(flow.energy,0);
 assert.ok(flow.offsets.every(x=>x===0));
});
test('particle integration remains bounded even after slow frames and rapid pointer motion',()=>{
 const fields=Array.from({length:4},()=>new Float32Array([.2,0,0,.4,.1,.1]));
 const flow=createParticleFlow(2);
 for(const dt of [1/240,1/60,1/20,.1,.5]){
  for(let i=0;i<30;i++)flow.step(fields,[.25,.25,.25,.25],{origin:[0,0,5],direction:[0,0,-1],velocity:[20,-20,10]},dt);
  assert.ok(Math.hypot(...flow.offsets.subarray(0,3))<=particleTuning.maxDisplacement+.001);
  assert.ok(flow.offsets.every(Number.isFinite));
 }
});

import {bakedCat} from '../public/sculpture-samples.mjs';
test('precomputed cat samples preserve the sculpted surface and normalized lighting vectors',()=>{
 const {positions,normals}=bakedCat();
 assert.equal(positions.length,43200);assert.equal(normals.length,43200);
 for(let i=0;i<positions.length;i+=3){
  assert.ok(Math.abs(catField(...positions.subarray(i,i+3)))<.065);
  assert.ok(Math.abs(Math.hypot(...normals.subarray(i,i+3))-1)<.001);
 }
});

test('document face and folded corner normals match their analytic surface slopes',()=>{
 const count=2000,{positions,normals}=sculptResume(count);
 const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
 for(let i=0;i<count;i++){
  const [x,y]=positions.subarray(i*3,i*3+3),n=Array.from(normals.subarray(i*3,i*3+3));
  let expected;
  if(i<Math.floor(count*.65)){
   const sign=i<Math.floor(count*.45)?1:-1;
   expected=[-sign*.16*x,-sign*.042*Math.cos(y*1.2),sign];
  }else if(i>=Math.floor(count*.75)&&i<Math.floor(count*.83)){
   expected=[.20/.69-.16*x,.20/.69-.042*Math.cos(y*1.2),1];
  }else continue;
  assert.ok(dot(n,expected)/Math.hypot(...expected)>.99999,'normal at sample '+i);
 }
});

test('broader cursor wake reaches nearby particles without disturbing distant ones',()=>{
 const fields=Array.from({length:4},()=>new Float32Array([.2,0,0,.81,0,0,1.1,0,0]));
 const flow=createParticleFlow(3),weights=[1,0,0,0],ray={origin:[0,0,5],direction:[0,0,-1],velocity:[2,0,0]};
 for(let i=0;i<20;i++)flow.step(fields,weights,ray,1/60);
 assert.ok(Math.hypot(...flow.offsets.subarray(0,3))>.18);
 assert.ok(Math.hypot(...flow.offsets.subarray(3,6))>.005);
 assert.deepEqual(Array.from(flow.offsets.subarray(6)),[0,0,0]);
 for(let i=0;i<240;i++)flow.step(fields,weights,null,1/60);
 assert.equal(flow.energy,0);
 assert.ok(flow.offsets.every(v=>v===0));
});

import {sameShadowState} from '../public/timeline.mjs';
test('shadow cache preserves stationary reading holds and invalidates changing transforms',()=>{
 const state=p=>[...Object.values(formAt(p)),signalVisibility(p),...lightingAt(p).key,0];
 for(let i=0;i<5;i++)assert.equal(sameShadowState(state(i),state(i+holds[i]*.5)),true);
 assert.equal(sameShadowState(state(.45),state(.65)),false);
 assert.equal(sameShadowState(state(2.62),state(2.7)),false);
 assert.equal(sameShadowState(null,state(1)),false);
 assert.equal(sameShadowState([1,2],[1,2+1e-10]),false);
});

import {turbinePresence} from '../public/timeline.mjs';
test('turbine spins in core shots but stops in the board, display and contact chapters',()=>{
 for(const p of [0,1,4])assert.equal(turbinePresence(formAt(p),signalVisibility(p)),1);
 for(const p of [2,3,5])assert.equal(turbinePresence(formAt(p),signalVisibility(p)),0);
 for(let p=0;p<=5;p+=.01){const v=turbinePresence(formAt(p),signalVisibility(p));assert.ok(Number.isFinite(v)&&v>=0&&v<=1);}
});

import {scrollResolutionLevels,scrollResolutionStep} from '../public/timeline.mjs';
test('scroll resolution stays native under healthy frame times and never drops below 85 percent',()=>{
 assert.deepEqual(scrollResolutionLevels,[1,.9,.85]);
 let state={level:0,pressure:0};
 for(let i=0;i<60;i++)state=scrollResolutionStep(state.level,state.pressure,.0167);
 assert.equal(state.level,0);
 state=scrollResolutionStep(state.level,state.pressure,.04);
 state=scrollResolutionStep(state.level,state.pressure,.016);
 assert.equal(state.level,0);
 for(let i=0;i<3;i++)state=scrollResolutionStep(state.level,state.pressure,.035);
 assert.equal(scrollResolutionLevels[state.level],.9);
 for(let i=0;i<30;i++)state=scrollResolutionStep(state.level,state.pressure,.05);
 assert.equal(scrollResolutionLevels[state.level],.85);
});

import {smoothScrollProgress} from '../public/timeline.mjs';
test('cinematic response traverses wheel jumps continuously and reverses without overshooting',()=>{
 const start=smoothScrollProgress(0,5,1/60);assert.ok(start>0&&start<.1);
 let p=0;for(let i=0;i<240;i++){const next=smoothScrollProgress(p,5,1/60);assert.ok(next>=p&&next<=5&&next-p<=.061);p=next;}
 assert.equal(p,5);
 for(let i=0;i<240;i++){const next=smoothScrollProgress(p,0,1/60);assert.ok(next<=p&&next>=0&&p-next<=.061);p=next;}
 assert.equal(p,0);assert.ok(smoothScrollProgress(0,5,.4)<=.541);
});

test('severe GPU stalls make bounded progress in both directions',()=>{
 // Regression: the software-rendered flow audit saw 3.45s median frames.
 // Keep normal 60Hz movement unchanged, but do not force a whole-page
 // transition to take 30+ painted frames when rendering is that slow.
 for(const [start,target] of [[0,5],[5,0]]){
  let p=start;
  for(let i=0;i<18;i++){
   const next=smoothScrollProgress(p,target,3.45);
   assert.ok(Math.abs(next-p)<=.541);
   assert.ok(Math.abs(next-target)<=Math.abs(p-target));
   p=next;
  }
  assert.equal(p,target);
 }
});

import {projectBridge} from '../public/timeline.mjs';
test('Nexus bridge maintains a centered unobstructed core for a substantial scroll interval',()=>{
 const start=2+holds[2]+(.96-holds[2])*projectBridge.start;
 const end=2+holds[2]+(.96-holds[2])*projectBridge.end;
 assert.ok(end-start>.15);
 for(let p=start+.001;p<end-.001;p+=.005){
  const f=formAt(p),view=cameraAt(p);
  assert.equal(f.board,0);assert.equal(f.screen,0);assert.ok(f.spread>.8);
  assert.ok(Math.abs(view.target[0])<.001);assert.ok(interludeAt(p)>.99);
  assert.ok(copyAt(p,2)<.01);assert.ok(copyAt(p,3)<.01);
 }
 for(const p of [start,end]){
  const a=cameraAt(p-1e-5),b=cameraAt(p+1e-5);
  for(const key of ['camera','target'])assert.ok(a[key].every((v,i)=>Math.abs(v-b[key][i])<.001));
 }
});

test('all five transitions have gradual optical handoffs and preserve reading endpoints',()=>{
 for(let i=0;i<5;i++){
  assert.equal(interludeAt(i),0);assert.equal(interludeAt(i+1),0);
  let max=0,prior=0;
  for(let r=.001;r<1;r+=.001){
   const value=interludeAt(i+r);max=Math.max(max,value);
   assert.ok(Math.abs(value-prior)<.06,'abrupt optical reveal at '+(i+r));
   prior=value;
  }
  assert.ok(max>.85,'weak intermediate composition '+i);
 }
});

import {encoderTurns} from '../public/kinetic.mjs';
test('optical encoder readouts follow actual independently rotating mechanical shafts',()=>{
 assert.deepEqual(encoderTurns(Math.PI,-Math.PI/2),[.5,-.25]);
 assert.deepEqual(encoderTurns(0,0),[0,0]);
 assert.deepEqual(encoderTurns(2*Math.PI,-2*Math.PI),[1,-1]);
});

import {gearPose,transmission} from '../public/mechanisms.mjs';
test('planetary stage has valid pitch distances and fixed-annulus gear ratios',()=>{
 const {sun,planet,ring,planets}=transmission;
 assert.equal(ring,sun+2*planet);assert.equal((sun+ring)%planets,0);
 for(const input of [-2*Math.PI,-1.2,0,.8,2*Math.PI]){
  const pose=gearPose(input);
  assert.ok(Math.abs((sun+ring)*pose.carrier-sun*input)<1e-10);
  assert.ok(Math.abs(sun*(pose.sun-pose.carrier)+planet*(pose.planet-pose.carrier))<1e-10);
  assert.ok(Math.abs(planet*(pose.planet-pose.carrier)+ring*pose.carrier)<1e-10);
 }
});
