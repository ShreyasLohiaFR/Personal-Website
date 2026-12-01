// A deliberately non-circular computing sculpture. Four separated material
// layers share an octagonal architecture: a graphite chassis, a substrate
// of physical compute packages, a ceramic armor shell and an optical die.
// Every repeated piece is instanced. No third-party geometry or textures.
export function buildComputationalCore(THREE, materials, blockGeometry, micro) {
  const root=new THREE.Group(),rear=new THREE.Group(),rotor=new THREE.Group(),face=new THREE.Group(),hub=new THREE.Group(),optics=new THREE.Group(),cradle=new THREE.Group(),cover=new THREE.Group();
  root.add(rear,rotor,face,cradle);rotor.add(hub);hub.add(cover);
  const shell=new THREE.MeshPhysicalMaterial({color:0xa9adb0,roughness:.31,metalness:.32,clearcoat:.32,clearcoatRoughness:.31,bumpMap:micro,bumpScale:.009});
  const metal=new THREE.MeshStandardMaterial({color:0x555b65,roughness:.38,metalness:.85});
  const carbon=new THREE.MeshStandardMaterial({color:0x171b22,roughness:.65,metalness:.34,bumpMap:micro,bumpScale:.012});
  const substrate=new THREE.MeshStandardMaterial({color:0x17292d,roughness:.73,metalness:.22});
  const copper=materials.copper;
  const signal=new THREE.MeshStandardMaterial({color:0x8cb4d8,emissive:0x3b8dff,emissiveIntensity:1.5,roughness:.37,metalness:.25});
  const glass=new THREE.MeshPhysicalMaterial({color:0x527d9d,metalness:.68,roughness:.19,clearcoat:.82,clearcoatRoughness:.17,iridescence:.44,iridescenceIOR:1.36,emissive:0x10344c,emissiveIntensity:.45});
  const outline=(radius,cut)=>[[-radius+cut,-radius],[radius-cut,-radius],[radius,-radius+cut],[radius,radius-cut],[radius-cut,radius],[-radius+cut,radius],[-radius,radius-cut],[-radius,-radius+cut]];
  function shape(points,holes=[]){
    const s=new THREE.Shape();s.moveTo(...points[0]);for(const p of points.slice(1))s.lineTo(...p);s.closePath();
    for(const h of holes){const path=new THREE.Path();const p=[...h].reverse();path.moveTo(...p[0]);for(const v of p.slice(1))path.lineTo(...v);path.closePath();s.holes.push(path);}
    return s;
  }
  function extrude(parent,points,depth,z,material,bevel=.035,holes=[]){
    const g=new THREE.ExtrudeGeometry(shape(points,holes),{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:2,steps:1});
    g.translate(0,0,-depth/2);
    const m=new THREE.Mesh(g,material);m.position.z=z;parent.add(m);return m;
  }
  function instances(parent,g,material,placements){
    const mesh=new THREE.InstancedMesh(g,material,placements.length),o=new THREE.Object3D();
    placements.forEach(([x,y,z,a=0],i)=>{o.position.set(x,y,z);o.rotation.set(0,0,a);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);});
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();parent.add(mesh);return mesh;
  }
  function traces(parent,paths,material,width=.012){
    const transforms=[];
    const box=new THREE.BoxGeometry(width,width,1);
    const m=new THREE.InstancedMesh(box,material,paths.reduce((n,p)=>n+p.length-1,0)),o=new THREE.Object3D();
    let i=0;
    for(const p of paths)for(let j=1;j<p.length;j++){
      const a=new THREE.Vector3(...p[j-1]),b=new THREE.Vector3(...p[j]),v=b.clone().sub(a);
      o.position.copy(a).lerp(b,.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),v.clone().normalize());
      o.scale.set(1,1,v.length()+width);o.updateMatrix();m.setMatrixAt(i++,o.matrix);
    }
    m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();parent.add(m);return m;
  }
  const loop=(r,c,z)=>{const pts=outline(r,c).map(p=>[...p,z]);return [...pts,pts[0]];};
  // Machined dark chassis, beveled recess and an outer metallic seam.
  extrude(rear,outline(2.06,.56),.22,0,carbon,.055);
  extrude(rear,outline(2.10,.58),.075,.16,metal,.026,[outline(1.89,.49)]);
  extrude(rear,outline(1.93,.52),.055,.18,substrate,.025);
  traces(rear,[loop(2.08,.58,.212),loop(1.89,.51,.219)],copper,.012);
  // Four vent banks, on the exposed edges rather than an arbitrary rotor.
  const vents=[];
  for(let side=0;side<4;side++)for(let j=0;j<18;j++){
    const x=-1.24+j*.145,y=2.02,a=side*Math.PI/2;
    vents.push([x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),.02,a]);
  }
  instances(rear,new THREE.BoxGeometry(.065,.08,.23),metal,vents);
  // The central substrate remains visible through the armor's open center.
  extrude(rotor,outline(1.83,.50),.11,.045,substrate,.036);
  const chips=[],feet=[],vias=[],routes=[],lit=[];
  for(let quadrant=0;quadrant<4;quadrant++){
    const a=quadrant*Math.PI/2,rot=(x,y,z)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z];
    for(let j=0;j<5;j++){
      const x=-.82+j*.41;
      chips.push([...rot(x,1.19,.18),a]);feet.push([...rot(x,1.19,.11),a]);
      for(let k=0;k<4;k++)vias.push(rot(x-.12+k*.08,1.40,.125),rot(x-.12+k*.08,1.02,.125));
      routes.push([rot(x,1.45,.125),rot(x,1.56,.125),rot(x*.72,1.70,.125)]);
      routes.push([rot(x,1.0,.125),rot(x,.91,.125),rot(x*.72,.70,.125),rot(x*.72,.56,.125)]);
    }
    for(let j=0;j<11;j++)lit.push([...rot(-1.0+j*.2,1.61,.138),a]);
  }
  instances(rotor,blockGeometry(.26,.12,.34).clone().rotateX(Math.PI/2),metal,chips);
  instances(rotor,new THREE.BoxGeometry(.32,.41,.05),carbon,feet);
  instances(rotor,new THREE.CylinderGeometry(.024,.024,.022,10).rotateX(Math.PI/2),copper,vias);
  instances(rotor,new THREE.BoxGeometry(.056,.018,.016),signal,lit);
  traces(rotor,routes,copper,.015);
  traces(rotor,[loop(1.73,.47,.134)],metal,.02);
  // Armor: four distinct tapered corner plates with a wide central aperture.
  // Their individual planar silhouettes create readable specular highlights.
  const panel=[[-1.43,2.035],[1.43,2.035],[1.70,1.765],[1.39,1.48],[-1.39,1.48],[-1.70,1.765]];
  const rail=[[-1.31,1.995],[1.31,1.995],[1.47,1.835],[1.26,1.59],[-1.26,1.59],[-1.47,1.835]];
  const darkTrim=[],screws=[],indices=[],panelLines=[];
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,rot=([x,y])=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)],v=(x,y,z)=>[...rot([x,y]),z];
    // A graphite gasket, chamfered nickel edge, then a smaller ceramic
    // inset. Each layer has a visible three-dimensional shoulder.
    extrude(face,panel.map(rot),.12,.01,carbon,.023);
    extrude(face,panel.map(rot),.045,.093,metal,.019);
    const cutouts=[];
    for(const x of [-1.07,1.07])cutouts.push([[x-.105,1.70],[x+.105,1.70],[x+.105,1.90],[x-.105,1.90]].map(rot));
    extrude(face,rail.map(rot),.056,.126,shell,.022,cutouts);
    for(const x of [-1.07,1.07]){
      darkTrim.push([...v(x,1.80,.121),a]);
      screws.push(v(x,1.80,.148));
    }
    panelLines.push([v(-.81,1.635,.168),v(.81,1.635,.168)]);
    panelLines.push([v(-.84,1.944,.169),v(-.67,1.944,.169),v(-.59,1.88,.169)]);
    panelLines.push([v(.84,1.944,.169),v(.67,1.944,.169),v(.59,1.88,.169)]);
    for(let j=0;j<12;j++)indices.push([...v(-.48+j*.087,1.915,.169),a]);
  }
  instances(face,new THREE.BoxGeometry(.17,.17,.034),carbon,darkTrim);
  instances(face,new THREE.CylinderGeometry(.043,.043,.025,12).rotateX(Math.PI/2),materials.nickel,screws);
  instances(face,new THREE.BoxGeometry(.024,.012,.005),copper,indices);
  traces(face,panelLines,metal,.009);
  // A separate optical path moves in front of the substrate, not with the shell.
  face.add(optics);
  extrude(optics,outline(1.18,.34),.075,.05,carbon,.025,[outline(.91,.27)]);
  traces(optics,[loop(1.09,.30,.118),loop(1.18,.34,.121)],signal,.024);
  const sockets=[];
  for(let i=0;i<4;i++){const a=i*Math.PI/2;for(let j=0;j<7;j++){const x=-.66+j*.22,y=1.12;sockets.push([x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),.13,a]);}}
  instances(optics,new THREE.BoxGeometry(.07,.10,.034),copper,sockets);
  // An independent central processor package, with a removable optical die.
  extrude(hub,outline(.77,.18),.18,.08,metal,.035);
  extrude(hub,outline(.66,.18),.045,.205,carbon,.02);
  const contacts=[];
  for(let i=0;i<4;i++){const a=i*Math.PI/2;for(let j=0;j<12;j++){const x=-.49+j*.089,y=.59;contacts.push([x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),.242,a]);}}
  instances(hub,new THREE.BoxGeometry(.045,.10,.025),copper,contacts);
  // A genuinely faceted optical die: crisp beveled walls, a high crown,
  // and narrow luminous edge channels instead of a flat emblem.
  const facetRings=[outline(.48,.145).map(p=>[...p,.27]),outline(.53,.18).map(p=>[...p,.37]),outline(.36,.125).map(p=>[...p,.55])];
  const facets=[];
  for(let j=0;j<2;j++)for(let k=0;k<8;k++){
    const n=(k+1)%8,a=facetRings[j][k],b=facetRings[j][n],c=facetRings[j+1][n],d=facetRings[j+1][k];
    facets.push(...a,...b,...c,...a,...c,...d);
  }
  for(let k=1;k<7;k++)facets.push(...facetRings[2][0],...facetRings[2][k],...facetRings[2][k+1]);
  const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute(facets,3));fg.computeVertexNormals();
  const die=new THREE.Mesh(fg,glass);cover.add(die);
  traces(cover,[loop(.52,.18,.375),loop(.35,.125,.556)],signal,.013);
  const dieRoutes=[];
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,rot=(x,y,z)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z];
    for(let j=0;j<3;j++){const x=-.10+j*.10;dieRoutes.push([rot(x,.24,.557),rot(x,.13,.557),rot(x*.45,.075,.557)]);}
  }
  traces(cover,dieRoutes,signal,.008);
  instances(cover,new THREE.BoxGeometry(.07,.07,.018),copper,[[0,0,.558]]);
  // Sculptural corner brackets are spatially independent, forming a frame.
  const bracket=[[1.46,2.17],[1.65,2.17],[2.17,1.65],[2.17,1.46],[2.32,1.46],[2.32,1.72],[1.72,2.32],[1.46,2.32]];
  for(let i=0;i<4;i++){const a=i*Math.PI/2;extrude(cradle,bracket.map(([x,y])=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]),.24,-.04,metal,.04);}
  return {root,rear,rotor,face,hub,cover,optics,cradle};
}
