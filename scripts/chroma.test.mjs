import {test} from 'node:test';
import assert from 'node:assert/strict';
import {identity,colorCues,chromaAt,contrast,blendColor,toOKLCH,fromOKLCH,perceptualMix,contactColors} from '../public/chroma.mjs';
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

test('perceptual colors round-trip, remain in gamut and retain strong contrast across every chapter',()=>{
 for(const c of colorCues){
  for(const k of ['accent','ink','surface','subtle','signal','metal','key','rim','sky','ground','fog'])assert.equal(fromOKLCH(toOKLCH(c[k])),c[k]);
  assert.ok(contrast(c.accent,c.ink)>7);
 }
 for(let i=0;i<=1000;i++){
  const c=chromaAt(i/200);
  for(const k of ['accent','ink','surface','subtle','signal','metal','key','rim','sky','ground','fog'])assert.match(c[k],/^#[0-9a-f]{6}$/);
  for(const bg of [c.ink,c.surface]){
   assert.ok(contrast(identity.paper,bg)>7&&contrast(identity.muted,bg)>7);
   assert.ok(contrast(c.accent,bg)>7);
  }
 }
 for(const c of Object.values(contactColors))assert.ok(contrast(c.accent,colorCues[5].ink)>7);
 assert.equal(perceptualMix('#ff0000','#0000ff',0),'#ff0000');
 assert.equal(perceptualMix('#ff0000','#0000ff',1),'#0000ff');
 assert.notEqual(perceptualMix('#ff0000','#0000ff',.5),blendColor('#ff0000','#0000ff',.5));
});

test('palette holds reuse the exact authored endpoint and cached interpolation is stable',()=>{
 for(let i=0;i<6;i++){assert.equal(chromaAt(i),colorCues[i]);assert.equal(chromaAt(i+.2),colorCues[i]);}
 const pairs=[['#ff0000','#0000ff'],['#b1dbea','#e0b693'],['#000000','#ffffff']];
 for(const [a,b] of pairs)for(const t of [.1,.5,.9]){
  const first=perceptualMix(a,b,t);for(let j=0;j<5;j++)assert.equal(perceptualMix(a,b,t),first);
 }
});
