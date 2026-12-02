import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/three.module.min.js';
import {buildFoundryGeometry,foundryTransfers,createFoundry} from '../public/foundry.mjs';

test('terrain transfer preserves all original floor triangles and reconstructs exact geometry',()=>{
 const data=buildFoundryGeometry(THREE,true);
 assert.equal(data.floor.length,49);
 assert.equal(data.floor.reduce((sum,g)=>sum+g.index.length/3,0),100352);
 assert.ok(data.walls.length>0);
 const expected=data.floor[0].attributes.position.array.slice();
 const buffers=foundryTransfers(data);
 assert.equal(new Set(buffers).size,buffers.length);
 const clone=structuredClone(data,{transfer:buffers});
 assert.equal(data.floor[0].attributes.position.array.byteLength,0);
 assert.deepEqual(clone.floor[0].attributes.position.array,expected);
 const scene=new THREE.Scene(),texture=new THREE.Texture();
 const {floor,walls}=createFoundry(THREE,scene,{albedo:texture,normal:texture,roughness:texture},texture,clone);
 assert.equal(floor.children.length,49);
 assert.equal(walls.children.length,clone.walls.length);
 for(const [meshes,packed] of [[floor.children,clone.floor],[walls.children,clone.walls]]){
  for(let i=0;i<meshes.length;i++){
   const g=meshes[i].geometry,p=packed[i];
   for(const [key,a] of Object.entries(p.attributes))assert.equal(g.attributes[key].array,a.array);
   if(p.index)assert.equal(g.index.array,p.index);
   assert.deepEqual([...g.boundingSphere.center.toArray(),g.boundingSphere.radius],p.sphere);
  }
 }
});
