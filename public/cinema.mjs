// Scene-referred photographic finishing. Preserve the existing sculpture,
// camera and all physical interactions; only light that exceeds the HDR
// threshold contributes to the soft optical halo.
export function createCinema(THREE,renderer){
 if(!renderer.extensions.has('EXT_color_buffer_float'))return null;
 const target=(w,h,depthBuffer=false)=>new THREE.WebGLRenderTarget(w,h,{
  type:THREE.HalfFloatType,format:THREE.RGBAFormat,
  minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,
  depthBuffer,stencilBuffer:false,colorSpace:THREE.LinearSRGBColorSpace
 });
 const image=target(1,1,true),highlights=target(1,1),horizontal=target(1,1),vertical=target(1,1);
 image.samples=Math.min(4,renderer.capabilities.maxSamples||0);
 const stage=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 const plane=new THREE.Mesh(new THREE.PlaneGeometry(2,2));plane.frustumCulled=false;stage.add(plane);
 const vertexShader='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const make=(uniforms,fragmentShader,toneMapped=false)=>new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false,toneMapped});
 const cut=make({source:{value:image.texture}},`
 varying vec2 v;uniform sampler2D source;
 void main(){
  vec3 rgb=texture2D(source,v).rgb;
  float luminance=max(max(rgb.r,rgb.g),rgb.b);
  float soft=clamp((luminance-1.12)/.72,0.,1.);soft=soft*soft*(3.-2.*soft);
  gl_FragColor=vec4(rgb*soft,1.);
 }`);
 const blur=make({source:{value:highlights.texture},direction:{value:new THREE.Vector2()}},`
 varying vec2 v;uniform sampler2D source;uniform vec2 direction;
 void main(){
  vec3 c=texture2D(source,v).rgb*.227027;
  c+=(texture2D(source,v+direction*1.384615).rgb+texture2D(source,v-direction*1.384615).rgb)*.316216;
  c+=(texture2D(source,v+direction*3.230769).rgb+texture2D(source,v-direction*3.230769).rgb)*.070270;
  gl_FragColor=vec4(c,1.);
 }`);
 const finish=make({source:{value:image.texture},halo:{value:vertical.texture},amount:{value:.17}},`
 varying vec2 v;uniform sampler2D source;uniform sampler2D halo;uniform float amount;
 void main(){
  vec3 rgb=texture2D(source,v).rgb;
  rgb+=texture2D(halo,v).rgb*amount;
  // Gentle lens falloff, not a black frame or a wash of neon.
  vec2 p=(v-.5)*vec2(1.10,.86);
  rgb*=1.-.12*smoothstep(.17,.66,length(p));
  gl_FragColor=vec4(rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`,true);
 const size=new THREE.Vector2();let w=0,h=0;
 function pass(material,output){plane.material=material;renderer.setRenderTarget(output);renderer.render(stage,camera);}
 return {render(scene,view,progress){
  renderer.getDrawingBufferSize(size);
  if(size.x!==w||size.y!==h){
   w=Math.max(1,size.x);h=Math.max(1,size.y);image.setSize(w,h);
   for(const t of [highlights,horizontal,vertical])t.setSize(Math.max(1,Math.floor(w/3)),Math.max(1,Math.floor(h/3)));
  }
  renderer.setRenderTarget(image);renderer.render(scene,view);
  pass(cut,highlights);
  blur.uniforms.source.value=highlights.texture;blur.uniforms.direction.value.set(1.7/highlights.width,0);pass(blur,horizontal);
  blur.uniforms.source.value=horizontal.texture;blur.uniforms.direction.value.set(0,1.7/highlights.height);pass(blur,vertical);
  finish.uniforms.amount.value=progress>2.5&&progress<3.5?.10:.17;
  pass(finish,null);
 }};
}

// Subtle illuminated atmospheric particles in the same world coordinate
// system as the sculpture. The deterministic positions drift with the camera
// and pointer; they never compete with the text or obscure the optical track.
export function createAtmosphericDust(THREE,scene){
 const count=980,positions=[],seeds=[];let seed=709;
 const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<count;i++){
  const radius=3.3+rand()*13,theta=rand()*Math.PI*2;
  positions.push(Math.cos(theta)*radius,.1+Math.pow(rand(),2)*6.4,Math.sin(theta)*radius-2.8);
  seeds.push(rand());
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 g.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,1));
 const m=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  uniforms:{time:{value:0},ratio:{value:1},presence:{value:.24},pointer:{value:new THREE.Vector2()}},
  vertexShader:`attribute float seed;uniform float time;uniform float ratio;uniform vec2 pointer;varying float alpha;void main(){
   vec3 p=position;p.x+=sin(time*.13+seed*31.)*.11+pointer.x*.26;
   p.y+=cos(time*.11+seed*17.)*.12+pointer.y*.15;
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_PointSize=clamp((.65+seed*1.6)*ratio*9./max(1.,-mv.z),.65,3.4*ratio);
   alpha=(.18+.55*seed)*smoothstep(1.5,5.,-mv.z)*(1.-smoothstep(16.,34.,-mv.z));
   gl_Position=projectionMatrix*mv;
  }`,
  fragmentShader:`varying float alpha;uniform float presence;void main(){
   float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*6.)*(1.-smoothstep(.65,1.,r));
   gl_FragColor=vec4(.34,.52,.73,a*alpha*presence);
  }`
 });
 const dust=new THREE.Points(g,m);dust.frustumCulled=false;scene.add(dust);
 return {update(progress,elapsed,ratio,x,y){m.uniforms.time.value=elapsed;m.uniforms.ratio.value=ratio;m.uniforms.pointer.value.set(x,y);m.uniforms.presence.value=.23*(1.-.9*Math.max(0,progress-4));}};
}
