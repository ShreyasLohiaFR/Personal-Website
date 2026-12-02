import {test} from 'node:test';
import assert from 'node:assert/strict';
import {studioPixels,atmospherePixels} from '../public/environment-pixels.mjs';

test('worker studio pixels retain exact float32 output of the authored light formula',()=>{
 const {pixels,width,height}=studioPixels();
 assert.equal(width,1536);assert.equal(height,768);assert.equal(pixels.length,width*height*4);
 const dist=(a,b)=>Math.min(Math.abs(a-b),1-Math.abs(a-b));
 const panel=(u,v,cx,cy,wx,hy)=>Math.exp(-Math.pow(dist(u,cx)/wx,4)-Math.pow((v-cy)/hy,4));
 for(const [x,y] of [[0,0],[338,230],[1137,276],[691,292],[122,553],[875,330],[1535,767]]){
  const u=x/width,v=y/height;
  const key=panel(u,v,.22,.30,.12,.24),side=panel(u,v,.74,.36,.085,.25),edge=panel(u,v,.45,.38,.021,.27);
  const top=Math.exp(-Math.pow((v-.10)/.085,2))*(.55+.45*Math.cos((u-.24)*Math.PI*2)**2);
  const bounce=panel(u,v,.08,.72,.14,.11),flag=1-.78*panel(u,v,.57,.43,.07,.30);
  const expected=new Float32Array([
    (.065+key*3.55+side*.74+edge*1.8+top*.83+bounce*.18)*flag,
    (.080+key*3.32+side*.94+edge*2.15+top*.91+bounce*.13)*flag,
    (.105+key*2.98+side*1.22+edge*2.42+top*.98+bounce*.10)*flag,1
  ]);
  assert.deepEqual(pixels.subarray((y*width+x)*4,(y*width+x)*4+4),expected);
 }
});
test('atmosphere retains exact original pixel dimensions and values',()=>{
 const {pixels,width,height}=atmospherePixels();
 assert.equal(width,1024);assert.equal(height,512);
 for(const [x,y] of [[0,0],[655,271],[625,280],[1023,511]]){
  const u=x/width,v=y/(height-1),horizon=Math.exp(-Math.pow((v-.53)/.085,2));
  const halo=(.5+.5*Math.cos((u-.64)*Math.PI*2))*horizon;
  const mist=Math.exp(-Math.pow((v-.548)/.021,2))*(.5+.5*Math.cos((u-.61)*Math.PI*2));
  const upper=Math.max(0,1-v);
  assert.deepEqual(pixels.subarray((y*width+x)*4,(y*width+x)*4+4),new Uint8Array([
   Math.round(12+4*upper+15*horizon+7*halo+13*mist),
   Math.round(15+5*upper+19*horizon+10*halo+17*mist),
   Math.round(21+7*upper+28*horizon+14*halo+24*mist),255]));
 }
});
