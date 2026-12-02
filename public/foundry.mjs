// Foundry: coherent mineral strata in a continuous world. The original
// circular stage and all engineered objects remain authored in world.mjs.
const tau=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
function hash(x,y){let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
 return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
}
function fractal(x,y,octaves=5){let n=0,s=.5,sum=0;for(let i=0;i<octaves;i++){n+=s*noise(x,y);sum+=s;x=x*2.03+11.7;y=y*2.03-6.9;s*=.5;}return n/sum;}
export function foundryHeight(x,z){
 const r=Math.hypot(x,z),outer=smooth((r-4.34)/2.75);
 const w=fractal(x*.19+6,z*.19-9)*2.5;
 const bedrock=fractal(x*.34+w,z*.34-w);
 const ribs=Math.pow(1-Math.abs(2*noise(x*.38+w,z*.58-w)-1),2);
 const ledge=smooth((-z-2)/9);
 return -.22+outer*(.07+Math.min(1.65,(r-4.34)*.11)*( .55+bedrock*.65)+.35*ribs+.22*fractal(x*2,z*2)+.6*ledge*bedrock);
}
// Pure geometry preparation: safe in a module worker (no canvas or DOM).
export function buildFoundryGeometry(THREE,scanned){
 const floor=[],walls=[];
 const g=new THREE.PlaneGeometry(50,50,224,224);g.rotateX(-Math.PI/2);
 const positions=g.attributes.position,uv=g.attributes.uv,colors=new Float32Array(positions.count*3);
 const tone=new THREE.Color(),base=new THREE.Color(scanned?0xa3abb4:0x333b46),edge=new THREE.Color(scanned?0xced2d6:0x525d6b);
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i),z=positions.getZ(i),h=foundryHeight(x,z);
  positions.setY(i,h);uv.setXY(i,x*.32,z*.32);
  tone.copy(base).lerp(edge,.28*fractal(x*.43,z*.43)+.12*smooth(h-.1));tone.toArray(colors,i*3);
 }
 g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.computeVertexNormals();
 // Partition the indexed ground AFTER computing its shared normals.
 // Each tile copies the original attributes and triangle winding verbatim:
 // no geometry reduction, seams, texture changes, or approximate lighting.
 const segments=224,side=segments+1,tile=32,sourceIndex=g.index.array;
 for(let z=0;z<segments;z+=tile)for(let x=0;x<segments;x+=tile){
  const width=Math.min(tile,segments-x),height=Math.min(tile,segments-z),stride=width+1;
  const patch=new THREE.BufferGeometry();
  for(const [name,attribute] of Object.entries(g.attributes)){
   const n=attribute.itemSize,values=new Float32Array((width+1)*(height+1)*n);
   for(let row=0;row<=height;row++){
    const start=((z+row)*side+x)*n;
    values.set(attribute.array.subarray(start,start+stride*n),row*stride*n);
   }
   patch.setAttribute(name,new THREE.BufferAttribute(values,n,attribute.normalized));
  }
  const indices=new Uint16Array(width*height*6);
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){
   const offset=((z+row)*segments+x+col)*6;
   for(let k=0;k<6;k++){
    const original=sourceIndex[offset+k];
    indices[(row*width+col)*6+k]=(Math.floor(original/side)-z)*stride+original%side-x;
   }
  }
  patch.setIndex(new THREE.BufferAttribute(indices,1));patch.computeBoundingSphere();
  floor.push(packGeometry(patch));patch.dispose();
 }
 g.dispose();
 // Nonuniform, overlapping eroded rock masses. Each is generated from a
 // dense triangulated profile with broad faults and finer fracture relief.
 // No repeated cuboids or perfectly cylindrical columns.
 // Keep the exact authored triangles and per-face normals, but partition
 // the opaque rock masses into spatial cells for normal frustum culling.
 const cells=new Map(),dark=new THREE.Color(scanned?0x7b8592:0x28313c),light=new THREE.Color(scanned?0xcdd4da:0x4b5663);
 const rnd=(i,j)=>hash(i+41,j+937);
 function mass(id,x,z,w,d,h,lean,twist,baseY){
  const key=Math.floor(x/9)+','+Math.floor(z/9);
  if(!cells.has(key))cells.set(key,{vertices:[],uvs:[],tints:[]});
  const {vertices,uvs,tints}=cells.get(key);
  const rings=25,sides=40,rows=[];
  for(let j=0;j<=rings;j++){
   const v=j/rings;
   const taper=1.12-.20*v-.52*Math.pow(v,3.8);
   const fault=.048*Math.sin(v*31+id)+.035*Math.sin(v*79+id*2);
   const shift=lean*v*v;
   const row=[];
   for(let k=0;k<sides;k++){
    const t=k*tau/sides+twist,co=Math.cos(t),si=Math.sin(t);
    // Superellipse outline with controlled chipped angular planes.
    const px=Math.sign(co)*Math.pow(Math.abs(co),.66),pz=Math.sign(si)*Math.pow(Math.abs(si),.66);
    const broad=fractal(co*2.6+id*7,si*2.6+v*4.5,4)-.5;
    const fine=fractal(co*9+id*3,si*9+v*18,3)-.5;
    const radius=taper*(1+.29*broad+.10*fine)+fault;
    row.push([x+px*w*radius+shift,baseY+h*v+(j===rings?.12*h*broad:0),z+pz*d*radius+.18*v*Math.sin(id)]);
   }
   rows.push(row);
  }
  const normal=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),edgeVector=new THREE.Vector3();
  function tri(p,q,r){
    a.set(...p);b.set(...q);c.set(...r);normal.subVectors(b,a).cross(edgeVector.subVectors(c,a)).normalize();
    const cx=(p[0]+q[0]+r[0])/3,cy=(p[1]+q[1]+r[1])/3,cz=(p[2]+q[2]+r[2])/3;
    const layer=.5+.5*Math.sin(cy*8+cx*.44);
    const grain=fractal(cx*.7+id,cz*.7+cy*.65,3);
    tone.copy(dark).lerp(light,clamp(.17+.27*grain+.09*layer+.16*Math.max(0,normal.y),0,1));
    for(const v of [p,q,r]){
      vertices.push(...v);tints.push(tone.r,tone.g,tone.b);
      // Stable projected texture coordinates per surface normal.
      if(Math.abs(normal.y)>.72)uvs.push(v[0]*.38,v[2]*.38);
      else if(Math.abs(normal.x)>Math.abs(normal.z))uvs.push(v[2]*.38,v[1]*.38);
      else uvs.push(v[0]*.38,v[1]*.38);
    }
  }
  for(let j=0;j<rings;j++)for(let k=0;k<sides;k++){
   const n=(k+1)%sides,p=rows[j][k],q=rows[j+1][k],r=rows[j+1][n],s=rows[j][n];
   tri(p,q,r);tri(p,r,s);
  }
  const top=rows[rings],center=[x+lean,baseY+h*.985,z];
  for(let k=0;k<sides;k++)tri(center,top[(k+1)%sides],top[k]);
 }
 // A broken escarpment recedes behind the exhibit; the right-hand rock
 // shoulder frames the sculpture without intersecting its reading poses.
 const formations=[
 [-15,-12,3.3,2.8,6.1,-.4],[-11.6,-14,3.4,3.3,7.7,.6],
 [-7.8,-17,4.5,3.6,6.4,-.4],[-3.5,-19,3.2,3.5,5.1,.3],
 [1.7,-19,4.8,3.4,6.2,.6],[6.4,-16.7,3.5,3.0,7.6,-.5],
 [10.2,-13.4,3.2,2.7,6.3,.7],[14.1,-9.6,3.7,2.6,5.2,-.3],
 [-10.4,-7.8,2.7,2.4,3.3,-.4],[-7.2,-10.1,2.0,2.0,2.6,.2],
 [9.8,-8.2,2.1,1.9,3.0,.4],[12.6,-5.8,2.8,2.4,3.8,-.6],
 [-6.4,-4.6,1.25,1.0,.95,.14],[7.1,-4.1,1.5,1.1,1.2,-.18]
 ];
 formations.forEach(([x,z,w,d,h,lean],i)=>mass(i,x,z,w,d,h,lean,rnd(i,3)*tau,foundryHeight(x,z)-.45));
 for(let i=0;i<46;i++){
  const t=rnd(i,13)*tau,r=5.0+rnd(i,17)*8.5,x=r*Math.cos(t),z=r*Math.sin(t);
  // Nothing protrudes through the actual stage or hides the project models.
  if(z>2&&Math.abs(x)<6.4)continue;
  const w=.16+Math.pow(rnd(i,4),2)*.9,h=.13+Math.pow(rnd(i,9),2)*.6;
  mass(i+40,x,z,w,w*(.6+rnd(i,2)*.65),h,.13*(rnd(i,3)-.5),rnd(i,6)*tau,foundryHeight(x,z)-.07);
 }
 for(const {vertices,uvs,tints} of cells.values()){
  const cliffs=new THREE.BufferGeometry();
  cliffs.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  cliffs.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  cliffs.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
  cliffs.computeVertexNormals();cliffs.computeBoundingSphere();
  walls.push(packGeometry(cliffs));cliffs.dispose();
 }
 return {floor,walls};
}
function packGeometry(g){
 return {attributes:Object.fromEntries(Object.entries(g.attributes).map(([name,a])=>[name,{array:a.array,itemSize:a.itemSize,normalized:a.normalized}])),index:g.index?.array??null,
 sphere:[...g.boundingSphere.center.toArray(),g.boundingSphere.radius]};
}
export function foundryTransfers(data){
 const buffers=[];
 for(const g of [...data.floor,...data.walls]){
  for(const a of Object.values(g.attributes))buffers.push(a.array.buffer);
  if(g.index)buffers.push(g.index.buffer);
 }
 return buffers;
}
function unpackGeometry(THREE,data){
 const g=new THREE.BufferGeometry();
 for(const [name,a] of Object.entries(data.attributes))g.setAttribute(name,new THREE.BufferAttribute(a.array,a.itemSize,a.normalized));
 if(data.index)g.setIndex(new THREE.BufferAttribute(data.index,1));
 g.boundingSphere=new THREE.Sphere(new THREE.Vector3(...data.sphere.slice(0,3)),data.sphere[3]);
 return g;
}
export function createFoundry(THREE,scene,rock,micro,geometry=buildFoundryGeometry(THREE,!!rock)){
 const maps=rock?{map:rock.albedo,normalMap:rock.normal,normalScale:new THREE.Vector2(.85,.85),roughnessMap:rock.roughness}:{bumpMap:micro,bumpScale:.055};
 const floor=new THREE.Group(),walls=new THREE.Group();
 const floorMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.98,metalness:.03,...maps});
 const wallMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:.02,side:THREE.DoubleSide,...maps});
 for(const data of geometry.floor){
  const mesh=new THREE.Mesh(unpackGeometry(THREE,data),floorMaterial);mesh.receiveShadow=true;
  mesh.updateMatrix();mesh.matrixAutoUpdate=false;floor.add(mesh);
 }
 floor.updateMatrix();floor.matrixAutoUpdate=false;
 for(const data of geometry.walls)walls.add(new THREE.Mesh(unpackGeometry(THREE,data),wallMaterial));
 scene.add(floor,walls);
 // Soft contact shadow, independent of the distant mineral geometry.
 const shadow=new THREE.Mesh(new THREE.PlaneGeometry(9,7),new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){float r=length((v-.5)*vec2(1.,1.4));gl_FragColor=vec4(.015,.02,.025,.60*(1.-smoothstep(.07,.5,r)));}'}));
 shadow.rotation.x=-Math.PI/2;shadow.position.y=-.19;scene.add(shadow);
 return {floor,walls};
}
