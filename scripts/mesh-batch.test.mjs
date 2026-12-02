import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/three.module.min.js';
import {batchRigidMeshes} from '../public/mesh-batch.mjs';

test('rigid batching preserves transformed vertices, normals, triangle indices and material',()=>{
 const parent=new THREE.Group(),material=new THREE.MeshStandardMaterial();
 const a=new THREE.Mesh(new THREE.BoxGeometry(1,2,3),material);
 const b=new THREE.Mesh(new THREE.BoxGeometry(2,1,1),material);
 b.position.set(4,-2,.5);b.rotation.set(.2,.6,-.1);
 parent.add(a,b);
 const baked=[a,b].map(m=>{m.updateMatrix();return m.geometry.clone().applyMatrix4(m.matrix);});
 const count=baked.reduce((n,g)=>n+g.index.count,0);
 const vertices=baked.reduce((n,g)=>n+g.attributes.position.count,0);
 assert.equal(batchRigidMeshes(THREE,parent),1);
 assert.equal(parent.children.length,1);
 const merged=parent.children[0];assert.equal(merged.material,material);
 assert.equal(merged.geometry.index.count,count);
 assert.equal(merged.geometry.attributes.position.count,vertices);
 for(const name of ['position','normal','uv']){
  assert.deepEqual(Array.from(merged.geometry.attributes[name].array),
   baked.flatMap(g=>Array.from(g.attributes[name].array)));
 }
 assert.deepEqual(Array.from(merged.geometry.index.array),[
  ...baked[0].index.array,...Array.from(baked[1].index.array,x=>x+baked[0].attributes.position.count)
 ]);
});
test('different materials and independently instanced geometry stay separate',()=>{
 const root=new THREE.Group(),a=new THREE.MeshStandardMaterial(),b=new THREE.MeshStandardMaterial();
 const g=new THREE.BoxGeometry(),m1=new THREE.Mesh(g,a),m2=new THREE.Mesh(g,b),instances=new THREE.InstancedMesh(g,a,2);
 root.add(m1,m2,instances);
 assert.equal(batchRigidMeshes(THREE,root),0);assert.equal(root.children.length,3);
});
