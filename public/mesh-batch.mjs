// Consolidate only rigid direct children with identical material and vertex
// layouts. Preserve every source vertex/index/normal/UV, baking the existing
// local transform. The parent remains independently movable and inspectable.
export function batchRigidMeshes(THREE,parent){
 const buckets=new Map();
 for(const mesh of parent.children){
  if(!mesh.isMesh||mesh.isInstancedMesh||mesh.isSkinnedMesh||mesh.children.length||
     Array.isArray(mesh.material)||!mesh.visible||mesh.morphTargetInfluences||
     mesh.geometry.morphAttributes&&Object.keys(mesh.geometry.morphAttributes).length)continue;
  const g=mesh.geometry;
  if(g.drawRange.start!==0||g.drawRange.count!==Infinity)continue;
  const names=Object.keys(g.attributes).sort();
  if(names.some(k=>g.attributes[k].isInterleavedBufferAttribute))continue;
  const key=[mesh.material.uuid,mesh.castShadow,mesh.receiveShadow,mesh.renderOrder,mesh.layers.mask,
   ...names.map(k=>{const a=g.attributes[k];return k+':'+a.itemSize+':'+a.normalized+':'+a.array.constructor.name;})].join('|');
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key).push(mesh);
 }
 let saved=0;
 for(const meshes of buckets.values()){
  if(meshes.length<2)continue;
  const first=meshes[0],geometries=[];
  let vertices=0,indexCount=0;
  for(const mesh of meshes){
   mesh.updateMatrix();const g=mesh.geometry.clone().applyMatrix4(mesh.matrix);
   // Negative determinant would reverse winding, so don't batch that group.
   geometries.push(g);vertices+=g.attributes.position.count;
   indexCount+=g.index?g.index.count:g.attributes.position.count;
  }
  if(meshes.some(m=>m.matrix.determinant()<0)){geometries.forEach(g=>g.dispose());continue;}
  const merged=new THREE.BufferGeometry();
  for(const [name,attribute] of Object.entries(geometries[0].attributes)){
   const n=attribute.itemSize,array=new attribute.array.constructor(vertices*n);
   let offset=0;
   for(const g of geometries){array.set(g.attributes[name].array,offset);offset+=g.attributes[name].array.length;}
   merged.setAttribute(name,new THREE.BufferAttribute(array,n,attribute.normalized));
  }
  const indices=new (vertices>65535?Uint32Array:Uint16Array)(indexCount);
  let base=0,offset=0;
  for(const g of geometries){
   const count=g.attributes.position.count;
   if(g.index)for(const i of g.index.array)indices[offset++]=base+i;
   else for(let i=0;i<count;i++)indices[offset++]=base+i;
   base+=count;g.dispose();
  }
  merged.setIndex(new THREE.BufferAttribute(indices,1));merged.computeBoundingSphere();
  const mesh=new THREE.Mesh(merged,first.material);
  mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;
  mesh.renderOrder=first.renderOrder;mesh.layers.mask=first.layers.mask;
  parent.remove(...meshes);parent.add(mesh);saved+=meshes.length-1;
 }
 return saved;
}
