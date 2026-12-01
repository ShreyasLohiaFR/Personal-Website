import {test} from 'node:test';
import assert from 'node:assert/strict';
import {identity,colorCues,chromaAt,contrast,blendColor} from '../public/chroma.mjs';
test('text and all chapter accent tokens have ample contrast on the authored base',()=>{
 for(const bg of [identity.ink,identity.surface])for(const color of [identity.paper,identity.muted,...colorCues.map(c=>c.accent)])assert.ok(contrast(color,bg)>=4.5);
});
test('chromatic direction remains deterministic and anchored at all chapter poses',()=>{
 for(let i=0;i<6;i++){assert.deepEqual(chromaAt(i),colorCues[i]);}
 for(let i=0;i<=5000;i++){
  const c=chromaAt(i/1000);
  assert.ok(contrast(c.accent,identity.ink)>=4.5);
  assert.ok([...c.shadow,...c.high,c.sat].every(Number.isFinite));
  assert.ok(c.sat>=1&&c.sat<=1.1);
 }
 assert.equal(blendColor('#000000','#ffffff',.5),'#bcbcbc');
});
