// Geometry and photographic textures are the original Poly Haven CC0 scans.
// Place them as authored mid-ground rock formations, not as props on the exhibit.
export async function placeStoneScans(THREE,scene,foundryHeight){
 const {GLTFLoader}=await import('./vendor/three/loaders/GLTFLoader.js');
 const loader=new GLTFLoader();
 const root=new THREE.Group();root.name='Photogrammetry escarpment';
 const scan=async id=>{
   const data=await loader.loadAsync('models/stone/'+id+'/'+id+'.gltf');
   const object=data.scene;
   object.updateMatrixWorld(true);
   let box=new THREE.Box3().setFromObject(object),size=box.getSize(new THREE.Vector3());
   if(size.z>size.x*1.15){object.rotation.y+=Math.PI/2;object.updateMatrixWorld(true);box=new THREE.Box3().setFromObject(object);size=box.getSize(new THREE.Vector3());}
   const center=box.getCenter(new THREE.Vector3());
   const unit=new THREE.Group();unit.add(object);
   object.position.sub(new THREE.Vector3(center.x,box.min.y,center.z));
   unit.scale.setScalar(1/Math.max(size.x,.01));
   unit.traverse(node=>{
     if(!node.isMesh)return;
     node.material=node.material.clone();
     // Reconcile natural warm sediment with the established mineral palette,
     // preserving the scanned albedo variation, normal maps and roughness.
     node.material.color.multiply(new THREE.Color(0xb6c2c8));
     node.material.roughness=Math.max(.87,node.material.roughness??.9);
     node.material.metalness=0;
     node.receiveShadow=true;
     applyHeightHaze(node.material);
   });
   return unit;
 };
 const [cliff,boulder]=await Promise.all([scan('rock_face_01'),scan('boulder_01')]);
 function place(template,x,z,width,yaw,sink=.1,stretch=1){
   const rock=template.clone(true),group=new THREE.Group();group.add(rock);
   group.scale.set(width,width*stretch,width);group.rotation.y=yaw;
   group.position.set(x,foundryHeight(x,z)-sink,z);
   root.add(group);
 }
 // A layered escarpment, with wide irregular breaks and a few low foreground
 // fragments. Keep the center and the two text sightlines free of obstruction.
 place(cliff,-12,-10,8,.18,.65,1.12);
 place(cliff,-5.3,-15.2,8.1,-.26,.6,.92);
 place(cliff,4.1,-16.0,9.4,.25,.9,1.02);
 place(cliff,12.6,-10.8,7.6,-.35,.55,1.12);
 place(boulder,-7.1,-5.4,2.3,.65,.18,.82);
 place(boulder,7.7,-5.1,2.8,-1.10,.25,.85);
 place(boulder,9.4,-1.5,1.55,.45,.21,.62);
 place(boulder,-8.1,-.7,1.4,2.3,.20,.65);
 place(boulder,5.9,5.1,.76,-.8,.12,.65);
 scene.add(root);
 return root;
}

// Approximate a height-varying scattering medium along the true eye-to-surface
// path. Unlike screen overlays, the effect follows actual terrain depth and
// camera parallax. Integrate five midpoints; distant low rock receives more
// aerial perspective while the foreground exhibit stays clean.
export function applyHeightHaze(material){
 if(material.userData.signalHeightHaze)return;
 material.userData.signalHeightHaze=true;
 const previous=material.onBeforeCompile;
 material.onBeforeCompile=function(shader,renderer){
   previous.call(this,shader,renderer);
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSignalWorld;');
   shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvSignalWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vSignalWorld;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
   #ifdef USE_FOG
    vec3 ray=vSignalWorld-cameraPosition;
    float distanceToSurface=length(ray);
    float densityIntegral=0.0;
    for(int i=0;i<5;i++){
      vec3 p=cameraPosition+ray*((float(i)+0.5)/5.0);
      float layer=exp(-max(p.y+0.2,0.0)*0.48);
      float drift=0.83+0.17*sin(p.x*.21+p.z*.18);
      densityIntegral+=layer*drift;
    }
    float localMist=1.0-exp(-.095*distanceToSurface*densityIntegral/5.0);
    float distanceFog=1.0-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
    float veil=clamp(distanceFog+(1.0-distanceFog)*localMist*smoothstep(7.0,18.0,distanceToSurface),0.0,0.94);
    // Slightly lifted, cool-scattered horizon, no bright overlay on the model.
    vec3 scattered=fogColor*(1.0+0.38*smoothstep(10.0,25.0,distanceToSurface));
    gl_FragColor.rgb=mix(gl_FragColor.rgb,scattered,veil);
   #endif
   `);
 };
 material.customProgramCacheKey=()=> 'signal-height-haze-v1';
 material.needsUpdate=true;
}
