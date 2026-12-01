// Deterministic mineral field. Multi-scale ridged noise and domain warping
// create coherent cliffs, with a separate tileable surface texture for grain.
const mix=(a,b,t)=>a+(b-a)*t, smooth=t=>t*t*(3-2*t);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function hash(x,y){let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function noise(x,y,period=0){
 const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);
 const wrap=n=>period?((n%period)+period)%period:n;
 const h=(i,j)=>hash(wrap(i),wrap(j));
 return mix(mix(h(a,b),h(a+1,b),u),mix(h(a,b+1),h(a+1,b+1),u),v);
}
function fbm(x,y,period=0){
 let sum=0,amp=.5;
 for(let i=0;i<5;i++){sum+=noise(x,y,period)*amp;x*=2;y*=2;period*=2;amp*=.5;}
 return sum/.96875;
}
export function mineralHeight(x,z){
 const radius=Math.hypot(x,z);
 const outer=smooth(clamp((radius-3.9)/5.8,0,1));
 const warp=fbm(x*.22+33,z*.22-11)*2.5;
 const broad=fbm(x*.18+warp,z*.18-warp);
 const ridge=1-Math.abs(2*noise(x*.33+warp,z*.43)-1);
 const striation=Math.sin(z*.96+x*.32+warp*2)*.16;
 const rear=smooth(clamp((-z-1)/7,0,1));
 return -.22+outer*(.27+rear*(.65+2.1*broad+1.05*ridge*ridge)+striation+.4*fbm(x*.85,z*.85));
}
export function mineralTextureData(size=384){
 const height=new Float32Array(size*size);
 const color=new Uint8Array(size*size*4),bump=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=x/size,v=y/size;
   const warp=fbm(u*8,v*8,8);
   const veins=Math.abs(Math.sin((v*8+warp*.58)*Math.PI*2));
   const ridge=Math.pow(1-veins,4);
   const low=fbm(u*8,v*8,8),fine=fbm(u*64,v*64,64);
   const h=clamp(.12+.49*low+.23*fine+.13*ridge,0,1);height[y*size+x]=h;
   const i=(y*size+x)*4,shade=clamp(105+95*(h-.4)-34*ridge+14*(fine-.5),36,154);
   color[i]=Math.round(shade*.88);color[i+1]=Math.round(shade*.94);color[i+2]=Math.round(shade);color[i+3]=255;
   bump[i]=bump[i+1]=bump[i+2]=Math.round(h*255);bump[i+3]=255;
 }
 return {color,bump,height};
}
export function createMineralWorld(THREE,scene){
 const size=384,{color,bump}=mineralTextureData(size);
 function texture(bytes,srgb=false){
   const t=new THREE.DataTexture(bytes,size,size);
   if(srgb)t.colorSpace=THREE.SRGBColorSpace;
   t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
 }
 const albedo=texture(color,true),relief=texture(bump);
 const g=new THREE.PlaneGeometry(52,52,128,128);g.rotateX(-Math.PI/2);
 const a=g.attributes.position,uv=g.attributes.uv,colors=new Float32Array(a.count*3),tone=new THREE.Color(),low=new THREE.Color(0x787d85),high=new THREE.Color(0xc2c5cd);
 for(let i=0;i<a.count;i++){
   const x=a.getX(i),z=a.getZ(i),h=mineralHeight(x,z);
   a.setY(i,h);uv.setXY(i,x*.47,z*.47);
   tone.copy(low).lerp(high,clamp((h+.22)*.18+fbm(x*.45,z*.45)*.34,0,.75));
   tone.toArray(colors,i*3);
 }
 g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.computeVertexNormals();
 const stone=new THREE.MeshStandardMaterial({vertexColors:true,map:albedo,bumpMap:relief,bumpScale:.14,roughness:.94,metalness:.06});
 const terrain=new THREE.Mesh(g,stone);terrain.receiveShadow=true;scene.add(terrain);
 // A distant cliff wall with staggered, fractured shelves. The mesh is one
 // draw call; its irregular profiles avoid repetition and cuboid silhouettes.
 const pos=[],uvs=[],col=[],base=new THREE.Color(0x717985),cap=new THREE.Color(0xc5cbd1);
 function tri(a,b,c,shade){
   tone.copy(base).lerp(cap,shade);
   for(const p of [a,b,c]){pos.push(...p);uvs.push(p[0]*.52+p[2]*.14,p[1]*.72);col.push(tone.r,tone.g,tone.b);}
 }
 const rnd=(i,j)=>hash(i+73,j+190);
 for(let i=0;i<23;i++){
   const x=-14+i*1.25,z=-7.6-2.9*rnd(i,8)-.8*Math.cos(i*.76);
   const ground=mineralHeight(x,z)-.20,h=1.15+2.6*rnd(i,2),w=.75+1.15*rnd(i,4),d=.6+.94*rnd(i,7),rings=[];
   for(let j=0;j<6;j++){
     const taper=[1.15,1.10,.98,.87,.77,.35][j],v=[0,.18,.42,.62,.83,1][j];
     rings.push(Array.from({length:9},(_,k)=>{
       const t=k*Math.PI*2/9+.22*rnd(i,10),r=.76+.42*rnd(i*11+j,k);
       return [x+Math.cos(t)*w*taper*r+(j*.13-.26)*Math.sin(i),ground+h*v+(j===5?(rnd(i,k)-.5)*.27:0),z+Math.sin(t)*d*taper*r];
     }));
   }
   for(let j=0;j<5;j++)for(let k=0;k<9;k++){
     const next=(k+1)%9,p=rings[j][k],q=rings[j+1][k],r=rings[j+1][next],s=rings[j][next],shade=.15+.40*rnd(i*15+j,k);
     tri(p,q,r,shade);tri(p,r,s,shade+.035);
   }
   for(let k=1;k<8;k++)tri(rings[5][0],rings[5][k+1],rings[5][k],.48+.15*rnd(i,k));
 }
 const cliffs=new THREE.BufferGeometry();cliffs.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));cliffs.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));cliffs.setAttribute('color',new THREE.Float32BufferAttribute(col,3));cliffs.computeVertexNormals();
 const walls=new THREE.Mesh(cliffs,new THREE.MeshStandardMaterial({vertexColors:true,map:albedo,bumpMap:relief,bumpScale:.16,roughness:.94,metalness:.03,side:THREE.DoubleSide}));scene.add(walls);
 // A localized grounding shadow fades into the uninterrupted natural surface.
 const shadow=new THREE.Mesh(new THREE.PlaneGeometry(8.3,7.1),new THREE.ShaderMaterial({transparent:true,depthWrite:false,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 v;void main(){float r=length((v-.5)*vec2(1.,1.4));gl_FragColor=vec4(.012,.016,.024,.55*(1.-smoothstep(.04,.49,r)));}' }));
 shadow.rotation.x=-Math.PI/2;shadow.position.y=-.196;scene.add(shadow);
 return {terrain,walls};
}
