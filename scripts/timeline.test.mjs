import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cameraAt,chapterProgress,poses,forms,formAt,lightingAt,copyAt,holds,rightMaskAt} from '../public/timeline.mjs';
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
